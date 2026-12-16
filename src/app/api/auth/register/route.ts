import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { getBuildingProfile } from "@/lib/finance";
import { handleApiError } from "@/lib/api-helpers";

export async function GET() {
  try {
    const db = await getDb();
    const building = await getBuildingProfile(db);
    const apartments = await db.queryAll<{
      id: number;
      number: string;
      floor: number;
    }>("SELECT id, number, floor FROM apartments ORDER BY CAST(number AS INTEGER), number");

    return NextResponse.json({
      building: {
        name: building.name,
        street: building.street,
        streetNumber: building.streetNumber,
        city: building.city,
        logoDataUrl: building.logoDataUrl,
      },
      apartments: apartments.map((a) => ({
        id: Number(a.id),
        number: String(a.number),
        floor: Number(a.floor),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const db = await getDb();
    const building = await getBuildingProfile(db);

    const inviteCode = String(body.inviteCode || "").trim().toUpperCase();
    const expectedCode = String(building.inviteCode || "VAAD-37")
      .trim()
      .toUpperCase();
    if (!inviteCode || inviteCode !== expectedCode) {
      return NextResponse.json(
        { error: "קוד ההצטרפות לבניין שגוי. נא לוודא את הקוד מול ועד הבית." },
        { status: 400 }
      );
    }

    const apartmentId = Number(body.apartmentId || 0);
    const role = body.role === "OWNER" ? "OWNER" : "TENANT";
    const fullName = String(body.fullName || "").trim();
    const phone = String(body.phone || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const leaseStart = String(body.leaseStart || "").trim();
    const leaseEnd = String(body.leaseEnd || "").trim();
    const alternativeAddress = String(body.alternativeAddress || "").trim();
    const notes = String(body.notes || "").trim();

    if (!apartmentId || !fullName || !phone || !email) {
      return NextResponse.json(
        { error: "יש למלא את כל שדות החובה (דירה, שם מלא, טלפון ואימייל)" },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "הסיסמה חייבת להכיל לפחות 6 תווים" },
        { status: 400 }
      );
    }

    if (role === "TENANT" && (!leaseStart || !leaseEnd)) {
      return NextResponse.json(
        { error: "עבור שוכר חובה להזין תאריך תחילת חוזה ותאריך סיום חוזה" },
        { status: 400 }
      );
    }

    const aptExists = await db.queryOne(
      "SELECT id FROM apartments WHERE id = ?",
      [apartmentId]
    );
    if (!aptExists) {
      return NextResponse.json(
        { error: "הדירה שנבחרה לא נמצאה" },
        { status: 400 }
      );
    }

    const existingPending = await db.queryOne(
      "SELECT id FROM registration_requests WHERE lower(email) = ? AND status = 'PENDING'",
      [email]
    );
    if (existingPending) {
      return NextResponse.json(
        { error: "כבר קיימת בקשת הצטרפות ממתינה לאישור עבור כתובת אימייל זו." },
        { status: 400 }
      );
    }

    const passwordHash = hashPassword(password);
    await db.execute(
      `INSERT INTO registration_requests (
        apartment_id, role, full_name, phone, email, password_hash,
        lease_start, lease_end, alternative_address, notes, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
      [
        apartmentId,
        role,
        fullName,
        phone,
        email,
        passwordHash,
        role === "TENANT" ? leaseStart : null,
        role === "TENANT" ? leaseEnd : null,
        role === "OWNER" ? alternativeAddress : "",
        notes,
      ]
    );

    return NextResponse.json(
      {
        ok: true,
        message:
          "בקשת ההצטרפות והפרטים שלך נקלטו בהצלחה! לאחר אישור מנהל ועד הבית תוכל/י להתחבר עם האימייל והסיסמה שבחרת.",
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
