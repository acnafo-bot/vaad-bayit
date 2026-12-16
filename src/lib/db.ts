import fs from "fs";
import path from "path";
import crypto from "crypto";
import { Client, createClient, InValue } from "@libsql/client";
import { Pool } from "pg";
import { DEFAULT_EXPENSE_CATEGORIES } from "./format";

export interface DbClient {
  dialect: "sqlite" | "postgres";
  queryOne<T = Record<string, unknown>>(
    sql: string,
    args?: InValue[]
  ): Promise<T | undefined>;
  queryAll<T = Record<string, unknown>>(
    sql: string,
    args?: InValue[]
  ): Promise<T[]>;
  execute(
    sql: string,
    args?: InValue[]
  ): Promise<{ lastInsertRowid: number; rowsAffected: number }>;
}

const DEFAULT_LOGO_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
    <rect width="120" height="120" rx="24" fill="#0274c5"/>
    <path d="M32 92V44l28-18 28 18v48H32z" fill="#ffffff" opacity="0.95"/>
    <rect x="44" y="52" width="10" height="10" rx="2" fill="#0274c5"/>
    <rect x="66" y="52" width="10" height="10" rx="2" fill="#0274c5"/>
    <rect x="44" y="68" width="10" height="10" rx="2" fill="#0274c5"/>
    <rect x="66" y="68" width="10" height="10" rx="2" fill="#0274c5"/>
    <rect x="55" y="78" width="10" height="14" rx="2" fill="#10b981"/>
  </svg>`
)}`;

const DEFAULT_SIGNATURE_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 80">
    <path d="M22 52 C42 20, 62 66, 86 38 C104 18, 118 62, 145 42 C164 28, 184 54, 218 36" fill="none" stroke="#1e3a5f" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M40 64 Q120 58 205 64" fill="none" stroke="#1e3a5f" stroke-width="1.4" opacity="0.5"/>
  </svg>`
)}`;

function hashPwdSeed(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

/**
 * Translates SQLite-style SQL queries used across API routes into standard PostgreSQL
 * while preserving string literals untouched.
 */
function translateSqlToPostgres(sql: string, expectReturningId = false): string {
  let out = sql;

  // Replace SQLite date/time functions
  out = out.replace(/strftime\(\s*'%Y-%m'\s*,\s*([^)]+)\)/gi, "substr($1, 1, 7)");
  out = out.replace(/datetime\(\s*'now'\s*\)/gi, "to_char(NOW(), 'YYYY-MM-DD HH24:MI:SS')");
  out = out.replace(/date\(\s*'now'\s*\)/gi, "to_char(CURRENT_DATE, 'YYYY-MM-DD')");

  // Replace INSERT OR IGNORE INTO ... -> INSERT INTO ... ON CONFLICT DO NOTHING
  const isInsertOrIgnore = /^\s*INSERT\s+OR\s+IGNORE\s+INTO\s+/i.test(out);
  if (isInsertOrIgnore) {
    out = out.replace(/^\s*INSERT\s+OR\s+IGNORE\s+INTO\s+/i, "INSERT INTO ");
    if (!/ON\s+CONFLICT/i.test(out)) {
      out = `${out.trim().replace(/;$/, "")} ON CONFLICT DO NOTHING`;
    }
  }

  // Convert positional ? placeholders (outside single-quoted strings) into $1, $2, ...
  let paramIdx = 0;
  let inSingleQuote = false;
  let converted = "";
  for (let i = 0; i < out.length; i++) {
    const ch = out[i];
    if (ch === "'") {
      converted += ch;
      if (inSingleQuote && out[i + 1] === "'") {
        converted += "'";
        i++;
      } else {
        inSingleQuote = !inSingleQuote;
      }
    } else if (ch === "?" && !inSingleQuote) {
      paramIdx++;
      converted += `$${paramIdx}`;
    } else {
      converted += ch;
    }
  }
  out = converted.trim().replace(/;$/, "");

  // Append RETURNING id for INSERTs on tables that have an `id` column
  if (
    expectReturningId &&
    /^\s*INSERT\s+INTO\s+/i.test(out) &&
    !/RETURNING\s+/i.test(out) &&
    !/INSERT\s+INTO\s+(notice_reads|stored_files)\b/i.test(out)
  ) {
    out = `${out} RETURNING id`;
  }

  return out;
}

