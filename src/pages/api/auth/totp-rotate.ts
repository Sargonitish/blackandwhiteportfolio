import type { APIRoute } from "astro";
import {
  checkRateLimit,
  decryptTotpSecret,
  encryptTotpSecret,
  generateRecoveryCodes,
  getAuthenticatedSession,
  getClientIp,
  verifyAndConsumeRecoveryCode,
  verifyAndConsumeTotp,
  verifyPassword,
  verifyTotpStateless,
} from "../../../lib/auth";
import { updateAdminTotp } from "../../../lib/db";

export const POST: APIRoute = async ({ request, cookies, clientAddress }) => {
  const session = await getAuthenticatedSession(cookies);
  if (!session) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const ip = getClientIp(request, clientAddress);
  const limit = await checkRateLimit("auth-change", ip, 5, 15 * 60_000);
  if (!limit.allowed) {
    return new Response(
      JSON.stringify({ error: `Too many security requests. Retry in ${limit.retryAfterSeconds}s.` }),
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

  const currentPassword = String(body.currentPassword ?? "");
  const currentTotpCode = String(body.currentTotpCode ?? "").trim();
  const newSecretBase32 = String(body.newSecretBase32 ?? "").trim();
  const newTotpCode = String(body.newTotpCode ?? "").trim();

  const passwordValid = await verifyPassword(currentPassword, session.user.passwordHash);
  if (!passwordValid) {
    return new Response(JSON.stringify({ error: "Current password is incorrect." }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  let currentSecondFactorOk = false;
  if (/^\d{6}$/.test(currentTotpCode.replace(/\s+/g, ""))) {
    const currentSecret = decryptTotpSecret(session.user.totpSecretEnc);
    currentSecondFactorOk = await verifyAndConsumeTotp(
      session.user.id,
      currentSecret,
      currentTotpCode,
    );
  } else {
    currentSecondFactorOk = await verifyAndConsumeRecoveryCode(
      session.user.id,
      currentTotpCode,
    );
  }

  if (!currentSecondFactorOk) {
    return new Response(
      JSON.stringify({
        error: "Current Google Authenticator or recovery code is invalid or already used.",
      }),
      { status: 401, headers: { "Content-Type": "application/json" } },
    );
  }

  if (!newSecretBase32 || verifyTotpStateless(newSecretBase32, newTotpCode) === null) {
    return new Response(
      JSON.stringify({ error: "New Google Authenticator verification code is invalid." }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
  }

  const encNewSecret = encryptTotpSecret(newSecretBase32);
  const recovery = await generateRecoveryCodes(8);
  await updateAdminTotp(session.user.id, encNewSecret, recovery.hashes, session.sessionId);

  return new Response(
    JSON.stringify({
      ok: true,
      recoveryCodes: recovery.plainCodes,
      message: "2FA rotated, recovery codes regenerated, and all other sessions ended.",
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
};
