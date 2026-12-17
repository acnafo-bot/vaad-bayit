/**
 * Generates a single self-contained PostgreSQL SQL script
 * (`data/supabase-import.sql`) containing the full schema AND all real data
 * from `data/vaad.db` + `data/uploads/*`, ready to run directly in the
 * Supabase Dashboard -> SQL Editor (over HTTPS, bypassing any local firewall!).
 */
import fs from "fs";
import path from "path";
import { DatabaseSync } from "node:sqlite";

const PROJECT_DIR = process.cwd();
const LOCAL_DB_PATH = path.join(PROJECT_DIR, "data", "vaad.db");
const LOCAL_UPLOADS_DIR = path.join(PROJECT_DIR, "data", "uploads");
const OUT_SQL_PATH = path.join(PROJECT_DIR, "data", "supabase-import.sql");

function sqlLiteral(v) {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "NULL";
  return `'${String(v).replace(/'/g, "''")}'`;
}

const PG_SCHEMA = `
BEGIN;

CREATE TABLE IF NOT EXISTS building (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT NOT NULL,
  street TEXT NOT NULL,
  street_number TEXT NOT NULL,
  entrance TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL,
  zip_code TEXT NOT NULL DEFAULT '',
  gush TEXT NOT NULL DEFAULT '',
  helka TEXT NOT NULL DEFAULT '',
  emergency_phone TEXT NOT NULL DEFAULT '',
  shared_property_notes TEXT NOT NULL DEFAULT '',
  floors_count INTEGER NOT NULL DEFAULT 4,
  apartments_count INTEGER NOT NULL DEFAULT 12,
  bank_name TEXT NOT NULL DEFAULT '',
  bank_branch TEXT NOT NULL DEFAULT '',
  bank_account TEXT NOT NULL DEFAULT '',
  bank_beneficiary TEXT NOT NULL DEFAULT '',
  bit_link TEXT NOT NULL DEFAULT '',
  paybox_link TEXT NOT NULL DEFAULT '',
  credit_card_payment_link TEXT NOT NULL DEFAULT '',
  credit_card_provider TEXT NOT NULL DEFAULT '',
  credit_card_last4 TEXT NOT NULL DEFAULT '',
  credit_card_holder TEXT NOT NULL DEFAULT '',
  credit_card_expiry TEXT NOT NULL DEFAULT '',
  whatsapp_residents_group_name TEXT NOT NULL DEFAULT 'קבוצת דיירים גרים / שוכרים',
  whatsapp_residents_group_link TEXT NOT NULL DEFAULT '',
  whatsapp_owners_group_name TEXT NOT NULL DEFAULT 'קבוצת בעלי דירות',
  whatsapp_owners_group_link TEXT NOT NULL DEFAULT '',
  invite_code TEXT NOT NULL DEFAULT 'VAAD-37',
  logo_data_url TEXT,
  signature_data_url TEXT,
  fee_mode TEXT NOT NULL DEFAULT 'UNIFORM',
  base_monthly_fee DOUBLE PRECISION NOT NULL DEFAULT 121,
  rate_per_sqm DOUBLE PRECISION NOT NULL DEFAULT 3.5,
  opening_balance DOUBLE PRECISION NOT NULL DEFAULT 0,
  actual_bank_balance DOUBLE PRECISION,
  bank_reconciled_at TEXT,
  bank_reconciliation_notes TEXT NOT NULL DEFAULT '',
  next_receipt_number INTEGER NOT NULL DEFAULT 1001
);

CREATE TABLE IF NOT EXISTS apartments (
  id SERIAL PRIMARY KEY,
  number TEXT NOT NULL UNIQUE,
  floor DOUBLE PRECISION NOT NULL DEFAULT 1,
  sqm DOUBLE PRECISION NOT NULL DEFAULT 90,
  rooms DOUBLE PRECISION NOT NULL DEFAULT 3,
  occupancy_type TEXT NOT NULL DEFAULT 'OWNER_OCCUPIED',
  custom_monthly_fee DOUBLE PRECISION,
  credit_balance DOUBLE PRECISION NOT NULL DEFAULT 0,
  opening_debt DOUBLE PRECISION NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL CHECK (role IN ('ADMIN','OWNER','TENANT')),
  apartment_id INTEGER REFERENCES apartments(id) ON DELETE SET NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (to_char(NOW(), 'YYYY-MM-DD HH24:MI:SS'))
);

CREATE TABLE IF NOT EXISTS committee_rotations (
  id SERIAL PRIMARY KEY,
  from_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  from_user_name TEXT NOT NULL,
  to_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_user_name TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  rotated_at TEXT NOT NULL DEFAULT (to_char(NOW(), 'YYYY-MM-DD HH24:MI:SS'))
);

CREATE TABLE IF NOT EXISTS owners (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  apartment_id INTEGER NOT NULL UNIQUE REFERENCES apartments(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  alternative_address TEXT NOT NULL DEFAULT '',
  lives_in_building INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS tenants (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  apartment_id INTEGER NOT NULL REFERENCES apartments(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  lease_start TEXT NOT NULL,
  lease_end TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  archived_at TEXT,
  archive_reason TEXT,
  open_debt DOUBLE PRECISION NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS capital_projects (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  total_amount DOUBLE PRECISION NOT NULL,
  split_mode TEXT NOT NULL DEFAULT 'EQUAL',
  due_date TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (to_char(NOW(), 'YYYY-MM-DD HH24:MI:SS'))
);

CREATE TABLE IF NOT EXISTS charges (
  id SERIAL PRIMARY KEY,
  apartment_id INTEGER NOT NULL REFERENCES apartments(id) ON DELETE CASCADE,
  charge_type TEXT NOT NULL CHECK (charge_type IN ('REGULAR','CAPITAL','OPENING_DEBT')),
  payer_role TEXT NOT NULL CHECK (payer_role IN ('OWNER','TENANT')),
  tenant_id INTEGER REFERENCES tenants(id) ON DELETE SET NULL,
  payer_name TEXT NOT NULL,
  title TEXT NOT NULL,
  billing_month TEXT,
  project_id INTEGER REFERENCES capital_projects(id) ON DELETE CASCADE,
  amount DOUBLE PRECISION NOT NULL,
  paid_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'UNPAID' CHECK (status IN ('UNPAID','PARTIAL','PAID')),
  due_date TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (to_char(NOW(), 'YYYY-MM-DD HH24:MI:SS'))
);

CREATE TABLE IF NOT EXISTS receipts (
  id SERIAL PRIMARY KEY,
  receipt_number INTEGER NOT NULL UNIQUE,
  apartment_id INTEGER NOT NULL REFERENCES apartments(id) ON DELETE CASCADE,
  payer_role TEXT NOT NULL CHECK (payer_role IN ('OWNER','TENANT')),
  payer_name TEXT NOT NULL,
  payer_phone TEXT NOT NULL DEFAULT '',
  payer_email TEXT NOT NULL DEFAULT '',
  amount DOUBLE PRECISION NOT NULL,
  payment_method TEXT NOT NULL,
  reference_number TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  months_covered TEXT NOT NULL DEFAULT '',
  payment_date TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (to_char(NOW(), 'YYYY-MM-DD HH24:MI:SS'))
);

CREATE TABLE IF NOT EXISTS payment_reports (
  id SERIAL PRIMARY KEY,
  apartment_id INTEGER NOT NULL REFERENCES apartments(id) ON DELETE CASCADE,
  submitted_by_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  payer_role TEXT NOT NULL CHECK (payer_role IN ('OWNER','TENANT')),
  payer_name TEXT NOT NULL,
  charge_id INTEGER REFERENCES charges(id) ON DELETE SET NULL,
  amount DOUBLE PRECISION NOT NULL,
  payment_method TEXT NOT NULL,
  payment_date TEXT NOT NULL,
  reference_number TEXT NOT NULL DEFAULT '',
  months_covered TEXT NOT NULL DEFAULT '',
  proof_file_url TEXT,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','REJECTED')),
  reviewed_by_name TEXT,
  reviewed_at TEXT,
  rejection_reason TEXT,
  created_at TEXT NOT NULL DEFAULT (to_char(NOW(), 'YYYY-MM-DD HH24:MI:SS'))
);

CREATE TABLE IF NOT EXISTS expense_categories (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  is_default INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS vendors (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  monthly_cost DOUBLE PRECISION NOT NULL DEFAULT 0,
  billing_day INTEGER NOT NULL DEFAULT 1,
  contract_start TEXT,
  contract_end TEXT,
  notes TEXT NOT NULL DEFAULT '',
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS tickets (
  id SERIAL PRIMARY KEY,
  apartment_id INTEGER REFERENCES apartments(id) ON DELETE SET NULL,
  reported_by_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reported_by_name TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  location TEXT NOT NULL,
  urgency TEXT NOT NULL DEFAULT 'MEDIUM' CHECK (urgency IN ('LOW','MEDIUM','HIGH','URGENT')),
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','IN_PROGRESS','RESOLVED')),
  photo_url TEXT,
  vendor_id INTEGER REFERENCES vendors(id) ON DELETE SET NULL,
  repair_cost DOUBLE PRECISION,
  invoice_file_url TEXT,
  linked_transaction_id INTEGER,
  created_at TEXT NOT NULL DEFAULT (to_char(NOW(), 'YYYY-MM-DD HH24:MI:SS')),
  updated_at TEXT NOT NULL DEFAULT (to_char(NOW(), 'YYYY-MM-DD HH24:MI:SS'))
);

CREATE TABLE IF NOT EXISTS ledger_transactions (
  id SERIAL PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('INCOME','EXPENSE')),
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  amount DOUBLE PRECISION NOT NULL,
  transaction_date TEXT NOT NULL,
  apartment_id INTEGER REFERENCES apartments(id) ON DELETE SET NULL,
  vendor_id INTEGER REFERENCES vendors(id) ON DELETE SET NULL,
  receipt_id INTEGER REFERENCES receipts(id) ON DELETE SET NULL,
  ticket_id INTEGER REFERENCES tickets(id) ON DELETE SET NULL,
  payment_method TEXT,
  invoice_file_url TEXT,
  created_at TEXT NOT NULL DEFAULT (to_char(NOW(), 'YYYY-MM-DD HH24:MI:SS'))
);

CREATE TABLE IF NOT EXISTS documents (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  visibility TEXT NOT NULL DEFAULT 'ALL' CHECK (visibility IN ('ALL','OWNERS_ONLY','ADMIN_ONLY')),
  file_url TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_size INTEGER NOT NULL DEFAULT 0,
  uploaded_by_name TEXT NOT NULL,
  document_date TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (to_char(NOW(), 'YYYY-MM-DD HH24:MI:SS'))
);

CREATE TABLE IF NOT EXISTS notices (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  audience TEXT NOT NULL DEFAULT 'ALL' CHECK (audience IN ('ALL','OWNERS_ONLY')),
  is_pinned INTEGER NOT NULL DEFAULT 0,
  author_name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (to_char(NOW(), 'YYYY-MM-DD HH24:MI:SS'))
);

CREATE TABLE IF NOT EXISTS notice_reads (
  notice_id INTEGER NOT NULL REFERENCES notices(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  read_at TEXT NOT NULL DEFAULT (to_char(NOW(), 'YYYY-MM-DD HH24:MI:SS')),
  PRIMARY KEY (notice_id, user_id)
);

CREATE TABLE IF NOT EXISTS polls (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  closes_at TEXT NOT NULL,
  is_closed INTEGER NOT NULL DEFAULT 0,
  created_by_name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (to_char(NOW(), 'YYYY-MM-DD HH24:MI:SS'))
);

CREATE TABLE IF NOT EXISTS poll_options (
  id SERIAL PRIMARY KEY,
  poll_id INTEGER NOT NULL REFERENCES polls(id) ON DELETE CASCADE,
  label TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS poll_votes (
  id SERIAL PRIMARY KEY,
  poll_id INTEGER NOT NULL REFERENCES polls(id) ON DELETE CASCADE,
  option_id INTEGER NOT NULL REFERENCES poll_options(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  apartment_id INTEGER NOT NULL REFERENCES apartments(id) ON DELETE CASCADE,
  voted_at TEXT NOT NULL DEFAULT (to_char(NOW(), 'YYYY-MM-DD HH24:MI:SS')),
  UNIQUE (poll_id, apartment_id)
);

CREATE TABLE IF NOT EXISTS whatsapp_logs (
  id SERIAL PRIMARY KEY,
  target_type TEXT NOT NULL CHECK (target_type IN ('PERSONAL','GROUP_RESIDENTS','GROUP_OWNERS')),
  recipient_name TEXT NOT NULL,
  recipient_phone TEXT NOT NULL DEFAULT '',
  apartment_number TEXT,
  message TEXT NOT NULL,
  sent_by_name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (to_char(NOW(), 'YYYY-MM-DD HH24:MI:SS'))
);

CREATE TABLE IF NOT EXISTS registration_requests (
  id SERIAL PRIMARY KEY,
  apartment_id INTEGER NOT NULL REFERENCES apartments(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('OWNER','TENANT')),
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  lease_start TEXT,
  lease_end TEXT,
  alternative_address TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','REJECTED')),
  reviewed_by_name TEXT,
  reviewed_at TEXT,
  rejection_reason TEXT,
  created_at TEXT NOT NULL DEFAULT (to_char(NOW(), 'YYYY-MM-DD HH24:MI:SS'))
);

CREATE TABLE IF NOT EXISTS stored_files (
  filename TEXT PRIMARY KEY,
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size INTEGER NOT NULL,
  data_base64 TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (to_char(NOW(), 'YYYY-MM-DD HH24:MI:SS'))
);
`;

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

