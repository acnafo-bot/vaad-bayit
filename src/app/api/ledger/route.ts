import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getBuildingProfile, getFundSummary } from "@/lib/finance";
import { saveUploadedFile } from "@/lib/uploads";
import { handleApiError } from "@/lib/api-helpers";

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser();
    const db = await getDb();
    const url = new URL(req.url);
    const type = url.searchParams.get("type");
    const category = url.searchParams.get("category");
    const month = url.searchParams.get("month");
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");
    const apartmentId = url.searchParams.get("apartmentId");

    let sql = `
      SELECT lt.*, a.number as apartment_number, v.name as vendor_name, r.receipt_number
      FROM ledger_transactions lt
      LEFT JOIN apartments a ON a.id = lt.apartment_id
      LEFT JOIN vendors v ON v.id = lt.vendor_id
      LEFT JOIN receipts r ON r.id = lt.receipt_id
      WHERE 1=1
    `;
    const params: (string | number)[] = [];

    if (user.role === "TENANT") {
      sql += " AND (lt.type = 'EXPENSE' OR lt.category != 'גבייה הונית / פרויקטים')";
    }
    if (type === "INCOME" || type === "EXPENSE") {
      sql += " AND lt.type = ?";
      params.push(type);
    }
    if (category) {
      sql += " AND lt.category = ?";
      params.push(category);
    }
    if (month) {
      sql += " AND strftime('%Y-%m', lt.transaction_date) = ?";
      params.push(month);
    }
    if (from) {
      sql += " AND lt.transaction_date >= ?";
      params.push(from);
    }
    if (to) {
      sql += " AND lt.transaction_date <= ?";
      params.push(to);
    }
    if (apartmentId && user.role === "ADMIN") {
      sql += " AND lt.apartment_id = ?";
      params.push(Number(apartmentId));
    }

    sql += " ORDER BY lt.transaction_date DESC, lt.id DESC";

    const [rows, categories, building, fund] = await Promise.all([
      db.queryAll<Record<string, unknown>>(sql, params),
      db.queryAll<{ id: number; name: string; is_default: number }>(
        "SELECT id, name, is_default FROM expense_categories ORDER BY is_default DESC, name ASC"
      ),
      getBuildingProfile(db),
      getFundSummary(db),
    ]);

    return NextResponse.json({
      transactions: rows.map((t) => ({
        id: Number(t.id),
        type: String(t.type),
        category: String(t.category),
        description:
          user.role === "TENANT" &&
          String(t.type) === "INCOME" &&
          Number(t.apartment_id || 0) !== user.apartmentId
            ? `גביית דמי ועד שוטפים — דירה ${String(t.apartment_number || "")}`
            : String(t.description),
        amount: Number(t.amount),
        transactionDate: String(t.transaction_date),
        apartmentId: t.apartment_id ? Number(t.apartment_id) : null,
        apartmentNumber: t.apartment_number ? String(t.apartment_number) : null,
        vendorId: t.vendor_id ? Number(t.vendor_id) : null,
        vendorName: t.vendor_name ? String(t.vendor_name) : null,
        receiptId:
          user.role === "ADMIN" || Number(t.apartment_id || 0) === user.apartmentId
            ? t.receipt_id
              ? Number(t.receipt_id)
              : null
            : null,
        receiptNumber:
          user.role === "ADMIN" || Number(t.apartment_id || 0) === user.apartmentId
            ? t.receipt_number
              ? Number(t.receipt_number)
              : null
            : null,
        ticketId: t.ticket_id ? Number(t.ticket_id) : null,
        paymentMethod: t.payment_method ? String(t.payment_method) : null,
        invoiceFileUrl: t.invoice_file_url ? String(t.invoice_file_url) : null,
        createdAt: String(t.created_at),
      })),
      categories: categories.map((c) => ({
        id: Number(c.id),
        name: String(c.name),
        isDefault: Boolean(c.is_default),
      })),
      fund,
      reconciliation: {
        systemBalance: fund.systemBalance,
        actualBankBalance: building.actualBankBalance,
        bankGap: fund.bankGap,
        bankReconciledAt: building.bankReconciledAt,
        bankReconciliationNotes: building.bankReconciliationNotes,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireUser(["ADMIN"]);
    const db = await getDb();
    const contentType = req.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const type =
        String(form.get("type") || "EXPENSE") === "INCOME"
          ? "INCOME"
          : "EXPENSE";
      const category = String(
        form.get("category") || "תיקונים, אינסטלציה ושונות"
      );
      const description = String(form.get("description") || "").trim();
      const amount = Number(form.get("amount") || 0);
      const transactionDate = String(
        form.get("transactionDate") || new Date().toISOString().slice(0, 10)
      );
      const vendorId = form.get("vendorId") ? Number(form.get("vendorId")) : null;
      const apartmentId = form.get("apartmentId")
        ? Number(form.get("apartmentId"))
        : null;
      const paymentMethod = String(form.get("paymentMethod") || "BANK_TRANSFER");

      if (!description || amount <= 0) {
        return NextResponse.json(
          { error: "יש להזין תיאור וסכום חיובי" },
          { status: 400 }
        );
      }

      let invoiceFileUrl: string | null = null;
      const file = form.get("invoice");
      if (file instanceof File && file.size > 0) {
        const saved = await saveUploadedFile(file);
        invoiceFileUrl = saved.fileUrl;
      }

      const res = await db.execute(
        `INSERT INTO ledger_transactions (
          type, category, description, amount, transaction_date,
          apartment_id, vendor_id, payment_method, invoice_file_url
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          type,
          category,
          description,
          amount,
          transactionDate,
          apartmentId,
          vendorId,
          paymentMethod,
          invoiceFileUrl,
        ]
      );

      return NextResponse.json({ id: res.lastInsertRowid }, { status: 201 });
    }

    const body = await req.json();
    const action = String(body.action || "ADD_TRANSACTION");

    if (action === "ADD_CATEGORY") {
      const name = String(body.name || "").trim();
      if (!name) {
        return NextResponse.json(
          { error: "יש להזין שם קטגוריה" },
          { status: 400 }
        );
      }
      await db.execute(
        "INSERT OR IGNORE INTO expense_categories (name, is_default) VALUES (?, 0)",
        [name]
      );
      return NextResponse.json({ ok: true, name }, { status: 201 });
    }

    if (action === "RECONCILE_BANK") {
      const actualBankBalance =
        body.actualBankBalance !== null && body.actualBankBalance !== ""
          ? Number(body.actualBankBalance)
          : null;
      const notes = String(body.notes || "");
      await db.execute(
        `UPDATE building
         SET actual_bank_balance = ?,
             bank_reconciled_at = date('now'),
             bank_reconciliation_notes = ?
         WHERE id = 1`,
        [actualBankBalance, notes]
      );
      return NextResponse.json({
        ok: true,
        fund: await getFundSummary(db),
        message: "התאמת הבנק עודכנה בהצלחה.",
      });
    }

    const type = body.type === "INCOME" ? "INCOME" : "EXPENSE";
    const category = String(body.category || "תיקונים, אינסטלציה ושונות");
    const description = String(body.description || "").trim();
    const amount = Number(body.amount || 0);
    const transactionDate = String(
      body.transactionDate || new Date().toISOString().slice(0, 10)
    );

    if (!description || amount <= 0) {
      return NextResponse.json(
        { error: "יש להזין תיאור וסכום חיובי" },
        { status: 400 }
      );
    }

    const res = await db.execute(
      `INSERT INTO ledger_transactions (
        type, category, description, amount, transaction_date,
        apartment_id, vendor_id, payment_method
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        type,
        category,
        description,
        amount,
        transactionDate,
        body.apartmentId ? Number(body.apartmentId) : null,
        body.vendorId ? Number(body.vendorId) : null,
        String(body.paymentMethod || "BANK_TRANSFER"),
      ]
    );

    return NextResponse.json({ id: res.lastInsertRowid }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
