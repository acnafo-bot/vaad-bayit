import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getBuildingProfile } from "@/lib/finance";
import { handleApiError } from "@/lib/api-helpers";

export async function GET() {
  try {
    const user = await requireUser();
    const db = await getDb();
    const building = await getBuildingProfile(db);

    const rotations = await db.queryAll<Record<string, unknown>>(
      `SELECT id, from_user_id, from_user_name, to_user_id, to_user_name, notes, rotated_at
       FROM committee_rotations ORDER BY rotated_at DESC`
    );

    const eligibleUsers =
      user.role === "ADMIN"
        ? await db.queryAll<Record<string, unknown>>(
            `SELECT u.id, u.full_name, u.email, u.role, a.number as apartment_number
             FROM users u
             LEFT JOIN apartments a ON a.id = u.apartment_id
             WHERE u.is_active = 1 AND u.role IN ('OWNER', 'ADMIN')
             ORDER BY CAST(a.number AS INTEGER), u.full_name`
          )
        : [];

    return NextResponse.json({
      building,
      rotations: rotations.map((r) => ({
        id: Number(r.id),
        fromUserId: r.from_user_id ? Number(r.from_user_id) : null,
        fromUserName: String(r.from_user_name),
        toUserId: Number(r.to_user_id),
        toUserName: String(r.to_user_name),
        notes: String(r.notes || ""),
        rotatedAt: String(r.rotated_at),
      })),
      eligibleUsers: eligibleUsers.map((u) => ({
        id: Number(u.id),
        fullName: String(u.full_name),
        email: String(u.email),
        role: String(u.role),
        apartmentNumber: u.apartment_number ? String(u.apartment_number) : null,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    await requireUser(["ADMIN"]);
    const body = await req.json();
    const db = await getDb();

    await db.execute(
      `UPDATE building SET
        name = ?,
        street = ?,
        street_number = ?,
        entrance = ?,
        city = ?,
        zip_code = ?,
        gush = ?,
        helka = ?,
        emergency_phone = ?,
        shared_property_notes = ?,
        floors_count = ?,
        apartments_count = ?,
        bank_name = ?,
        bank_branch = ?,
        bank_account = ?,
        bank_beneficiary = ?,
        bit_link = ?,
        paybox_link = ?,
        credit_card_payment_link = ?,
        credit_card_provider = ?,
        credit_card_last4 = ?,
        credit_card_holder = ?,
        credit_card_expiry = ?,
        whatsapp_residents_group_name = ?,
        whatsapp_residents_group_link = ?,
        whatsapp_owners_group_name = ?,
        whatsapp_owners_group_link = ?,
        logo_data_url = COALESCE(?, logo_data_url),
        signature_data_url = COALESCE(?, signature_data_url),
        fee_mode = ?,
        base_monthly_fee = ?,
        rate_per_sqm = ?,
        opening_balance = ?
       WHERE id = 1`,
      [
        String(body.name || ""),
        String(body.street || ""),
        String(body.streetNumber || ""),
        String(body.entrance || ""),
        String(body.city || ""),
        String(body.zipCode || ""),
        String(body.gush || ""),
        String(body.helka || ""),
        String(body.emergencyPhone || ""),
        String(body.sharedPropertyNotes || ""),
        Number(body.floorsCount || 1),
        Number(body.apartmentsCount || 1),
        String(body.bankName || ""),
        String(body.bankBranch || ""),
        String(body.bankAccount || ""),
        String(body.bankBeneficiary || ""),
        String(body.bitLink || ""),
        String(body.payboxLink || ""),
        String(body.creditCardPaymentLink || ""),
        String(body.creditCardProvider || ""),
        String(body.creditCardLast4 || "").replace(/[^\d]/g, "").slice(-4),
        String(body.creditCardHolder || ""),
        String(body.creditCardExpiry || ""),
        String(body.whatsappResidentsGroupName || "קבוצת דיירים גרים / שוכרים"),
        String(body.whatsappResidentsGroupLink || ""),
        String(body.whatsappOwnersGroupName || "קבוצת בעלי דירות"),
        String(body.whatsappOwnersGroupLink || ""),
        body.logoDataUrl !== undefined ? body.logoDataUrl : null,
        body.signatureDataUrl !== undefined ? body.signatureDataUrl : null,
        String(body.feeMode || "UNIFORM"),
        Number(body.baseMonthlyFee || 0),
        Number(body.ratePerSqm || 0),
        Number(body.openingBalance || 0),
      ]
    );

    return NextResponse.json({ building: await getBuildingProfile(db) });
  } catch (err) {
    return handleApiError(err);
  }
}
