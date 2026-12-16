import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";

export async function GET() {
  try {
    await requireUser();
    const db = await getDb();
    const rows = await db.queryAll<Record<string, unknown>>(
      "SELECT * FROM vendors WHERE is_active = 1 ORDER BY billing_day ASC, name ASC"
    );

    return NextResponse.json({
      vendors: rows.map((v) => ({
        id: Number(v.id),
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
      })),
    });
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
      await db.execute(
        `INSERT INTO ledger_transactions (type, category, description, amount, transaction_date, vendor_id, payment_method)
         VALUES ('EXPENSE', ?, ?, ?, ?, ?, 'BANK_TRANSFER')`,
        [
          String(v.category),
          `תשלום שוטף לספק — ${String(v.name)}`,
          amount,
          txDate,
          Number(v.id),
        ]
      );
      return NextResponse.json(
        { ok: true, message: "ההוצאה לספק נרשמה בספר התנועות." },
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
