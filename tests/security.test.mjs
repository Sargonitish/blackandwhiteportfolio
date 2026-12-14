import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import * as OTPAuth from "otpauth";

const PORT = 4399;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const SETUP_TOKEN = "test-setup-token-12345";
const TOTP_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "portfolio-sec-test-"));
const dbPath = path.join(tmpDir, "test.db");

let serverProc;

async function waitForServer(url, timeoutMs = 10_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // wait
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error("Server did not start in time");
}

function startServer() {
  serverProc = spawn("node", ["dist/server/entry.mjs"], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      HOST: "127.0.0.1",
      PORT: String(PORT),
      PORTFOLIO_DB_PATH: dbPath,
      SETUP_TOKEN,
      TOTP_ENCRYPTION_KEY: TOTP_KEY,
      SESSION_SECRET: "test-session-secret",
      TRUST_PROXY: "true",
    },
    stdio: "ignore",
  });
}

async function stopServer() {
  if (serverProc && serverProc.pid) {
    const pid = serverProc.pid;
    const exitPromise = new Promise((resolve) => {
      serverProc.once("exit", resolve);
      setTimeout(resolve, 2000);
    });
    if (process.platform === "win32") {
      try {
        execFileSync("taskkill", ["/PID", String(pid), "/T", "/F"], { stdio: "ignore" });
      } catch {
        // already exited
      }
    } else {
      serverProc.kill("SIGKILL");
    }
    await exitPromise;
    serverProc = null;
  }
}

function generateTotpCode(secretBase32, offsetSteps = 0) {
  const totp = new OTPAuth.TOTP({
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(secretBase32),
  });
  return totp.generate({ timestamp: Date.now() + offsetSteps * 30_000 });
}

test.before(async () => {
  startServer();
  await waitForServer(`${BASE_URL}/`);
});

test.after(async () => {
  await stopServer();
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true, maxRetries: 5 });
  } catch {
    // ignore Windows file lock cleanup race
  }
});

test("logged-out requests are refused and admin/API responses send Cache-Control: no-store", async () => {
  const pageRoutes = ["/admin/", "/admin/security/", "/admin/projects/new/"];
  for (const route of pageRoutes) {
    const res = await fetch(`${BASE_URL}${route}`, { redirect: "manual" });
    assert.equal(res.status, 302, `${route} should redirect when logged out`);
    assert.equal(res.headers.get("cache-control"), "no-store", `${route} must send no-store`);
  }

  const loginPageRes = await fetch(`${BASE_URL}/admin/setup/`);
  assert.equal(loginPageRes.headers.get("cache-control"), "no-store");

  const apiChecks = [
    ["GET", "/api/admin/settings/"],
    ["PUT", "/api/admin/settings/"],
    ["GET", "/api/admin/projects/"],
    ["POST", "/api/admin/projects/"],
    ["PUT", "/api/admin/projects/distributed-kv-store/"],
    ["DELETE", "/api/admin/projects/distributed-kv-store/"],
    ["POST", "/api/admin/preview/"],
    ["POST", "/api/auth/password/"],
    ["POST", "/api/auth/totp-rotate/"],
  ];

  for (const [method, route] of apiChecks) {
    const res = await fetch(`${BASE_URL}${route}`, {
      method,
      headers: {
        Origin: BASE_URL,
        "Content-Type": "application/json",
      },
      body: method === "GET" ? undefined : JSON.stringify({}),
    });
    assert.equal(res.status, 401, `${method} ${route} should return 401 when logged out`);
    assert.equal(res.headers.get("cache-control"), "no-store", `${route} must send no-store`);
  }
});

