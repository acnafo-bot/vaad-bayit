import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { hashPassword, requireUser } from "@/lib/auth";
import { getBuildingProfile } from "@/lib/finance";
import { handleApiError } from "@/lib/api-helpers";

export async function GET() {
  try {
    await requireUser(["ADMIN"]);
    const db = await getDb();
    const [building, users, requests] = await Promise.all([
      getBuildingProfile(db),
      db.queryAll<Record<string, unknown>>(
        `SELECT u.id, u.email, u.full_name, u.phone, u.role, u.apartment_id, u.is_active, u.created_at, a.number as apartment_number
         FROM users u
         LEFT JOIN apartments a ON a.id = u.apartment_id
         ORDER BY CASE u.role WHEN 'ADMIN' THEN 0 WHEN 'OWNER' THEN 1 ELSE 2 END, CAST(a.number AS INTEGER), u.full_name`
      ),
      db.queryAll<Record<string, unknown>>(
        `SELECT rr.*, a.number as apartment_number
         FROM registration_requests rr
         JOIN apartments a ON a.id = rr.apartment_id
         ORDER BY CASE rr.status WHEN 'PENDING' THEN 0 ELSE 1 END, rr.created_at DESC`
      ),
    ]);

    return NextResponse.json({
      building: {
        name: building.name,
        street: building.street,
        streetNumber: building.streetNumber,
        city: building.city,
        inviteCode: building.inviteCode,
        whatsappResidentsGroupName: building.whatsappResidentsGroupName,
        whatsappOwnersGroupName: building.whatsappOwnersGroupName,
      },
      users: users.map((u) => ({
        id: Number(u.id),
        email: String(u.email),
        fullName: String(u.full_name),
        phone: String(u.phone || ""),
        role: String(u.role),
        apartmentId: u.apartment_id ? Number(u.apartment_id) : null,
        apartmentNumber: u.apartment_number ? String(u.apartment_number) : null,
        isActive: Boolean(u.is_active),
        createdAt: String(u.created_at),
      })),
      requests: requests.map((r) => ({
        id: Number(r.id),
        apartmentId: Number(r.apartment_id),
        apartmentNumber: String(r.apartment_number),
        role: String(r.role),
        fullName: String(r.full_name),
        phone: String(r.phone),
        email: String(r.email),
        leaseStart: r.lease_start ? String(r.lease_start) : null,
        leaseEnd: r.lease_end ? String(r.lease_end) : null,
        alternativeAddress: String(r.alternative_address || ""),
        notes: String(r.notes || ""),
        status: String(r.status),
        reviewedByName: r.reviewed_by_name ? String(r.reviewed_by_name) : null,
        reviewedAt: r.reviewed_at ? String(r.reviewed_at) : null,
        rejectionReason: r.rejection_reason ? String(r.rejection_reason) : null,
        createdAt: String(r.created_at),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireUser(["ADMIN"]);
    const body = await req.json();
    const action = String(body.action || "");
    const db = await getDb();

    if (action === "UPDATE_INVITE_CODE") {
      const code = String(body.inviteCode || "").trim().toUpperCase();
      if (code.length < 4) {
        return NextResponse.json(
          { error: "קוד ההצטרפות חייב להכיל לפחות 4 תווים" },
          { status: 400 }
        );
      }
      await db.execute("UPDATE building SET invite_code = ? WHERE id = 1", [
        code,
      ]);
      return NextResponse.json({
        ok: true,
        inviteCode: code,
        message: `קוד ההצטרפות לבניין עודכן ל-${code}`,
      });
    }

    if (action === "APPROVE_REQUEST") {
      const requestId = Number(body.requestId);
      const reqRow = await db.queryOne<Record<string, unknown>>(
        "SELECT * FROM registration_requests WHERE id = ?",
        [requestId]
      );
      if (!reqRow || String(reqRow.status) !== "PENDING") {
        return NextResponse.json(
          { error: "הבקשה לא נמצאה או שכבר טופלה" },
          { status: 400 }
        );
      }

      const apartmentId = Number(reqRow.apartment_id);
      const role = String(reqRow.role) === "OWNER" ? "OWNER" : "TENANT";
      const fullName = String(reqRow.full_name);
      const phone = String(reqRow.phone);
      const email = String(reqRow.email).toLowerCase();
      const passwordHash = String(reqRow.password_hash);

      const existingByEmail = await db.queryOne<{ id: number; role: string }>(
        "SELECT id, role FROM users WHERE lower(email) = ?",
        [email]
      );

      let userId: number;
      if (existingByEmail) {
        if (existingByEmail.role === "ADMIN") {
          return NextResponse.json(
            { error: "כתובת אימייל זו שייכת כבר למנהל הוועד" },
            { status: 400 }
          );
        }
        userId = Number(existingByEmail.id);
        await db.execute(
          `UPDATE users
           SET password_hash = ?, full_name = ?, phone = ?, role = ?, apartment_id = ?, is_active = 1
           WHERE id = ?`,
          [passwordHash, fullName, phone, role, apartmentId, userId]
        );
      } else {
        const uRes = await db.execute(
          `INSERT INTO users (email, password_hash, full_name, phone, role, apartment_id, is_active)
           VALUES (?, ?, ?, ?, ?, ?, 1)`,
          [email, passwordHash, fullName, phone, role, apartmentId]
        );
        userId = uRes.lastInsertRowid;
      }

      if (role === "OWNER") {
        const existingOwner = await db.queryOne<{ id: number }>(
          "SELECT id FROM owners WHERE apartment_id = ?",
          [apartmentId]
        );
        if (existingOwner) {
          await db.execute(
            `UPDATE owners
             SET user_id = ?, full_name = ?, phone = ?, email = ?,
                 alternative_address = CASE WHEN ? != '' THEN ? ELSE alternative_address END
             WHERE id = ?`,
            [
              userId,
              fullName,
              phone,
              email,
              String(reqRow.alternative_address || ""),
              String(reqRow.alternative_address || ""),
              Number(existingOwner.id),
            ]
          );
        } else {
          await db.execute(
            `INSERT INTO owners (user_id, apartment_id, full_name, phone, email, alternative_address, lives_in_building)
             VALUES (?, ?, ?, ?, ?, ?, 0)`,
            [
              userId,
              apartmentId,
              fullName,
              phone,
              email,
              String(reqRow.alternative_address || ""),
            ]
          );
        }
      } else {
        const activeTenant = await db.queryOne<Record<string, unknown>>(
          "SELECT * FROM tenants WHERE apartment_id = ? AND is_active = 1 LIMIT 1",
          [apartmentId]
        );

        const leaseStart =
          String(reqRow.lease_start || "") ||
          new Date().toISOString().slice(0, 10);
        const leaseEnd = String(reqRow.lease_end || "") || "2027-12-31";

        if (activeTenant) {
          await db.execute(
            `UPDATE tenants
             SET user_id = ?, full_name = ?, phone = ?, email = ?, lease_start = ?, lease_end = ?
             WHERE id = ?`,
            [
              userId,
              fullName,
              phone,
              email,
              leaseStart,
              leaseEnd,
              Number(activeTenant.id),
            ]
          );
        } else {
          await db.execute(
            `INSERT INTO tenants (user_id, apartment_id, full_name, phone, email, lease_start, lease_end, is_active)
             VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
            [userId, apartmentId, fullName, phone, email, leaseStart, leaseEnd]
          );
          await db.execute(
            "UPDATE apartments SET occupancy_type = 'TENANT' WHERE id = ?",
            [apartmentId]
          );
        }
      }

      await db.execute(
        `UPDATE registration_requests
         SET status = 'APPROVED', reviewed_by_name = ?, reviewed_at = datetime('now')
         WHERE id = ?`,
        [admin.fullName, requestId]
      );

      return NextResponse.json({
        ok: true,
        message: `ההצטרפות של ${fullName} אושרה בהצלחה! החשבון פעיל וכרטיס הדירה עודכן.`,
      });
    }

    if (action === "REJECT_REQUEST") {
      const requestId = Number(body.requestId);
      await db.execute(
        `UPDATE registration_requests
         SET status = 'REJECTED', reviewed_by_name = ?, reviewed_at = datetime('now'), rejection_reason = ?
         WHERE id = ?`,
        [
          admin.fullName,
          String(body.rejectionReason || "לא אושר ע״י הוועד"),
          requestId,
        ]
      );
      return NextResponse.json({ ok: true, message: "בקשת ההצטרפות נדחתה." });
    }

    if (action === "RESET_PASSWORD") {
      const targetUserId = Number(body.userId);
      const newPassword = String(body.newPassword || "");
      if (!targetUserId || newPassword.length < 6) {
        return NextResponse.json(
          { error: "יש להזין סיסמה חדשה בת 6 תווים לפחות" },
          { status: 400 }
        );
      }
      await db.execute("UPDATE users SET password_hash = ? WHERE id = ?", [
        hashPassword(newPassword),
        targetUserId,
      ]);
      return NextResponse.json({ ok: true, message: "הסיסמה אופסה בהצלחה!" });
    }

    if (action === "TOGGLE_ACTIVE") {
      const targetUserId = Number(body.userId);
      if (targetUserId === admin.id) {
        return NextResponse.json(
          { error: "לא ניתן להשבית את חשבון מנהל הוועד הפעיל" },
          { status: 400 }
        );
      }
      await db.execute(
        "UPDATE users SET is_active = CASE WHEN is_active = 1 THEN 0 ELSE 1 END WHERE id = ?",
        [targetUserId]
      );
      return NextResponse.json({ ok: true, message: "סטטוס המשתמש עודכן." });
    }

    return NextResponse.json({ error: "פעולה לא תקינה" }, { status: 400 });
  } catch (err) {
    return handleApiError(err);
  }
}
