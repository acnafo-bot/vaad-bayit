import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { recordPaymentAndGenerateReceipt } from "@/lib/finance";
import { PaymentMethod } from "@/lib/types";
import { handleApiError } from "@/lib/api-helpers";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireUser(["ADMIN"]);
    const { id } = await context.params;
    const reportId = Number(id);
    const body = await req.json();
    const action = String(body.action || "");

    const db = await getDb();
    const report = await db.queryOne<Record<string, unknown>>(
      "SELECT * FROM payment_reports WHERE id = ?",
      [reportId]
    );

    if (!report) {
      return NextResponse.json(
        { error: "דיווח התשלום לא נמצא" },
        { status: 404 }
      );
    }
    if (String(report.status) !== "PENDING") {
      return NextResponse.json(
        { error: "דיווח זה כבר טופל בעבר" },
        { status: 400 }
      );
    }

    if (action === "REJECT") {
      await db.execute(
        `UPDATE payment_reports
         SET status = 'REJECTED', reviewed_by_name = ?, reviewed_at = datetime('now'), rejection_reason = ?
         WHERE id = ?`,
        [
          admin.fullName,
          String(body.rejectionReason || "לא נמצאה התאמה בבנק"),
          reportId,
        ]
      );

      return NextResponse.json({ ok: true, message: "דיווח התשלום נדחה." });
    }

    if (action === "APPROVE") {
      const submitter = await db.queryOne<{ phone: string; email: string }>(
        "SELECT phone, email FROM users WHERE id = ?",
        [Number(report.submitted_by_user_id)]
      );

      const receiptInfo = await recordPaymentAndGenerateReceipt(db, {
        apartmentId: Number(report.apartment_id),
        chargeId: report.charge_id ? Number(report.charge_id) : null,
        payerRole: String(report.payer_role) as "OWNER" | "TENANT",
        payerName: String(report.payer_name),
        payerPhone: submitter?.phone ? String(submitter.phone) : "",
        payerEmail: submitter?.email ? String(submitter.email) : "",
        amount: Number(report.amount),
        paymentMethod: String(report.payment_method) as PaymentMethod,
        paymentDate: String(report.payment_date),
        referenceNumber: String(report.reference_number || ""),
        description: report.months_covered
          ? `תשלום דמי ועד (${String(report.months_covered)})`
          : "תשלום דמי ועד בית (אושר מדיווח דייר)",
        monthsCovered: String(report.months_covered || ""),
      });

      await db.execute(
        `UPDATE payment_reports
         SET status = 'APPROVED', reviewed_by_name = ?, reviewed_at = datetime('now')
         WHERE id = ?`,
        [admin.fullName, reportId]
      );

      return NextResponse.json({
        ok: true,
        ...receiptInfo,
        message: `התשלום אושר והופקה קבלה מס׳ #${receiptInfo.receiptNumber}!`,
      });
    }

    return NextResponse.json({ error: "פעולה לא תקינה" }, { status: 400 });
  } catch (err) {
    return handleApiError(err);
  }
}