test("setup, TOTP replay rejection, session invalidation, 2FA recovery rotation, XSS, and backup restore", async () => {
  try {
  const secret1 = new OTPAuth.Secret({ size: 20 }).base32;

  // 1. Setup rejects bad SETUP_TOKEN
  const badRes = await fetch(`${BASE_URL}/api/auth/setup/`, {
    method: "POST",
    headers: { Origin: BASE_URL, "Content-Type": "application/json" },
    body: JSON.stringify({
      setupToken: "wrong-token",
      username: "admin",
      password: "super-strong-password-123",
      secretBase32: secret1,
      totpCode: generateTotpCode(secret1),
    }),
  });
  assert.equal(badRes.status, 403);
  assert.equal(badRes.headers.get("cache-control"), "no-store");

  // 2. Setup succeeds with valid SETUP_TOKEN + TOTP
  const setupRes = await fetch(`${BASE_URL}/api/auth/setup/`, {
    method: "POST",
    headers: { Origin: BASE_URL, "Content-Type": "application/json" },
    body: JSON.stringify({
      setupToken: SETUP_TOKEN,
      username: "admin",
      password: "super-strong-password-123",
      secretBase32: secret1,
      totpCode: generateTotpCode(secret1),
    }),
  });
  assert.equal(setupRes.status, 201);
  const setupJson = await setupRes.json();
  assert.equal(setupJson.recoveryCodes.length, 8);
  const recoveryCodes = setupJson.recoveryCodes;

  // 3. TOTP code reuse is rejected
  const totpNow = generateTotpCode(secret1, 0);
  const login1 = await fetch(`${BASE_URL}/api/auth/login/`, {
    method: "POST",
    headers: {
      Origin: BASE_URL,
      "Content-Type": "application/json",
      "X-Forwarded-For": "10.0.0.1",
    },
    body: JSON.stringify({
      username: "admin",
      password: "super-strong-password-123",
      code: totpNow,
    }),
  });
  assert.equal(login1.status, 200);
  const sessionA = login1.headers.get("set-cookie").split(";")[0];

  const replayRes = await fetch(`${BASE_URL}/api/auth/login/`, {
    method: "POST",
    headers: {
      Origin: BASE_URL,
      "Content-Type": "application/json",
      "X-Forwarded-For": "10.0.0.2",
    },
    body: JSON.stringify({
      username: "admin",
      password: "super-strong-password-123",
      code: totpNow,
    }),
  });
  assert.equal(replayRes.status, 401, "Reusing the same TOTP code must be rejected");

  // 4. Create a second session (Session B) using a recovery code
  const login2 = await fetch(`${BASE_URL}/api/auth/login/`, {
    method: "POST",
    headers: {
      Origin: BASE_URL,
      "Content-Type": "application/json",
      "X-Forwarded-For": "10.0.0.3",
    },
    body: JSON.stringify({
      username: "admin",
      password: "super-strong-password-123",
      code: recoveryCodes[0],
    }),
  });
  assert.equal(login2.status, 200);
  const sessionB = login2.headers.get("set-cookie").split(";")[0];

  // Reusing recoveryCodes[0] must fail
  const reuseRecovery = await fetch(`${BASE_URL}/api/auth/login/`, {
    method: "POST",
    headers: {
      Origin: BASE_URL,
      "Content-Type": "application/json",
      "X-Forwarded-For": "10.0.0.4",
    },
    body: JSON.stringify({
      username: "admin",
      password: "super-strong-password-123",
      code: recoveryCodes[0],
    }),
  });
  assert.equal(reuseRecovery.status, 401);

  // 5. Session A changes password (using offset -1 TOTP step so it is unused) -> Session B must end
  const pwTotp = generateTotpCode(secret1, -1);
  const pwRes = await fetch(`${BASE_URL}/api/auth/password/`, {
    method: "POST",
    headers: {
      Origin: BASE_URL,
      Cookie: sessionA,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      currentPassword: "super-strong-password-123",
      newPassword: "new-strong-password-456",
      totpCode: pwTotp,
    }),
  });
  assert.equal(pwRes.status, 200);

  const checkSessionB = await fetch(`${BASE_URL}/api/admin/settings/`, {
    headers: { Cookie: sessionB },
  });
  assert.equal(checkSessionB.status, 401, "Other sessions must end after password change");

  const checkSessionA = await fetch(`${BASE_URL}/api/admin/settings/`, {
    headers: { Cookie: sessionA },
  });
  assert.equal(checkSessionA.status, 200, "Current session must remain active");
  assert.equal(checkSessionA.headers.get("cache-control"), "no-store");

  // 6. Create Session C, then Session A rotates 2FA using recoveryCodes[1] (simulating lost phone) -> Session C must end
  const login3 = await fetch(`${BASE_URL}/api/auth/login/`, {
    method: "POST",
    headers: {
      Origin: BASE_URL,
      "Content-Type": "application/json",
      "X-Forwarded-For": "10.0.0.5",
    },
    body: JSON.stringify({
      username: "admin",
      password: "new-strong-password-456",
      code: recoveryCodes[2],
    }),
  });
  assert.equal(login3.status, 200);
  const sessionC = login3.headers.get("set-cookie").split(";")[0];

  const secret2 = new OTPAuth.Secret({ size: 20 }).base32;
  const rotateRes = await fetch(`${BASE_URL}/api/auth/totp-rotate/`, {
    method: "POST",
    headers: {
      Origin: BASE_URL,
      Cookie: sessionA,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      currentPassword: "new-strong-password-456",
      currentTotpCode: recoveryCodes[1],
      newSecretBase32: secret2,
      newTotpCode: generateTotpCode(secret2, 0),
    }),
  });
  assert.equal(rotateRes.status, 200, "Should allow rotating 2FA using a recovery code");
  const rotateJson = await rotateRes.json();
  assert.equal(rotateJson.recoveryCodes.length, 8);

  const checkSessionC = await fetch(`${BASE_URL}/api/admin/settings/`, {
    headers: { Cookie: sessionC },
  });
  assert.equal(checkSessionC.status, 401, "Other sessions must end after 2FA rotation");

  // 7. XSS payloads in Markdown (both live preview and saved public page)
  const xssMarkdown = `## Safe Heading\n\n<script>alert("xss")</script><img src="x" onerror="alert(1)" />\n\n[Click me](javascript:alert(1)) and [Safe](https://example.com)`;

  const previewRes = await fetch(`${BASE_URL}/api/admin/preview/`, {
    method: "POST",
    headers: {
      Origin: BASE_URL,
      Cookie: sessionA,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ markdown: xssMarkdown }),
  });
  assert.equal(previewRes.status, 200);
  const previewJson = await previewRes.json();
  assert.ok(!previewJson.html.includes("<script"), "Preview must strip <script>");
  assert.ok(!previewJson.html.includes("onerror"), "Preview must strip onerror");
  assert.ok(!previewJson.html.includes("javascript:"), "Preview must strip javascript: links");
  assert.ok(previewJson.html.includes("https://example.com"), "Preview must keep https links");

  const createProjRes = await fetch(`${BASE_URL}/api/admin/projects/`, {
    method: "POST",
    headers: {
      Origin: BASE_URL,
      Cookie: sessionA,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      id: "xss-test-project",
      title: "XSS Test Project",
      year: "2026",
      date: "2026-12-14",
      role: "Tester",
      summary: "Testing sanitization.",
      tags: ["security"],
      bodyMd: xssMarkdown,
    }),
  });
  assert.equal(createProjRes.status, 201);

  const publicProjHtml = await (await fetch(`${BASE_URL}/projects/xss-test-project/`)).text();
  assert.ok(!publicProjHtml.includes("<script>alert"), "Saved page must strip <script>");
  assert.ok(!publicProjHtml.includes("onerror="), "Saved page must strip onerror");
  assert.ok(!publicProjHtml.includes("javascript:alert"), "Saved page must strip javascript: links");

  // 8. Database backup and restore
  const backupOut = execFileSync("node", ["scripts/backup-db.mjs"], {
    env: { ...process.env, PORTFOLIO_DB_PATH: dbPath },
    encoding: "utf8",
  });
  const match = backupOut.match(/Database backed up to (.+)/);
  assert.ok(match && match[1], "Backup script should print backup path");
  const backupFile = match[1].trim();
  assert.ok(fs.existsSync(backupFile));

  // Delete the project and verify it is gone
  const delRes = await fetch(`${BASE_URL}/api/admin/projects/xss-test-project/`, {
    method: "DELETE",
    headers: {
      Origin: BASE_URL,
      Cookie: sessionA,
      "Content-Type": "application/json",
    },
  });
  if (delRes.status !== 200) {
    console.error("DELETE response:", delRes.status, await delRes.text());
  }
  assert.equal(delRes.status, 200);
  const goneRes = await fetch(`${BASE_URL}/projects/xss-test-project/`, { redirect: "manual" });
  assert.equal(goneRes.status, 302);

  // Restore backup while server is stopped, then restart and verify project is back
  await stopServer();
  await new Promise((r) => setTimeout(r, 800));
  for (const suffix of ["-wal", "-shm"]) {
    if (fs.existsSync(dbPath + suffix)) {
      fs.rmSync(dbPath + suffix, { force: true, maxRetries: 10, retryDelay: 150 });
    }
  }
  fs.copyFileSync(backupFile, dbPath);
  startServer();
  await waitForServer(`${BASE_URL}/`);

  const restoredRes = await fetch(`${BASE_URL}/projects/xss-test-project/`);
  assert.equal(restoredRes.status, 200, "Restored backup must bring back deleted project");

  // 9. Login rate limiting (5 failed attempts -> 6th returns 429)
  for (let i = 0; i < 5; i++) {
    const failRes = await fetch(`${BASE_URL}/api/auth/login/`, {
      method: "POST",
      headers: {
        Origin: BASE_URL,
        "Content-Type": "application/json",
        "X-Forwarded-For": "192.0.2.99",
      },
      body: JSON.stringify({
        username: "admin",
        password: "wrong-password",
        code: "000000",
      }),
    });
    assert.equal(failRes.status, 401);
  }

  const rateLimitedRes = await fetch(`${BASE_URL}/api/auth/login/`, {
    method: "POST",
    headers: {
      Origin: BASE_URL,
      "Content-Type": "application/json",
      "X-Forwarded-For": "192.0.2.99",
    },
    body: JSON.stringify({
      username: "admin",
      password: "wrong-password",
      code: "000000",
    }),
  });
  assert.equal(rateLimitedRes.status, 429, "6th failed login from same IP must return 429");

  // 10. CLI admin:reset clears admin credentials
  await stopServer();
  await new Promise((r) => setTimeout(r, 300));
  execFileSync("node", ["scripts/reset-admin.mjs"], {
    env: { ...process.env, PORTFOLIO_DB_PATH: dbPath },
    encoding: "utf8",
  });
  startServer();
  await waitForServer(`${BASE_URL}/`);
  const afterResetRes = await fetch(`${BASE_URL}/admin/`, { redirect: "manual" });
  assert.equal(afterResetRes.status, 302);
  assert.ok(afterResetRes.headers.get("location")?.includes("/admin/setup/"));
  } catch (err) {
    console.error("TEST FAILURE:", err);
    throw err;
  }
});