const SERIAL_TABLES = [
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
  "polls",
  "poll_options",
  "poll_votes",
  "whatsapp_logs",
  "registration_requests",
];

const MIME_MAP = {
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".txt": "text/plain; charset=utf-8",
};

const db = new DatabaseSync(LOCAL_DB_PATH);
const lines = [PG_SCHEMA];

for (const t of [...TABLES_IN_ORDER].reverse()) {
  lines.push(`DELETE FROM ${t};`);
}

const existingLocalTables = new Set(
  db
    .prepare("SELECT name FROM sqlite_master WHERE type='table'")
    .all()
    .map((r) => r.name)
);

for (const table of TABLES_IN_ORDER) {
  if (!existingLocalTables.has(table)) continue;
  const rows = db.prepare(`SELECT * FROM ${table}`).all();
  for (const row of rows) {
    const cols = Object.keys(row);
    const vals = cols.map((c) => sqlLiteral(row[c]));
    lines.push(`INSERT INTO ${table} (${cols.join(", ")}) VALUES (${vals.join(", ")});`);
  }
}

if (fs.existsSync(LOCAL_UPLOADS_DIR)) {
  for (const fname of fs.readdirSync(LOCAL_UPLOADS_DIR)) {
    const fullPath = path.join(LOCAL_UPLOADS_DIR, fname);
    if (!fs.statSync(fullPath).isFile()) continue;
    const buf = fs.readFileSync(fullPath);
    const ext = path.extname(fname).toLowerCase();
    lines.push(
      `INSERT INTO stored_files (filename, original_name, mime_type, file_size, data_base64) VALUES (${sqlLiteral(fname)}, ${sqlLiteral(fname)}, ${sqlLiteral(MIME_MAP[ext] || "application/octet-stream")}, ${buf.length}, ${sqlLiteral(buf.toString("base64"))}) ON CONFLICT (filename) DO UPDATE SET data_base64 = EXCLUDED.data_base64;`
    );
  }
}

for (const table of SERIAL_TABLES) {
  lines.push(
    `SELECT setval(pg_get_serial_sequence('${table}', 'id'), COALESCE((SELECT MAX(id) FROM ${table}), 1), (SELECT COUNT(*) > 0 FROM ${table}));`
  );
}

lines.push("COMMIT;");

fs.writeFileSync(OUT_SQL_PATH, lines.join("\n"), "utf8");
db.close();
console.log("Generated:", OUT_SQL_PATH, "size:", fs.statSync(OUT_SQL_PATH).size, "bytes");
