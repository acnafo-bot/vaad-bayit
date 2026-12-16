import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { setSessionCookie, verifyPassword } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!email || !password) {
      return NextResponse.json(
        { error: "יש להזין אימייל וסיסמה" },
        { status: 400 }
      );
    }

    const db = await getDb();
    const user = await db.queryOne<{
      id: number;
      email: string;
      password_hash: string;
      full_name: string;
      phone: string;
      role: string;
      apartment_id: number | null;
      apartment_number: string | null;
    }>(
      `SELECT u.id, u.email, u.password_hash, u.full_name, u.phone, u.role, u.apartment_id, a.number as apartment_number
       FROM users u
       LEFT JOIN apartments a ON a.id = u.apartment_id
       WHERE lower(u.email) = ? AND u.is_active = 1`,
      [email]
    );

    if (!user || !verifyPassword(password, String(user.password_hash))) {
      return NextResponse.json(
        { error: "אימייל או סיסמה שגויים" },
        { status: 401 }
      );
    }

    await setSessionCookie(Number(user.id));

    return NextResponse.json({
      user: {
        id: Number(user.id),
        email: String(user.email),
        fullName: String(user.full_name),
        phone: String(user.phone || ""),
        role: String(user.role),
        apartmentId: user.apartment_id ? Number(user.apartment_id) : null,
        apartmentNumber: user.apartment_number
          ? String(user.apartment_number)
          : null,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
