/**
 * Migrates ALL local data from data/vaad.db (and data/uploads/*)
 * directly into your Turso cloud SQLite database!
 *
 * Usage:
 *   TURSO_DATABASE_URL="libsql://..." TURSO_AUTH_TOKEN="..." node scripts/push-to-turso.mjs
 */
import fs from "fs";
import path from "path";
import { createClient } from "@libsql/client";
import { DatabaseSync } from "node:sqlite";

const PROJECT_DIR = process.cwd();
const LOCAL_DB_PATH = path.join(PROJECT_DIR, "data", "vaad.db");
const LOCAL_UPLOADS_DIR = path.join(PROJECT_DIR, "data", "uploads");

const tursoUrl = process.env.TURSO_DATABASE_URL?.trim();
const tursoToken = process.env.TURSO_AUTH_TOKEN?.trim();

if (!tursoUrl || !tursoToken) {
  console.error("Missing TURSO_DATABASE_URL or TURSO_AUTH_TOKEN environment variables.");
  process.exit(1);
}

if (!fs.existsSync(LOCAL_DB_PATH)) {
  console.error("Local database not found at:", LOCAL_DB_PATH);
  process.exit(1);
}

const TABLES_IN_ORDER = [
  "building",
  "apartments",
  "users",
  "committee_rotations",
  "owners",
  "tenants",
  "capital_projects",
  "charges",
  "receipts",
  "payment_reports",
  "expense_categories",
  "vendors",
  "tickets",
  "ledger_transactions",
  "documents",
  "notices",
  "notice_reads",
  "polls",
  "poll_options",
  "poll_votes",
  "whatsapp_logs",
  "registration_requests",
  "stored_files",
];

const MIME_MAP = {
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".txt": "text/plain; charset=utf-8",
};

async function main() {
  const localDb = new DatabaseSync(LOCAL_DB_PATH);
  const remote = createClient({ url: tursoUrl, authToken: tursoToken });

  console.log("Connected to Turso:", tursoUrl);

  // 1. Copy exact table DDL from local SQLite schema (plus stored_files)
  const ddlRows = localDb
    .prepare(
      "SELECT name, sql FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND sql IS NOT NULL"
    )
    .all();

  const ddlByName = new Map(ddlRows.map((r) => [r.name, r.sql]));

  await remote.execute("PRAGMA foreign_keys = OFF;");

  for (const table of TABLES_IN_ORDER) {
    let sql = ddlByName.get(table);
    if (!sql && table === "stored_files") {
      sql = `CREATE TABLE IF NOT EXISTS stored_files (
        filename TEXT PRIMARY KEY,
        original_name TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        file_size INTEGER NOT NULL,
        data_base64 TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`;
    }
    if (!sql) continue;
    const createIfNotExists = sql.replace(/^CREATE TABLE\s+/i, "CREATE TABLE IF NOT EXISTS ");
    await remote.execute(createIfNotExists);
  }

  // Clear remote tables in reverse order before clean mirror copy
  for (const table of [...TABLES_IN_ORDER].reverse()) {
    try {
      await remote.execute(`DELETE FROM ${table}`);
    } catch {
      // ignore if table didn't exist yet
    }
  }

  // Copy every row from every local table
  for (const table of TABLES_IN_ORDER) {
    if (!ddlByName.has(table)) continue;
    const rows = localDb.prepare(`SELECT * FROM ${table}`).all();
    if (rows.length === 0) continue;

    const cols = Object.keys(rows[0]);
    const placeholders = cols.map(() => "?").join(", ");
    const insertSql = `INSERT OR REPLACE INTO ${table} (${cols.join(", ")}) VALUES (${placeholders})`;

    for (const row of rows) {
      const args = cols.map((c) => {
        const v = row[c];
        return v === undefined ? null : v;
      });
      await remote.execute({ sql: insertSql, args });
    }
    console.log(`Synced table ${table}: ${rows.length} rows`);
  }

  // Also upload any local files in data/uploads/ into remote stored_files
  if (fs.existsSync(LOCAL_UPLOADS_DIR)) {
    const files = fs.readdirSync(LOCAL_UPLOADS_DIR);
    let uploadedFiles = 0;
    for (const fname of files) {
      const fullPath = path.join(LOCAL_UPLOADS_DIR, fname);
      if (!fs.statSync(fullPath).isFile()) continue;
      const buf = fs.readFileSync(fullPath);
      const ext = path.extname(fname).toLowerCase();
      await remote.execute({
        sql: `INSERT OR REPLACE INTO stored_files (filename, original_name, mime_type, file_size, data_base64)
              VALUES (?, ?, ?, ?, ?)`,
        args: [
          fname,
          fname,
          MIME_MAP[ext] || "application/octet-stream",
          buf.length,
          buf.toString("base64"),
        ],
      });
      uploadedFiles++;
    }
    console.log(`Synced ${uploadedFiles} local upload files into Turso stored_files`);
  }

  await remote.execute("PRAGMA foreign_keys = ON;");
  localDb.close();
  console.log("\nALL LOCAL DATA MIGRATED TO TURSO CLOUD SUCCESSFULLY!");
}

main().catch((err) => {
  console.error("Migration error:", err);
  process.exit(1);
});
