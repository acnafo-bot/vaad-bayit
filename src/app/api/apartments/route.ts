import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { hashPassword, requireUser } from "@/lib/auth";
import { getApartmentsWithDetails } from "@/lib/finance";
import { handleApiError } from "@/lib/api-helpers";

export async function GET() {
  try {
    const user = await requireUser();
    const db = await getDb();
    const apartments =
      user.role === "ADMIN"
        ? await getApartmentsWithDetails(db, user)
        : user.apartmentId
        ? await getApartmentsWithDetails(db, user, user.apartmentId)
        : [];
    return NextResponse.json({ apartments, role: user.role });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireUser(["ADMIN"]);
    const body = await req.json();
    const db = await getDb();

    const number = String(body.number || "").trim();
    if (!number) {
      return NextResponse.json({ error: "יש להזין מספר דירה" }, { status: 400 });
    }

    const aptRes = await db.execute(
      `INSERT INTO apartments (number, floor, sqm, rooms, occupancy_type, custom_monthly_fee, credit_balance, opening_debt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        number,
        Number(body.floor || 1),
        Number(body.sqm || 90),
        Number(body.rooms || 3),
        String(body.occupancyType || "OWNER_OCCUPIED"),
        body.customMonthlyFee ? Number(body.customMonthlyFee) : null,
        Number(body.creditBalance || 0),
        Number(body.openingDebt || 0),
      ]
    );
    const apartmentId = aptRes.lastInsertRowid;

    const ownerName = String(body.ownerName || "בעל נכס חדש").trim();
    const ownerEmail = String(body.ownerEmail || `owner-apt-${number}@vaad.co.il`)
      .trim()
      .toLowerCase();
    const ownerPhone = String(body.ownerPhone || "").trim();
    const ownerAltAddress = String(body.ownerAlternativeAddress || "").trim();
    const livesInBuilding = body.occupancyType === "OWNER_OCCUPIED" ? 1 : 0;

    let ownerUserId: number | null = null;
    const existingOwnerUser = await db.queryOne<{ id: number }>(
      "SELECT id FROM users WHERE lower(email) = ?",
      [ownerEmail]
    );
    if (existingOwnerUser) {
      ownerUserId = Number(existingOwnerUser.id);
    } else {
      const uRes = await db.execute(
        `INSERT INTO users (email, password_hash, full_name, phone, role, apartment_id)
         VALUES (?, ?, ?, ?, 'OWNER', ?)`,
        [ownerEmail, hashPassword("123456"), ownerName, ownerPhone, apartmentId]
      );
      ownerUserId = uRes.lastInsertRowid;
    }

    await db.execute(
      `INSERT INTO owners (user_id, apartment_id, full_name, phone, email, alternative_address, lives_in_building)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        ownerUserId,
        apartmentId,
        ownerName,
        ownerPhone,
        ownerEmail,
        ownerAltAddress,
        livesInBuilding,
      ]
    );

    if (body.occupancyType === "TENANT" && body.tenantName) {
      const tenantName = String(body.tenantName).trim();
      const tenantEmail = String(
        body.tenantEmail || `tenant-apt-${number}@vaad.co.il`
      )
        .trim()
        .toLowerCase();
      const tenantPhone = String(body.tenantPhone || "").trim();
      const leaseStart = String(
        body.leaseStart || new Date().toISOString().slice(0, 10)
      );
      const leaseEnd = String(body.leaseEnd || "");
      if (!leaseEnd) {
        return NextResponse.json(
          { error: "תאריך סיום חוזה הוא שדה חובה לשוכר" },
          { status: 400 }
        );
      }
      let tenantUserId: number | null = null;
      const existingTenantUser = await db.queryOne<{ id: number }>(
        "SELECT id FROM users WHERE lower(email) = ?",
        [tenantEmail]
      );
      if (!existingTenantUser) {
        const tuRes = await db.execute(
          `INSERT INTO users (email, password_hash, full_name, phone, role, apartment_id)
           VALUES (?, ?, ?, ?, 'TENANT', ?)`,
          [
            tenantEmail,
            hashPassword("123456"),
            tenantName,
            tenantPhone,
            apartmentId,
          ]
        );
        tenantUserId = tuRes.lastInsertRowid;
      } else {
        tenantUserId = Number(existingTenantUser.id);
      }

      await db.execute(
        `INSERT INTO tenants (user_id, apartment_id, full_name, phone, email, lease_start, lease_end, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
        [
          tenantUserId,
          apartmentId,
          tenantName,
          tenantPhone,
          tenantEmail,
          leaseStart,
          leaseEnd,
        ]
      );
    }

    await db.execute(
      "UPDATE building SET apartments_count = (SELECT COUNT(*) FROM apartments) WHERE id = 1"
    );

    return NextResponse.json({ id: apartmentId }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
