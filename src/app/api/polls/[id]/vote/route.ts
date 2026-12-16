import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(["ADMIN", "OWNER"]);
    const { id } = await context.params;
    const pollId = Number(id);
    const body = await req.json();
    const optionId = Number(body.optionId);

    if (!user.apartmentId) {
      return NextResponse.json(
        { error: "רק בעל דירה משויך יכול להצביע" },
        { status: 400 }
      );
    }
    if (!optionId) {
      return NextResponse.json(
        { error: "יש לבחור אפשרות להצבעה" },
        { status: 400 }
      );
    }

    const db = await getDb();
    const poll = await db.queryOne<{ is_closed: number }>(
      "SELECT is_closed FROM polls WHERE id = ?",
      [pollId]
    );
    if (!poll || Number(poll.is_closed)) {
      return NextResponse.json({ error: "ההצבעה סגורה" }, { status: 400 });
    }

    await db.execute(
      `INSERT INTO poll_votes (poll_id, option_id, user_id, apartment_id)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(poll_id, apartment_id) DO UPDATE SET option_id = excluded.option_id, voted_at = datetime('now')`,
      [pollId, optionId, user.id, user.apartmentId]
    );

    return NextResponse.json({ ok: true, message: "הצבעתך נקלטה בהצלחה!" });
  } catch (err) {
    return handleApiError(err);
  }
}