function wrapPostgresPool(pool: Pool): DbClient {
  return {
    dialect: "postgres",
    async queryOne<T = Record<string, unknown>>(
      sql: string,
      args: InValue[] = []
    ): Promise<T | undefined> {
      const pgSql = translateSqlToPostgres(sql, false);
      const res = await pool.query(pgSql, args);
      if (!res.rows || res.rows.length === 0) return undefined;
      return res.rows[0] as T;
    },
    async queryAll<T = Record<string, unknown>>(
      sql: string,
      args: InValue[] = []
    ): Promise<T[]> {
      const pgSql = translateSqlToPostgres(sql, false);
      const res = await pool.query(pgSql, args);
      return (res.rows || []) as T[];
    },
    async execute(
      sql: string,
      args: InValue[] = []
    ): Promise<{ lastInsertRowid: number; rowsAffected: number }> {
      const isInsert = /^\s*INSERT\s+/i.test(sql);
      const pgSql = translateSqlToPostgres(sql, isInsert);
      const res = await pool.query(pgSql, args);
      const returnedId =
        res.rows && res.rows[0] && res.rows[0].id !== undefined
          ? Number(res.rows[0].id)
          : 0;
      return {
        lastInsertRowid: returnedId,
        rowsAffected: Number(res.rowCount ?? 0),
      };
    },
  };
}

function wrapSqliteClient(raw: Client): DbClient {
  return {
    dialect: "sqlite",
    async queryOne<T = Record<string, unknown>>(
      sql: string,
      args: InValue[] = []
    ): Promise<T | undefined> {
      const res = await raw.execute({ sql, args });
      if (!res.rows || res.rows.length === 0) return undefined;
      return res.rows[0] as unknown as T;
    },
    async queryAll<T = Record<string, unknown>>(
      sql: string,
      args: InValue[] = []
    ): Promise<T[]> {
      const res = await raw.execute({ sql, args });
      return (res.rows || []) as unknown as T[];
    },
    async execute(
      sql: string,
      args: InValue[] = []
    ): Promise<{ lastInsertRowid: number; rowsAffected: number }> {
      const res = await raw.execute({ sql, args });
      return {
        lastInsertRowid: Number(res.lastInsertRowid ?? 0),
        rowsAffected: Number(res.rowsAffected ?? 0),
      };
    },
  };
}

let cachedClient: DbClient | null = null;
let initPromise: Promise<void> | null = null;

function buildClient(): DbClient {
  const pgUrl = (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.SUPABASE_DB_URL ||
    ""
  ).trim();

  if (pgUrl.startsWith("postgres://") || pgUrl.startsWith("postgresql://")) {
    const pool = new Pool({
      connectionString: pgUrl,
      ssl: { rejectUnauthorized: false },
      max: 5,
    });
    return wrapPostgresPool(pool);
  }

  const tursoUrl = process.env.TURSO_DATABASE_URL?.trim();
  const tursoToken = process.env.TURSO_AUTH_TOKEN?.trim();
  if (tursoUrl) {
    return wrapSqliteClient(
      createClient({
        url: tursoUrl,
        authToken: tursoToken || undefined,
      })
    );
  }

  const dataDir = path.join(process.cwd(), "data");
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const dbPath = path.join(dataDir, "vaad.db").replace(/\\/g, "/");
  return wrapSqliteClient(createClient({ url: `file:${dbPath}` }));
}

