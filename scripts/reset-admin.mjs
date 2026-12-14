import fs from "node:fs";
import path from "node:path";
import { createClient } from "@libsql/client";

const tursoUrl = process.env.TURSO_DATABASE_URL?.trim();
const authToken = process.env.TURSO_AUTH_TOKEN?.trim();

let url;
if (tursoUrl) {
  url = tursoUrl;
} else {
  const dbPath =
    process.env.PORTFOLIO_DB_PATH || path.join(process.cwd(), "data", "portfolio.db");
  if (!fs.existsSync(dbPath)) {
    console.error(`Database not found at ${dbPath}`);
    process.exit(1);
  }
  url = `file:${dbPath}`;
}

const client = createClient({ url, authToken });
try {
  const tx = await client.transaction("write");
  try {
    await tx.execute("DELETE FROM sessions;");
    await tx.execute("DELETE FROM recovery_codes;");
    await tx.execute("DELETE FROM used_totp_codes;");
    await tx.execute("DELETE FROM admin_users;");
    await tx.commit();
    console.log("Admin credentials, sessions, and recovery codes cleared.");
    console.log("Set SETUP_TOKEN in your environment and visit /admin/setup/ to re-enroll.");
  } catch (err) {
    await tx.rollback();
    throw err;
  }
} catch (err) {
  console.error("Failed to reset admin:", err);
  process.exit(1);
} finally {
  client.close();
}
