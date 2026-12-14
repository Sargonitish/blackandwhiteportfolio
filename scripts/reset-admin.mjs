import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const dbPath = process.env.PORTFOLIO_DB_PATH || path.join(process.cwd(), "data", "portfolio.db");
if (!fs.existsSync(dbPath)) {
  console.error(`Database not found at ${dbPath}`);
  process.exit(1);
}

const db = new DatabaseSync(dbPath);
try {
  db.exec("BEGIN IMMEDIATE");
  db.exec("DELETE FROM sessions;");
  db.exec("DELETE FROM recovery_codes;");
  db.exec("DELETE FROM used_totp_codes;");
  db.exec("DELETE FROM admin_users;");
  db.exec("COMMIT");
  console.log("Admin credentials, sessions, and recovery codes cleared.");
  console.log("Set SETUP_TOKEN in your environment and visit /admin/setup/ to re-enroll.");
} catch (err) {
  db.exec("ROLLBACK");
  console.error("Failed to reset admin:", err);
  process.exit(1);
} finally {
  db.close();
}
