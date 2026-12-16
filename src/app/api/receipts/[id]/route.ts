import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getBuildingProfile } from "@/lib/finance";
import { handleApiError } from "@/lib/api-helpers";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const db = await getDb();

    const r = await db.queryOne<Record<string, unknown>>(
      `SELECT r.*, a.number as apartment_number
       FROM receipts r
       JOIN apartments a ON a.id = r.apartment_id
       WHERE r.id = ?`,
      [Number(id)]
    );

    if (!r) {
      return NextResponse.json({ error: "הקבלה לא נמצאה" }, { status: 404 });
    }

    if (user.role === "OWNER" && Number(r.apartment_id) !== user.apartmentId) {
      return NextResponse.json(
        { error: "אין הרשאה לצפות בקבלה זו" },
        { status: 403 }
      );
    }
    if (
      user.role === "TENANT" &&
      (Number(r.apartment_id) !== user.apartmentId ||
        String(r.payer_role) !== "TENANT" ||
        String(r.payer_name) !== user.fullName)
    ) {
      return NextResponse.json(
        { error: "אין הרשאה לצפות בקבלה זו" },
        { status: 403 }
      );
    }

    const building = await getBuildingProfile(db);

    return NextResponse.json({
      receipt: {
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
      },
      building,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