test("logout invalidates session, wrong password/2FA return identical error, XFF uses last IP, and per-user backoff applies", async () => {
  const secret = new OTPAuth.Secret({ size: 20 }).base32;
  const setupRes = await fetch(`${BASE_URL}/api/auth/setup/`, {
    method: "POST",
    headers: { Origin: BASE_URL, "Content-Type": "application/json" },
    body: JSON.stringify({
      setupToken: SETUP_TOKEN,
      username: "admin2",
      password: "super-strong-password-123",
      secretBase32: secret,
      totpCode: generateTotpCode(secret),
    }),
  });
  assert.equal(setupRes.status, 201);
  const setupCookie = setupRes.headers.get("set-cookie").split(";")[0];

  // Verify security.astro sends Content-Type: application/json on logout and checks res.ok
  const secAstro = fs.readFileSync(
    path.join(process.cwd(), "src", "pages", "admin", "security.astro"),
    "utf8",
  );
  assert.ok(
    secAstro.includes('"/api/auth/logout/"') &&
      secAstro.includes('"Content-Type": "application/json"') &&
      secAstro.includes("res.ok"),
    "security.astro must send Content-Type: application/json on logout and check res.ok",
  );

  const logoutRes = await fetch(`${BASE_URL}/api/auth/logout/`, {
    method: "POST",
    headers: { Origin: BASE_URL, Cookie: setupCookie, "Content-Type": "application/json" },
    body: "{}",
  });
  assert.equal(logoutRes.status, 200);
  const afterLogoutCheck = await fetch(`${BASE_URL}/api/admin/settings/`, {
    headers: { Cookie: setupCookie },
  });
  assert.equal(afterLogoutCheck.status, 401, "Old session cookie must get 401 after logout");

  // Wrong password vs wrong 2FA must return the exact same error message
  const wrongPwRes = await fetch(`${BASE_URL}/api/auth/login/`, {
    method: "POST",
    headers: {
      Origin: BASE_URL,
      "Content-Type": "application/json",
      "X-Forwarded-For": "198.51.100.1",
    },
    body: JSON.stringify({
      username: "admin2",
      password: "wrong-password",
      code: "000000",
    }),
  });
  assert.equal(wrongPwRes.status, 401);
  const wrongPwJson = await wrongPwRes.json();

  const wrongTotpRes = await fetch(`${BASE_URL}/api/auth/login/`, {
    method: "POST",
    headers: {
      Origin: BASE_URL,
      "Content-Type": "application/json",
      "X-Forwarded-For": "198.51.100.2",
    },
    body: JSON.stringify({
      username: "admin2",
      password: "super-strong-password-123",
      code: "000000",
    }),
  });
  assert.equal(wrongTotpRes.status, 401);
  const wrongTotpJson = await wrongTotpRes.json();
  assert.equal(wrongPwJson.error, "Invalid credentials.");
  assert.equal(
    wrongTotpJson.error,
    wrongPwJson.error,
    "Wrong password and wrong 2FA must return identical error message",
  );

  // Spoofing the first X-Forwarded-For entry must NOT bypass IP rate limiting (must use last entry)
  const proxyIp = "203.0.113.55";
  for (let i = 0; i < 5; i++) {
    const r = await fetch(`${BASE_URL}/api/auth/login/`, {
      method: "POST",
      headers: {
        Origin: BASE_URL,
        "Content-Type": "application/json",
        "X-Forwarded-For": `10.0.0.${i + 10}, ${proxyIp}`,
      },
      body: JSON.stringify({
        username: "admin2",
        password: "wrong-password",
        code: "000000",
      }),
    });
    assert.equal(r.status, 401);
  }
  const spoofBlocked = await fetch(`${BASE_URL}/api/auth/login/`, {
    method: "POST",
    headers: {
      Origin: BASE_URL,
      "Content-Type": "application/json",
      "X-Forwarded-For": `10.0.0.99, ${proxyIp}`,
    },
    body: JSON.stringify({
      username: "admin2",
      password: "wrong-password",
      code: "000000",
    }),
  });
  assert.equal(spoofBlocked.status, 429, "Spoofing first XFF entry must not bypass IP rate limit");

  // Per-username increasing delay works even across completely different proxy IPs, without locking out valid login
  const tStart = Date.now();
  const delayedFail = await fetch(`${BASE_URL}/api/auth/login/`, {
    method: "POST",
    headers: {
      Origin: BASE_URL,
      "Content-Type": "application/json",
      "X-Forwarded-For": "203.0.113.201",
    },
    body: JSON.stringify({
      username: "admin2",
      password: "wrong-password",
      code: "000000",
    }),
  });
  const elapsedMs = Date.now() - tStart;
  assert.equal(delayedFail.status, 401);
  assert.ok(elapsedMs >= 400, `Expected per-user backoff delay >= 400ms, got ${elapsedMs}ms`);

  // Valid login still succeeds (user is not locked out)
  const validLogin = await fetch(`${BASE_URL}/api/auth/login/`, {
    method: "POST",
    headers: {
      Origin: BASE_URL,
      "Content-Type": "application/json",
      "X-Forwarded-For": "203.0.113.202",
    },
    body: JSON.stringify({
      username: "admin2",
      password: "super-strong-password-123",
      code: generateTotpCode(secret, 1),
    }),
  });
  assert.equal(validLogin.status, 200, "Valid login must not be locked out by per-user backoff");
});
