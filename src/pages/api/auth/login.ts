import type { APIRoute } from "astro";
import {
  checkRateLimit,
  clearUserLoginFailures,
  decryptTotpSecret,
  getClientIp,
  getUserBackoffDelayMs,
  issueSessionCookie,
  recordUserLoginFailure,
  resetRateLimit,
  verifyAndConsumeRecoveryCode,
  verifyAndConsumeTotp,
  verifyPassword,
} from "../../../lib/auth";
import { getAdminByUsername } from "../../../lib/db";

export const POST: APIRoute = async ({ request, cookies, clientAddress }) => {
  const ip = getClientIp(request, clientAddress);
  const limit = await checkRateLimit("login", ip, 5, 15 * 60_000);
  if (!limit.allowed) {
    return new Response(
      JSON.stringify({ error: `Too many login attempts. Retry in ${limit.retryAfterSeconds}s.` }),
      { status: 429, headers: { "Content-Type": "application/json" } },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON payload." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const username = String(body.username ?? "").trim();
  const password = String(body.password ?? "");
  const code = String(body.code ?? "").trim();

  if (!username || !password || !code) {
    return new Response(
      JSON.stringify({ error: "Username, password, and authenticator or recovery code are required." }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
  }

  const backoffMs = await getUserBackoffDelayMs(username);
  if (backoffMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, backoffMs));
  }

  const user = await getAdminByUsername(username);
  if (!user) {
    await recordUserLoginFailure(username);
    return new Response(JSON.stringify({ error: "Invalid credentials." }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const passwordValid = await verifyPassword(password, user.passwordHash);
  if (!passwordValid) {
    await recordUserLoginFailure(username);
    return new Response(JSON.stringify({ error: "Invalid credentials." }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  let secondFactorOk = false;
  if (/^\d{6}$/.test(code.replace(/\s+/g, ""))) {
    const secretBase32 = decryptTotpSecret(user.totpSecretEnc);
    secondFactorOk = await verifyAndConsumeTotp(user.id, secretBase32, code);
  } else {
    secondFactorOk = await verifyAndConsumeRecoveryCode(user.id, code);
  }

  if (!secondFactorOk) {
    await recordUserLoginFailure(username);
    return new Response(JSON.stringify({ error: "Invalid credentials." }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  await clearUserLoginFailures(username);
  await resetRateLimit("login", ip);
  const isHttps = new URL(request.url).protocol === "https:";
  await issueSessionCookie(cookies, user.id, isHttps);

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};
