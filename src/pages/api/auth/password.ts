import type { APIRoute } from "astro";
import {
  checkRateLimit,
  decryptTotpSecret,
  getAuthenticatedSession,
  getClientIp,
  hashPassword,
  verifyAndConsumeTotp,
  verifyPassword,
} from "../../../lib/auth";
import { updateAdminPassword } from "../../../lib/db";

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
  const newPassword = String(body.newPassword ?? "");
  const totpCode = String(body.totpCode ?? "").trim();

  if (newPassword.length < 10) {
    return new Response(JSON.stringify({ error: "New password must be at least 10 characters." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const passwordValid = await verifyPassword(currentPassword, session.user.passwordHash);
  if (!passwordValid) {
    return new Response(JSON.stringify({ error: "Current password is incorrect." }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const secretBase32 = decryptTotpSecret(session.user.totpSecretEnc);
  const totpValid = await verifyAndConsumeTotp(session.user.id, secretBase32, totpCode);
  if (!totpValid) {
    return new Response(
      JSON.stringify({ error: "Invalid or already used Google Authenticator code." }),
      { status: 401, headers: { "Content-Type": "application/json" } },
    );
  }

  const newHash = await hashPassword(newPassword);
  await updateAdminPassword(session.user.id, newHash, session.sessionId);

  return new Response(
    JSON.stringify({ ok: true, message: "Password updated and all other sessions ended." }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
};
