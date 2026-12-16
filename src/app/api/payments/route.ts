import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { recordPaymentAndGenerateReceipt } from "@/lib/finance";
import { PaymentMethod } from "@/lib/types";
import { handleApiError } from "@/lib/api-helpers";

export async function GET() {
  try {
    const user = await requireUser();
    const db = await getDb();

    let receiptsSql = `
      SELECT r.*, a.number as apartment_number
      FROM receipts r
      JOIN apartments a ON a.id = r.apartment_id
      WHERE 1=1
    `;
    const rParams: (string | number)[] = [];
    if (user.role === "OWNER") {
      receiptsSql += " AND r.apartment_id = ?";
      rParams.push(user.apartmentId || -1);
    } else if (user.role === "TENANT") {
      receiptsSql +=
        " AND r.apartment_id = ? AND r.payer_role = 'TENANT' AND r.payer_name = ?";
      rParams.push(user.apartmentId || -1, user.fullName);
    }
    receiptsSql += " ORDER BY r.receipt_number DESC";

    let reportsSql = `
      SELECT pr.*, a.number as apartment_number, c.title as charge_title
      FROM payment_reports pr
      JOIN apartments a ON a.id = pr.apartment_id
      LEFT JOIN charges c ON c.id = pr.charge_id
      WHERE 1=1
    `;
    const pParams: (string | number)[] = [];
    if (user.role !== "ADMIN") {
      reportsSql += " AND pr.submitted_by_user_id = ?";
      pParams.push(user.id);
    }
    reportsSql +=
      " ORDER BY CASE pr.status WHEN 'PENDING' THEN 0 ELSE 1 END, pr.created_at DESC";

    const [receiptRows, reportRows] = await Promise.all([
      db.queryAll<Record<string, unknown>>(receiptsSql, rParams),
      db.queryAll<Record<string, unknown>>(reportsSql, pParams),
    ]);

    return NextResponse.json({
      receipts: receiptRows.map((r) => ({
        id: Number(r.id),
        receiptNumber: Number(r.receipt_number),
        apartmentId: Number(r.apartment_id),
        apartmentNumber: String(r.apartment_number),
        payerRole: String(r.payer_role),
        payerName: String(r.payer_name),
        payerPhone: String(r.payer_phone || ""),
        payerEmail: String(r.payer_email || ""),
        amount: Number(r.amount),
        paymentMethod: String(r.payment_method),
        referenceNumber: String(r.reference_number || ""),
        description: String(r.description),
        monthsCovered: String(r.months_covered || ""),
        paymentDate: String(r.payment_date),
        createdAt: String(r.created_at),
      })),
      reports: reportRows.map((pr) => ({
        id: Number(pr.id),
        apartmentId: Number(pr.apartment_id),
        apartmentNumber: String(pr.apartment_number),
        submittedByUserId: Number(pr.submitted_by_user_id),
        payerRole: String(pr.payer_role),
        payerName: String(pr.payer_name),
        chargeId: pr.charge_id ? Number(pr.charge_id) : null,
        chargeTitle: pr.charge_title ? String(pr.charge_title) : null,
        amount: Number(pr.amount),
        paymentMethod: String(pr.payment_method),
        paymentDate: String(pr.payment_date),
        referenceNumber: String(pr.reference_number || ""),
        monthsCovered: String(pr.months_covered || ""),
        proofFileUrl: pr.proof_file_url ? String(pr.proof_file_url) : null,
        notes: String(pr.notes || ""),
        status: String(pr.status),
        reviewedByName: pr.reviewed_by_name ? String(pr.reviewed_by_name) : null,
        reviewedAt: pr.reviewed_at ? String(pr.reviewed_at) : null,
        rejectionReason: pr.rejection_reason
          ? String(pr.rejection_reason)
          : null,
        createdAt: String(pr.created_at),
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

    const apartmentId = Number(body.apartmentId);
    const amount = Number(body.amount || 0);
    if (!apartmentId || amount <= 0) {
      return NextResponse.json(
        { error: "יש לבחור דירה וסכום תשלום חיובי" },
        { status: 400 }
      );
    }

    const payerRole: "OWNER" | "TENANT" =
      body.payerRole === "TENANT" ? "TENANT" : "OWNER";

    let payerName = String(body.payerName || "").trim();
    let payerPhone = String(body.payerPhone || "").trim();
    let payerEmail = String(body.payerEmail || "").trim();

    if (!payerName) {
      if (payerRole === "TENANT") {
        const t = await db.queryOne<{
          full_name: string;
          phone: string;
          email: string;
        }>(
          "SELECT full_name, phone, email FROM tenants WHERE apartment_id = ? AND is_active = 1 LIMIT 1",
          [apartmentId]
        );
        if (t) {
          payerName = String(t.full_name);
          payerPhone = String(t.phone || "");
          payerEmail = String(t.email || "");
        }
      }
      if (!payerName) {
        const o = await db.queryOne<{
          full_name: string;
          phone: string;
          email: string;
        }>(
          "SELECT full_name, phone, email FROM owners WHERE apartment_id = ? LIMIT 1",
          [apartmentId]
        );
        if (o) {
          payerName = String(o.full_name);
          payerPhone = String(o.phone || "");
          payerEmail = String(o.email || "");
        }
      }
    }

    const result = await recordPaymentAndGenerateReceipt(db, {
      apartmentId,
      chargeId: body.chargeId ? Number(body.chargeId) : null,
      payerRole,
      payerName: payerName || "דייר",
      payerPhone,
      payerEmail,
      amount,
      paymentMethod: (body.paymentMethod || "BANK_TRANSFER") as PaymentMethod,
      paymentDate: String(
        body.paymentDate || new Date().toISOString().slice(0, 10)
      ),
      referenceNumber: String(body.referenceNumber || ""),
      description: String(
        body.description ||
          (body.isPrepayment
            ? `תשלום דמי ועד מראש (${body.prepaymentMonths || 12} חודשים)`
            : "תשלום דמי ועד בית")
      ),
      monthsCovered: String(body.monthsCovered || ""),
      isPrepayment: Boolean(body.isPrepayment),
      prepaymentMonths: body.prepaymentMonths
        ? Number(body.prepaymentMonths)
        : undefined,
    });

    return NextResponse.json(
      {
        ...result,
        message: `התשלום נרשם בהצלחה והופקה קבלה מס׳ #${result.receiptNumber}`,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
