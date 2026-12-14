import type { APIRoute } from "astro";
import {
  checkRateLimit,
  encryptTotpSecret,
  generateRecoveryCodes,
  getClientIp,
  hashPassword,
  isSetupEnabled,
  issueSessionCookie,
  resetRateLimit,
  verifySetupToken,
  verifyTotpStateless,
} from "../../../lib/auth";
import { createAdminUser, hasAdminUser } from "../../../lib/db";

export const POST: APIRoute = async ({ request, cookies, clientAddress }) => {
  if (!isSetupEnabled()) {
    return new Response(JSON.stringify({ error: "Setup is disabled (SETUP_TOKEN not set)." }), {
      status: 403,
      headers: { "Content-Type": "application/json" },
    });
  }

  const ip = getClientIp(request, clientAddress);
  const limit = await checkRateLimit("setup", ip, 5, 15 * 60_000);
  if (!limit.allowed) {
    return new Response(
      JSON.stringify({ error: `Too many setup attempts. Retry in ${limit.retryAfterSeconds}s.` }),
      { status: 429, headers: { "Content-Type": "application/json" } },
    );
  }

  if (await hasAdminUser()) {
    return new Response(JSON.stringify({ error: "Admin account already exists." }), {
      status: 403,
      headers: { "Content-Type": "application/json" },
    });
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

  const setupToken = String(body.setupToken ?? "");
  const username = String(body.username ?? "").trim();
  const password = String(body.password ?? "");
  const secretBase32 = String(body.secretBase32 ?? "").trim();
  const totpCode = String(body.totpCode ?? "").trim();

  if (!verifySetupToken(setupToken)) {
    return new Response(JSON.stringify({ error: "Invalid setup token." }), {
      status: 403,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (username.length < 3 || username.length > 64) {
    return new Response(JSON.stringify({ error: "Username must be 3 to 64 characters." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (password.length < 10) {
    return new Response(JSON.stringify({ error: "Password must be at least 10 characters." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (!secretBase32 || verifyTotpStateless(secretBase32, totpCode) === null) {
    return new Response(
      JSON.stringify({ error: "Invalid 6-digit Google Authenticator code." }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
  }

  try {
    const [passwordHash, recovery] = await Promise.all([
      hashPassword(password),
      generateRecoveryCodes(8),
    ]);
    const totpSecretEnc = encryptTotpSecret(secretBase32);
    const userId = await createAdminUser(username, passwordHash, totpSecretEnc, recovery.hashes);
    const isHttps = new URL(request.url).protocol === "https:";
    await issueSessionCookie(cookies, userId, isHttps);
    await resetRateLimit("setup", ip);

    return new Response(
      JSON.stringify({
        ok: true,
        recoveryCodes: recovery.plainCodes,
      }),
      { status: 201, headers: { "Content-Type": "application/json" } },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to initialize admin.";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};
