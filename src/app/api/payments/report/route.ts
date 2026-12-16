import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { saveUploadedFile } from "@/lib/uploads";
import { handleApiError } from "@/lib/api-helpers";

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const db = await getDb();

    const contentType = req.headers.get("content-type") || "";
    let apartmentId = user.apartmentId || 0;
    let chargeId: number | null = null;
    let amount = 0;
    let paymentMethod = "BIT";
    let paymentDate = new Date().toISOString().slice(0, 10);
    let referenceNumber = "";
    let monthsCovered = "";
    let notes = "";
    let proofFileUrl: string | null = null;

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      if (user.role === "ADMIN" && form.get("apartmentId")) {
        apartmentId = Number(form.get("apartmentId"));
      }
      chargeId = form.get("chargeId") ? Number(form.get("chargeId")) : null;
      amount = Number(form.get("amount") || 0);
      paymentMethod = String(form.get("paymentMethod") || "BIT");
      paymentDate = String(form.get("paymentDate") || paymentDate);
      referenceNumber = String(form.get("referenceNumber") || "");
      monthsCovered = String(form.get("monthsCovered") || "");
      notes = String(form.get("notes") || "");
      const proofFile = form.get("proof");
      if (proofFile instanceof File && proofFile.size > 0) {
        const saved = await saveUploadedFile(proofFile);
        proofFileUrl = saved.fileUrl;
      }
    } else {
      const body = await req.json();
      if (user.role === "ADMIN" && body.apartmentId) {
        apartmentId = Number(body.apartmentId);
      }
      chargeId = body.chargeId ? Number(body.chargeId) : null;
      amount = Number(body.amount || 0);
      paymentMethod = String(body.paymentMethod || "BIT");
      paymentDate = String(body.paymentDate || paymentDate);
      referenceNumber = String(body.referenceNumber || "");
      monthsCovered = String(body.monthsCovered || "");
      notes = String(body.notes || "");
    }

    if (!apartmentId || amount <= 0) {
      return NextResponse.json(
        { error: "יש להזין סכום תשלום תקין" },
        { status: 400 }
      );
    }

    const payerRole = user.role === "TENANT" ? "TENANT" : "OWNER";

    const res = await db.execute(
      `INSERT INTO payment_reports (
        apartment_id, submitted_by_user_id, payer_role, payer_name, charge_id,
        amount, payment_method, payment_date, reference_number, months_covered,
        proof_file_url, notes, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
      [
        apartmentId,
        user.id,
        payerRole,
        user.fullName,
        chargeId,
        amount,
        paymentMethod,
        paymentDate,
        referenceNumber,
        monthsCovered,
        proofFileUrl,
        notes,
      ]
    );

    return NextResponse.json(
      {
        id: res.lastInsertRowid,
        message: "דיווח התשלום נשלח בהצלחה ועבר לתור האישורים של ועד הבית!",
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
