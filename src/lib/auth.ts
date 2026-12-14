import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { AstroCookies } from "astro";
import * as OTPAuth from "otpauth";
import QRCode from "qrcode";
import {
  createSession,
  deleteSession,
  getSessionUser,
  getUnusedRecoveryCodes,
  markRecoveryCodeUsed,
  recordUsedTotpCode,
  type AdminUserRecord,
} from "./db";

const SESSION_COOKIE_NAME = "portfolio_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const RECOVERY_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

const rateLimitStore = new Map<string, { count: number; resetAt: number }>();
const userFailureStore = new Map<string, { failures: number; lastAttemptAt: number }>();

function scryptAsync(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 }, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = await scryptAsync(password, salt);
  return `${salt}:${derived.toString("hex")}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const expected = Buffer.from(keyHex, "hex");
  const actual = await scryptAsync(password, salt);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

function getTotpEncryptionKey(): Buffer {
  const raw = process.env.TOTP_ENCRYPTION_KEY?.trim();
  if (!raw) {
    throw new Error("TOTP_ENCRYPTION_KEY environment variable is required.");
  }
  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, "hex");
  }
  return crypto.createHash("sha256").update(raw).digest();
}

export function encryptTotpSecret(secretBase32: string): string {
  const key = getTotpEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(secretBase32, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptTotpSecret(payload: string): string {
  const key = getTotpEncryptionKey();
  const parts = payload.split(":");
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted TOTP secret format.");
  }
  const [ivHex, tagHex, dataHex] = parts;
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(ivHex, "hex"),
  );
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

export async function generateTotpEnrollment(
  username: string,
  issuer = "Portfolio Admin",
): Promise<{ secretBase32: string; otpauthUri: string; qrSvg: string }> {
  const secret = new OTPAuth.Secret({ size: 20 });
  const totp = new OTPAuth.TOTP({
    issuer,
    label: username,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret,
  });
  const otpauthUri = totp.toString();
  const qrSvg = await QRCode.toString(otpauthUri, {
    type: "svg",
    margin: 2,
    color: {
      dark: "#1c1c1c",
      light: "#eaeaea",
    },
  });
  return {
    secretBase32: secret.base32,
    otpauthUri,
    qrSvg,
  };
}

export function verifyTotpStateless(secretBase32: string, rawCode: string): number | null {
  const code = rawCode.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(code)) return null;
  const totp = new OTPAuth.TOTP({
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(secretBase32),
  });
  return totp.validate({ token: code, window: 1 });
}

export async function verifyAndConsumeTotp(
  userId: number,
  secretBase32: string,
  rawCode: string,
): Promise<boolean> {
  const code = rawCode.replace(/\s+/g, "");
  const delta = verifyTotpStateless(secretBase32, code);
  if (delta === null) return false;

  const currentStep = Math.floor(Date.now() / 30_000) + delta;
  const expiresAt = Date.now() + 120_000;
  return await recordUsedTotpCode(userId, currentStep, code, expiresAt);
}

function randomRecoveryCode(): string {
  const bytes = crypto.randomBytes(12);
  let raw = "";
  for (let i = 0; i < 12; i++) {
    raw += RECOVERY_ALPHABET[bytes[i] % RECOVERY_ALPHABET.length];
  }
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

export async function generateRecoveryCodes(
  count = 8,
): Promise<{ plainCodes: string[]; hashes: string[] }> {
  const plainCodes: string[] = [];
  const hashes: string[] = [];
  for (let i = 0; i < count; i++) {
    const code = randomRecoveryCode();
    plainCodes.push(code);
    hashes.push(await hashPassword(code));
  }
  return { plainCodes, hashes };
}

export async function verifyAndConsumeRecoveryCode(
  userId: number,
  rawInput: string,
): Promise<boolean> {
  const normalized = rawInput.trim().toUpperCase();
  if (!/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(normalized)) {
    return false;
  }
  const unused = await getUnusedRecoveryCodes(userId);
  for (const record of unused) {
    const matched = await verifyPassword(normalized, record.codeHash);
    if (matched) {
      return await markRecoveryCodeUsed(record.id);
    }
  }
  return false;
}

function getSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret) return envSecret;

  const dbPath = process.env.PORTFOLIO_DB_PATH || path.join(process.cwd(), "data", "portfolio.db");
  const secretPath = path.join(path.dirname(dbPath), ".session_secret");
  fs.mkdirSync(path.dirname(secretPath), { recursive: true });
  if (fs.existsSync(secretPath)) {
    return fs.readFileSync(secretPath, "utf8").trim();
  }
  const generated = crypto.randomBytes(32).toString("hex");
  fs.writeFileSync(secretPath, generated, { mode: 0o600 });
  return generated;
}

function signSessionId(sessionId: string): string {
  const sig = crypto.createHmac("sha256", getSessionSecret()).update(sessionId).digest("hex");
  return `${sessionId}.${sig}`;
}

function verifySignedSessionCookie(cookieVal: string): string | null {
  const parts = cookieVal.split(".");
  if (parts.length !== 2) return null;
  const [sessionId, sigHex] = parts;
  if (!sessionId || !sigHex) return null;

  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(sessionId)
    .digest("hex");

  const expectedBuf = Buffer.from(expectedSig, "hex");
  const actualBuf = Buffer.from(sigHex, "hex");
  if (expectedBuf.length !== actualBuf.length) return null;
  if (!crypto.timingSafeEqual(expectedBuf, actualBuf)) return null;
  return sessionId;
}

export async function issueSessionCookie(
  cookies: AstroCookies,
  userId: number,
  isHttps: boolean,
): Promise<string> {
  const sessionId = crypto.randomBytes(32).toString("hex");
  const expiresAt = Date.now() + SESSION_TTL_MS;
  await createSession(sessionId, userId, expiresAt);

  cookies.set(SESSION_COOKIE_NAME, signSessionId(sessionId), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: isHttps,
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
  return sessionId;
}

export async function getAuthenticatedSession(
  cookies: AstroCookies,
): Promise<{ sessionId: string; user: AdminUserRecord } | null> {
  const raw = cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!raw) return null;
  const sessionId = verifySignedSessionCookie(raw);
  if (!sessionId) return null;
  const user = await getSessionUser(sessionId);
  if (!user) return null;
  return { sessionId, user };
}

export async function clearSessionCookie(cookies: AstroCookies): Promise<void> {
  const raw = cookies.get(SESSION_COOKIE_NAME)?.value;
  if (raw) {
    const sessionId = verifySignedSessionCookie(raw);
    if (sessionId) {
      await deleteSession(sessionId);
    }
  }
  cookies.delete(SESSION_COOKIE_NAME, { path: "/" });
}

export function isSetupEnabled(): boolean {
  const token = process.env.SETUP_TOKEN?.trim();
  return Boolean(token && token.length >= 8);
}

export function verifySetupToken(provided: string): boolean {
  const expected = process.env.SETUP_TOKEN?.trim();
  if (!expected || expected.length < 8) return false;
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(provided.trim(), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function getClientIp(request: Request, clientAddress?: string): string {
  const trustProxy =
    process.env.TRUST_PROXY === "true" || process.env.TRUST_PROXY === "1";

  if (trustProxy) {
    const xff = request.headers.get("x-forwarded-for");
    if (xff) {
      const parts = xff
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const last = parts[parts.length - 1];
      if (last) return last;
    }
    const realIp = request.headers.get("x-real-ip")?.trim();
    if (realIp) return realIp;
    const cfIp = request.headers.get("cf-connecting-ip")?.trim();
    if (cfIp) return cfIp;
  }

  return clientAddress || "unknown";
}

export function getUserBackoffDelayMs(username: string): number {
  const key = username.trim().toLowerCase();
  const entry = userFailureStore.get(key);
  if (!entry) return 0;
  if (Date.now() - entry.lastAttemptAt > 15 * 60_000) {
    userFailureStore.delete(key);
    return 0;
  }
  if (entry.failures < 3) return 0;
  return Math.min(500 * Math.pow(2, entry.failures - 3), 15_000);
}

export function recordUserLoginFailure(username: string): void {
  const key = username.trim().toLowerCase();
  const now = Date.now();
  const entry = userFailureStore.get(key);
  if (!entry || now - entry.lastAttemptAt > 15 * 60_000) {
    userFailureStore.set(key, { failures: 1, lastAttemptAt: now });
    return;
  }
  entry.failures += 1;
  entry.lastAttemptAt = now;
}

export function clearUserLoginFailures(username: string): void {
  userFailureStore.delete(username.trim().toLowerCase());
}

export function checkRateLimit(
  bucket: string,
  ip: string,
  maxAttempts = 5,
  windowMs = 15 * 60_000,
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const key = `${bucket}:${ip}`;
  const entry = rateLimitStore.get(key);

  if (!entry || now > entry.resetAt) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (entry.count >= maxAttempts) {
    const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    return { allowed: false, retryAfterSeconds };
  }

  entry.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetRateLimit(bucket: string, ip: string): void {
  rateLimitStore.delete(`${bucket}:${ip}`);
}
