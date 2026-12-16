import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";

export async function POST(req: NextRequest) {
  try {
    const admin = await requireUser(["ADMIN"]);
    const body = await req.json();
    const targetUserId = Number(body.targetUserId);
    const notes = String(
      body.notes || "העברת תפקיד מנהל ועד הבית בסיום קדנציה"
    );

    if (!targetUserId || targetUserId === admin.id) {
      return NextResponse.json(
        { error: "יש לבחור בעל נכס אחר להעברת תפקיד מנהל הוועד" },
        { status: 400 }
      );
    }

    const db = await getDb();
    const target = await db.queryOne<{
      id: number;
      full_name: string;
      role: string;
    }>("SELECT id, full_name, role FROM users WHERE id = ? AND is_active = 1", [
      targetUserId,
    ]);

    if (!target) {
      return NextResponse.json(
        { error: "המשתמש הנבחר לא נמצא" },
        { status: 404 }
      );
    }

    await db.execute("UPDATE users SET role = 'OWNER' WHERE id = ?", [admin.id]);
    await db.execute("UPDATE users SET role = 'ADMIN' WHERE id = ?", [
      Number(target.id),
    ]);
    await db.execute(
      `INSERT INTO committee_rotations (from_user_id, from_user_name, to_user_id, to_user_name, notes)
       VALUES (?, ?, ?, ?, ?)`,
      [admin.id, admin.fullName, Number(target.id), String(target.full_name), notes]
    );

    return NextResponse.json({
      ok: true,
      message: `תפקיד מנהל הוועד הועבר בהצלחה אל ${String(target.full_name)}. כל הנתונים וההיסטוריה נשמרו.`,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