export async function getDb(): Promise<DbClient> {
  if (!cachedClient) {
    cachedClient = buildClient();
  }
  if (!initPromise) {
    initPromise = initSchema(cachedClient).catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  await initPromise;
  return cachedClient;
}

function getSchemaStatements(dialect: "sqlite" | "postgres"): string[] {
  const pk = dialect === "postgres" ? "SERIAL PRIMARY KEY" : "INTEGER PRIMARY KEY AUTOINCREMENT";
  const real = dialect === "postgres" ? "DOUBLE PRECISION" : "REAL";
  const nowDefault =
    dialect === "postgres"
      ? "to_char(NOW(), 'YYYY-MM-DD HH24:MI:SS')"
      : "datetime('now')";

  return [
    `CREATE TABLE IF NOT EXISTS building (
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
      base_monthly_fee ${real} NOT NULL DEFAULT 121,
      rate_per_sqm ${real} NOT NULL DEFAULT 3.5,
      opening_balance ${real} NOT NULL DEFAULT 0,
      actual_bank_balance ${real},
      bank_reconciled_at TEXT,
      bank_reconciliation_notes TEXT NOT NULL DEFAULT '',
      next_receipt_number INTEGER NOT NULL DEFAULT 1001
    )`,
    `CREATE TABLE IF NOT EXISTS apartments (
      id ${pk},
      number TEXT NOT NULL UNIQUE,
      floor ${real} NOT NULL DEFAULT 1,
      sqm ${real} NOT NULL DEFAULT 90,
      rooms ${real} NOT NULL DEFAULT 3,
      occupancy_type TEXT NOT NULL DEFAULT 'OWNER_OCCUPIED',
      custom_monthly_fee ${real},
      credit_balance ${real} NOT NULL DEFAULT 0,
      opening_debt ${real} NOT NULL DEFAULT 0
    )`,
    `CREATE TABLE IF NOT EXISTS users (
      id ${pk},
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL CHECK (role IN ('ADMIN','OWNER','TENANT')),
      apartment_id INTEGER REFERENCES apartments(id) ON DELETE SET NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (${nowDefault})
    )`,
    `CREATE TABLE IF NOT EXISTS committee_rotations (
      id ${pk},
      from_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      from_user_name TEXT NOT NULL,
      to_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      to_user_name TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      rotated_at TEXT NOT NULL DEFAULT (${nowDefault})
    )`,
    `CREATE TABLE IF NOT EXISTS owners (
      id ${pk},
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      apartment_id INTEGER NOT NULL UNIQUE REFERENCES apartments(id) ON DELETE CASCADE,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      alternative_address TEXT NOT NULL DEFAULT '',
      lives_in_building INTEGER NOT NULL DEFAULT 0
    )`,
    `CREATE TABLE IF NOT EXISTS tenants (
      id ${pk},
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
      open_debt ${real} NOT NULL DEFAULT 0
    )`,
    `CREATE TABLE IF NOT EXISTS capital_projects (
      id ${pk},
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      total_amount ${real} NOT NULL,
      split_mode TEXT NOT NULL DEFAULT 'EQUAL',
      due_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (${nowDefault})
    )`,
    `CREATE TABLE IF NOT EXISTS charges (
      id ${pk},
      apartment_id INTEGER NOT NULL REFERENCES apartments(id) ON DELETE CASCADE,
      charge_type TEXT NOT NULL CHECK (charge_type IN ('REGULAR','CAPITAL','OPENING_DEBT')),
      payer_role TEXT NOT NULL CHECK (payer_role IN ('OWNER','TENANT')),
      tenant_id INTEGER REFERENCES tenants(id) ON DELETE SET NULL,
      payer_name TEXT NOT NULL,
      title TEXT NOT NULL,
      billing_month TEXT,
      project_id INTEGER REFERENCES capital_projects(id) ON DELETE CASCADE,
      amount ${real} NOT NULL,
      paid_amount ${real} NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'UNPAID' CHECK (status IN ('UNPAID','PARTIAL','PAID')),
      due_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (${nowDefault})
    )`,
    `CREATE TABLE IF NOT EXISTS receipts (
      id ${pk},
      receipt_number INTEGER NOT NULL UNIQUE,
      apartment_id INTEGER NOT NULL REFERENCES apartments(id) ON DELETE CASCADE,
      payer_role TEXT NOT NULL CHECK (payer_role IN ('OWNER','TENANT')),
      payer_name TEXT NOT NULL,
      payer_phone TEXT NOT NULL DEFAULT '',
      payer_email TEXT NOT NULL DEFAULT '',
      amount ${real} NOT NULL,
      payment_method TEXT NOT NULL,
      reference_number TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL,
      months_covered TEXT NOT NULL DEFAULT '',
      payment_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (${nowDefault})
    )`,
    `CREATE TABLE IF NOT EXISTS payment_reports (
      id ${pk},
      apartment_id INTEGER NOT NULL REFERENCES apartments(id) ON DELETE CASCADE,
      submitted_by_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      payer_role TEXT NOT NULL CHECK (payer_role IN ('OWNER','TENANT')),
      payer_name TEXT NOT NULL,
      charge_id INTEGER REFERENCES charges(id) ON DELETE SET NULL,
      amount ${real} NOT NULL,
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
      created_at TEXT NOT NULL DEFAULT (${nowDefault})
    )`,
    `CREATE TABLE IF NOT EXISTS expense_categories (
      id ${pk},
      name TEXT NOT NULL UNIQUE,
      is_default INTEGER NOT NULL DEFAULT 0
    )`,
    `CREATE TABLE IF NOT EXISTS vendors (
      id ${pk},
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      monthly_cost ${real} NOT NULL DEFAULT 0,
      billing_day INTEGER NOT NULL DEFAULT 1,
      contract_start TEXT,
      contract_end TEXT,
      notes TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1
    )`,
    `CREATE TABLE IF NOT EXISTS tickets (
      id ${pk},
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
      repair_cost ${real},
      invoice_file_url TEXT,
      linked_transaction_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (${nowDefault}),
      updated_at TEXT NOT NULL DEFAULT (${nowDefault})
    )`,
    `CREATE TABLE IF NOT EXISTS ledger_transactions (
      id ${pk},
      type TEXT NOT NULL CHECK (type IN ('INCOME','EXPENSE')),
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      amount ${real} NOT NULL,
      transaction_date TEXT NOT NULL,
      apartment_id INTEGER REFERENCES apartments(id) ON DELETE SET NULL,
      vendor_id INTEGER REFERENCES vendors(id) ON DELETE SET NULL,
      receipt_id INTEGER REFERENCES receipts(id) ON DELETE SET NULL,
      ticket_id INTEGER REFERENCES tickets(id) ON DELETE SET NULL,
      payment_method TEXT,
      invoice_file_url TEXT,
      created_at TEXT NOT NULL DEFAULT (${nowDefault})
    )`,
    `CREATE TABLE IF NOT EXISTS documents (
      id ${pk},
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      visibility TEXT NOT NULL DEFAULT 'ALL' CHECK (visibility IN ('ALL','OWNERS_ONLY','ADMIN_ONLY')),
      file_url TEXT NOT NULL,
      file_name TEXT NOT NULL,
      file_size INTEGER NOT NULL DEFAULT 0,
      uploaded_by_name TEXT NOT NULL,
      document_date TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (${nowDefault})
    )`,
    `CREATE TABLE IF NOT EXISTS notices (
      id ${pk},
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      audience TEXT NOT NULL DEFAULT 'ALL' CHECK (audience IN ('ALL','OWNERS_ONLY')),
      is_pinned INTEGER NOT NULL DEFAULT 0,
      author_name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (${nowDefault})
    )`,
    `CREATE TABLE IF NOT EXISTS notice_reads (
      notice_id INTEGER NOT NULL REFERENCES notices(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      read_at TEXT NOT NULL DEFAULT (${nowDefault}),
      PRIMARY KEY (notice_id, user_id)
    )`,
    `CREATE TABLE IF NOT EXISTS polls (
      id ${pk},
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      closes_at TEXT NOT NULL,
      is_closed INTEGER NOT NULL DEFAULT 0,
      created_by_name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (${nowDefault})
    )`,
    `CREATE TABLE IF NOT EXISTS poll_options (
      id ${pk},
      poll_id INTEGER NOT NULL REFERENCES polls(id) ON DELETE CASCADE,
      label TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS poll_votes (
      id ${pk},
      poll_id INTEGER NOT NULL REFERENCES polls(id) ON DELETE CASCADE,
      option_id INTEGER NOT NULL REFERENCES poll_options(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      apartment_id INTEGER NOT NULL REFERENCES apartments(id) ON DELETE CASCADE,
      voted_at TEXT NOT NULL DEFAULT (${nowDefault}),
      UNIQUE (poll_id, apartment_id)
    )`,
    `CREATE TABLE IF NOT EXISTS whatsapp_logs (
      id ${pk},
      target_type TEXT NOT NULL CHECK (target_type IN ('PERSONAL','GROUP_RESIDENTS','GROUP_OWNERS')),
      recipient_name TEXT NOT NULL,
      recipient_phone TEXT NOT NULL DEFAULT '',
      apartment_number TEXT,
      message TEXT NOT NULL,
      sent_by_name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (${nowDefault})
    )`,
    `CREATE TABLE IF NOT EXISTS registration_requests (
      id ${pk},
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
      created_at TEXT NOT NULL DEFAULT (${nowDefault})
    )`,
    `CREATE TABLE IF NOT EXISTS stored_files (
      filename TEXT PRIMARY KEY,
      original_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      data_base64 TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (${nowDefault})
    )`,
  ];
}

async function initSchema(db: DbClient) {
  for (const stmt of getSchemaStatements(db.dialect)) {
    await db.execute(stmt);
  }

  const existing = await db.queryOne<{ c: number }>(
    "SELECT COUNT(*) as c FROM building"
  );
  if (Number(existing?.c || 0) === 0) {
    for (const cat of DEFAULT_EXPENSE_CATEGORIES) {
      await db.execute(
        "INSERT OR IGNORE INTO expense_categories (name, is_default) VALUES (?, 1)",
        [cat]
      );
    }
    await db.execute(
      `INSERT INTO building (
        id, name, street, street_number, city, floors_count, apartments_count,
        logo_data_url, signature_data_url, invite_code
      ) VALUES (1, 'ארבע ארצות 37', 'ארבע ארצות', '37', 'תל אביב-יפו', 4, 12, ?, ?, 'VAAD-37')`,
      [DEFAULT_LOGO_SVG, DEFAULT_SIGNATURE_SVG]
    );
    await db.execute(
      `INSERT OR IGNORE INTO users (id, email, password_hash, full_name, phone, role, is_active)
       VALUES (1, 'admin@vaad.co.il', ?, 'מנהל ועד הבית', '', 'ADMIN', 1)`,
      [hashPwdSeed("123456")]
    );
  }
}
