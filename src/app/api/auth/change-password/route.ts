import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { hashPassword, requireUser, verifyPassword } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const currentPassword = String(body.currentPassword || "");
    const newPassword = String(body.newPassword || "");

    if (!currentPassword || newPassword.length < 6) {
      return NextResponse.json(
        { error: "יש להזין סיסמה נוכחית וסיסמה חדשה בת 6 תווים לפחות" },
        { status: 400 }
      );
    }

    const db = await getDb();
    const row = await db.queryOne<{ password_hash: string }>(
      "SELECT password_hash FROM users WHERE id = ?",
      [user.id]
    );

    if (!row || !verifyPassword(currentPassword, String(row.password_hash))) {
      return NextResponse.json(
        { error: "הסיסמה הנוכחית שגויה" },
        { status: 400 }
      );
    }

    await db.execute("UPDATE users SET password_hash = ? WHERE id = ?", [
      hashPassword(newPassword),
      user.id,
    ]);

    return NextResponse.json({
      ok: true,
      message: "הסיסמה שלך עודכנה בהצלחה!",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
