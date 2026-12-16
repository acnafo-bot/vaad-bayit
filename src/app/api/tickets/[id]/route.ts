import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { saveUploadedFile } from "@/lib/uploads";
import { handleApiError } from "@/lib/api-helpers";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireUser(["ADMIN"]);
    const { id } = await context.params;
    const ticketId = Number(id);
    const db = await getDb();

    const ticket = await db.queryOne<Record<string, unknown>>(
      "SELECT * FROM tickets WHERE id = ?",
      [ticketId]
    );
    if (!ticket) {
      return NextResponse.json({ error: "הקריאה לא נמצאה" }, { status: 404 });
    }

    const contentType = req.headers.get("content-type") || "";
    let status = String(ticket.status);
    let vendorId: number | null = ticket.vendor_id
      ? Number(ticket.vendor_id)
      : null;
    let repairCost: number | null = ticket.repair_cost
      ? Number(ticket.repair_cost)
      : null;
    let invoiceFileUrl: string | null = ticket.invoice_file_url
      ? String(ticket.invoice_file_url)
      : null;
    let recordInLedger = false;
    let expenseCategory = "תיקונים, אינסטלציה ושונות";

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      if (form.get("status")) status = String(form.get("status"));
      if (form.get("vendorId") !== null) {
        const vStr = String(form.get("vendorId"));
        vendorId = vStr ? Number(vStr) : null;
      }
      if (form.get("repairCost")) repairCost = Number(form.get("repairCost"));
      recordInLedger = String(form.get("recordInLedger")) === "true";
      if (form.get("expenseCategory"))
        expenseCategory = String(form.get("expenseCategory"));
      const inv = form.get("invoice");
      if (inv instanceof File && inv.size > 0) {
        const saved = await saveUploadedFile(inv);
        invoiceFileUrl = saved.fileUrl;
      }
    } else {
      const body = await req.json();
      if (body.status) status = String(body.status);
      if (body.vendorId !== undefined)
        vendorId = body.vendorId ? Number(body.vendorId) : null;
      if (body.repairCost !== undefined && body.repairCost !== "") {
        repairCost = Number(body.repairCost);
      }
      recordInLedger = Boolean(body.recordInLedger);
      if (body.expenseCategory) expenseCategory = String(body.expenseCategory);
    }

    let linkedTxId = ticket.linked_transaction_id
      ? Number(ticket.linked_transaction_id)
      : null;

    if (recordInLedger && repairCost && repairCost > 0 && !linkedTxId) {
      const txRes = await db.execute(
        `INSERT INTO ledger_transactions (
          type, category, description, amount, transaction_date,
          vendor_id, ticket_id, payment_method, invoice_file_url
        ) VALUES ('EXPENSE', ?, ?, ?, date('now'), ?, ?, 'BANK_TRANSFER', ?)`,
        [
          expenseCategory,
          `חשבונית תיקון תקלה #${ticketId} — ${String(ticket.title)}`,
          repairCost,
          vendorId,
          ticketId,
          invoiceFileUrl,
        ]
      );
      linkedTxId = txRes.lastInsertRowid;
    }

    await db.execute(
      `UPDATE tickets
       SET status = ?,
           vendor_id = ?,
           repair_cost = ?,
           invoice_file_url = ?,
           linked_transaction_id = ?,
           updated_at = datetime('now')
       WHERE id = ?`,
      [status, vendorId, repairCost, invoiceFileUrl, linkedTxId, ticketId]
    );

    return NextResponse.json({
      ok: true,
      linkedTransactionId: linkedTxId,
      message:
        linkedTxId && recordInLedger
          ? "הקריאה עודכנה וחשבונית התיקון נרשמה בספר ההוצאות!"
          : "קריאת השירות עודכנה בהצלחה.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
