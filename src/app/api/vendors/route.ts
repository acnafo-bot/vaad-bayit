import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";

function matchesVendorByCategory(
  vendor: { name: string; category: string },
  txCategory: string,
  txDesc: string
): boolean {
  const vCat = vendor.category.trim();
  const vName = vendor.name.trim();
  const cat = txCategory.trim();
  const desc = txDesc.trim();

  if (cat === vCat) return true;
  if (
    (vCat.includes("גינון") || vName.includes("גנן")) &&
    (cat.includes("גינון") || desc.includes("גינון"))
  ) {
    return true;
  }
  if (
    (vCat.includes("ניקיון") || vName.includes("מנקה")) &&
    (cat.includes("ניקיון") || cat.includes("נקיון"))
  ) {
    return true;
  }
  if (
    (vCat.includes("חשמל") || vName.includes("חשמל")) &&
    cat.includes("חשמל")
  ) {
    return true;
  }
  if (
    (vCat.includes("ביטוח לאומי") || vName.includes("ביטוח לאומי")) &&
    (cat.includes("ביטוח לאומי") || desc.includes("ביטוח לאומי"))
  ) {
    return true;
  }
  return false;
}

export async function GET() {
  try {
    await requireUser();
    const db = await getDb();
    const currentYear = String(new Date().getFullYear());
    const yearStart = `${currentYear}-01-01`;

    const [rows, expenseRows] = await Promise.all([
      db.queryAll<Record<string, unknown>>(
        "SELECT * FROM vendors WHERE is_active = 1 ORDER BY billing_day ASC, name ASC"
      ),
      db.queryAll<Record<string, unknown>>(
        `SELECT id, transaction_date, amount, description, category, vendor_id, payment_method, invoice_file_url
         FROM ledger_transactions
         WHERE type = 'EXPENSE'
         ORDER BY transaction_date DESC, id DESC`
      ),
    ]);

    const vendors = rows.map((v) => {
      const vId = Number(v.id);
      const vObj = { name: String(v.name), category: String(v.category) };

      const matchedPayments = expenseRows
        .filter((tx) => {
          if (tx.vendor_id && Number(tx.vendor_id) === vId) return true;
          if (!tx.vendor_id) {
            return matchesVendorByCategory(
              vObj,
              String(tx.category || ""),
              String(tx.description || "")
            );
          }
          return false;
        })
        .map((tx) => ({
          id: Number(tx.id),
          transactionDate: String(tx.transaction_date),
          amount: Number(tx.amount),
          description: String(tx.description),
          category: String(tx.category),
          paymentMethod: tx.payment_method ? String(tx.payment_method) : null,
          invoiceFileUrl: tx.invoice_file_url ? String(tx.invoice_file_url) : null,
        }));

      const totalPaid = matchedPayments.reduce((s, p) => s + p.amount, 0);
      const ytdPaid = matchedPayments
        .filter((p) => p.transactionDate >= yearStart)
        .reduce((s, p) => s + p.amount, 0);

      return {
        id: vId,
        name: String(v.name),
        category: String(v.category),
        phone: String(v.phone || ""),
        email: String(v.email || ""),
        monthlyCost: Number(v.monthly_cost || 0),
        billingDay: Number(v.billing_day || 1),
        contractStart: v.contract_start ? String(v.contract_start) : null,
        contractEnd: v.contract_end ? String(v.contract_end) : null,
        notes: String(v.notes || ""),
        isActive: Boolean(v.is_active),
        ytdPaid,
        totalPaid,
        payments: matchedPayments,
      };
    });

    return NextResponse.json({ vendors, year: currentYear });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireUser(["ADMIN"]);
    const body = await req.json();
    const db = await getDb();

    if (body.action === "RECORD_MONTHLY_PAYMENT" && body.vendorId) {
      const v = await db.queryOne<Record<string, unknown>>(
        "SELECT * FROM vendors WHERE id = ?",
        [Number(body.vendorId)]
      );
      if (!v) {
        return NextResponse.json({ error: "הספק לא נמצא" }, { status: 404 });
      }
      const amount = Number(body.amount || v.monthly_cost || 0);
      const txDate = String(
        body.transactionDate || new Date().toISOString().slice(0, 10)
      );
      const description = String(
        body.description || `תשלום לספק — ${String(v.name)}`
      ).trim();
      const paymentMethod = String(body.paymentMethod || "BANK_TRANSFER");

      await db.execute(
        `INSERT INTO ledger_transactions (type, category, description, amount, transaction_date, vendor_id, payment_method)
         VALUES ('EXPENSE', ?, ?, ?, ?, ?, ?)`,
        [
          String(v.category),
          description,
          amount,
          txDate,
          Number(v.id),
          paymentMethod,
        ]
      );
      return NextResponse.json(
        { ok: true, message: "התשלום לספק נרשם בספר ההוצאות ונוסף להיסטוריית הספק." },
        { status: 201 }
      );
    }

    const name = String(body.name || "").trim();
    const category = String(body.category || "תיקונים, אינסטלציה ושונות");
    if (!name) {
      return NextResponse.json({ error: "יש להזין שם ספק" }, { status: 400 });
    }

    const res = await db.execute(
      `INSERT INTO vendors (name, category, phone, email, monthly_cost, billing_day, contract_start, contract_end, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name,
        category,
        String(body.phone || ""),
        String(body.email || ""),
        Number(body.monthlyCost || 0),
        Number(body.billingDay || 1),
        body.contractStart || null,
        body.contractEnd || null,
        String(body.notes || ""),
      ]
    );

    return NextResponse.json({ id: res.lastInsertRowid }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await requireUser(["ADMIN"]);
    const url = new URL(req.url);
    const id = Number(url.searchParams.get("id"));
    if (!id) {
      return NextResponse.json({ error: "מזהה חסר" }, { status: 400 });
    }
    const db = await getDb();
    await db.execute("UPDATE vendors SET is_active = 0 WHERE id = ?", [id]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
