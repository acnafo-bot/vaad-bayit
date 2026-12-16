import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { hashPassword, requireUser } from "@/lib/auth";
import { getApartmentsWithDetails } from "@/lib/finance";
import { handleApiError } from "@/lib/api-helpers";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(["ADMIN", "OWNER"]);
    const { id } = await context.params;
    const apartmentId = Number(id);

    if (user.role === "OWNER" && user.apartmentId !== apartmentId) {
      return NextResponse.json(
        { error: "אין לך הרשאה לעדכן שוכרים בדירה זו" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const mode = String(body.mode || "REPLACE_TENANT");
    const archiveReason = String(
      body.archiveReason || "סיום חוזה והחלפת שוכר"
    );

    const db = await getDb();

    const currentTenant = await db.queryOne<Record<string, unknown>>(
      "SELECT * FROM tenants WHERE apartment_id = ? AND is_active = 1 LIMIT 1",
      [apartmentId]
    );

    if (currentTenant) {
      const tId = Number(currentTenant.id);
      const debtRow = await db.queryOne<{ open_debt: number }>(
        `SELECT COALESCE(SUM(amount - paid_amount), 0) as open_debt
         FROM charges
         WHERE apartment_id = ? AND tenant_id = ? AND status != 'PAID'`,
        [apartmentId, tId]
      );

      const frozenDebt = Number(debtRow?.open_debt || 0);
      await db.execute(
        `UPDATE tenants
         SET is_active = 0,
             archived_at = date('now'),
             archive_reason = ?,
             open_debt = ?
         WHERE id = ?`,
        [archiveReason, frozenDebt, tId]
      );

      if (currentTenant.user_id) {
        await db.execute("UPDATE users SET is_active = 0 WHERE id = ?", [
          Number(currentTenant.user_id),
        ]);
      }
    }

    if (mode === "END_LEASE_TO_OWNER" || mode === "END_LEASE_TO_VACANT") {
      const occ = mode === "END_LEASE_TO_OWNER" ? "OWNER_OCCUPIED" : "VACANT";
      await db.execute("UPDATE apartments SET occupancy_type = ? WHERE id = ?", [
        occ,
        apartmentId,
      ]);
      await db.execute(
        "UPDATE owners SET lives_in_building = ? WHERE apartment_id = ?",
        [occ === "OWNER_OCCUPIED" ? 1 : 0, apartmentId]
      );

      const updated = (await getApartmentsWithDetails(db, user, apartmentId))[0];
      return NextResponse.json({
        apartment: updated,
        message: "השוכר הועבר לארכיון בהצלחה וסטטוס הדירה עודכן.",
      });
    }

    const fullName = String(body.fullName || "").trim();
    const phone = String(body.phone || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const leaseStart = String(body.leaseStart || "").trim();
    const leaseEnd = String(body.leaseEnd || "").trim();

    if (!fullName || !leaseStart || !leaseEnd) {
      return NextResponse.json(
        { error: "שם מלא, תאריך תחילת חוזה ותאריך סיום חוזה הם שדות חובה" },
        { status: 400 }
      );
    }

    if (leaseEnd <= leaseStart) {
      return NextResponse.json(
        { error: "תאריך סיום החוזה חייב להיות מאוחר מתאריך תחילת החוזה" },
        { status: 400 }
      );
    }

    const loginEmail =
      email || `tenant-${apartmentId}-${Date.now()}@vaad.co.il`;
    let newUserId: number;
    const existingUser = await db.queryOne<{ id: number }>(
      "SELECT id FROM users WHERE lower(email) = ?",
      [loginEmail]
    );

    if (existingUser) {
      newUserId = Number(existingUser.id);
      await db.execute(
        "UPDATE users SET full_name = ?, phone = ?, role = 'TENANT', apartment_id = ?, is_active = 1 WHERE id = ?",
        [fullName, phone, apartmentId, newUserId]
      );
    } else {
      const uRes = await db.execute(
        `INSERT INTO users (email, password_hash, full_name, phone, role, apartment_id, is_active)
         VALUES (?, ?, ?, ?, 'TENANT', ?, 1)`,
        [loginEmail, hashPassword("123456"), fullName, phone, apartmentId]
      );
      newUserId = uRes.lastInsertRowid;
    }

    const newTenantRes = await db.execute(
      `INSERT INTO tenants (user_id, apartment_id, full_name, phone, email, lease_start, lease_end, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
      [newUserId, apartmentId, fullName, phone, loginEmail, leaseStart, leaseEnd]
    );
    const newTenantId = newTenantRes.lastInsertRowid;

    await db.execute(
      "UPDATE apartments SET occupancy_type = 'TENANT' WHERE id = ?",
      [apartmentId]
    );
    await db.execute(
      "UPDATE owners SET lives_in_building = 0 WHERE apartment_id = ?",
      [apartmentId]
    );

    const startMonth = leaseStart.slice(0, 7);
    await db.execute(
      `UPDATE charges
       SET payer_role = 'TENANT', tenant_id = ?, payer_name = ?
       WHERE apartment_id = ?
         AND charge_type = 'REGULAR'
         AND status != 'PAID'
         AND billing_month >= ?`,
      [newTenantId, fullName, apartmentId, startMonth]
    );

    const updated = (await getApartmentsWithDetails(db, user, apartmentId))[0];
    return NextResponse.json({
      apartment: updated,
      message: `השוכר החדש (${fullName}) נרשם בהצלחה! החיובים השוטפים החל מ-${startMonth} שויכו אליו אוטומטית.`,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
