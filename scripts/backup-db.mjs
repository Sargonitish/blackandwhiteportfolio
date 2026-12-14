import fs from "node:fs";
import path from "node:path";
import { DatabaseSync, backup } from "node:sqlite";

const dbPath = process.env.PORTFOLIO_DB_PATH || path.join(process.cwd(), "data", "portfolio.db");
if (!fs.existsSync(dbPath)) {
  console.error(`Database not found at ${dbPath}`);
  process.exit(1);
}

const backupDir = path.join(path.dirname(dbPath), "backups");
fs.mkdirSync(backupDir, { recursive: true });

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const destPath = path.join(backupDir, `portfolio-${stamp}.db`);

const sourceDb = new DatabaseSync(dbPath, { readOnly: true });
try {
  await backup(sourceDb, destPath);
  console.log(`Database backed up to ${destPath}`);
} finally {
  sourceDb.close();
}
