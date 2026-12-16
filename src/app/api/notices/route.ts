import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";

export async function GET() {
  try {
    const user = await requireUser();
    const db = await getDb();

    const whereClause =
      user.role === "TENANT" ? "WHERE n.audience = 'ALL'" : "";

    const [allUsersRow, ownersRow, rows] = await Promise.all([
      db.queryOne<{ c: number }>("SELECT COUNT(*) as c FROM users WHERE is_active = 1"),
      db.queryOne<{ c: number }>(
        "SELECT COUNT(*) as c FROM users WHERE is_active = 1 AND role IN ('ADMIN', 'OWNER')"
      ),
      db.queryAll<Record<string, unknown>>(
        `SELECT n.*,
          (SELECT COUNT(*) FROM notice_reads nr WHERE nr.notice_id = n.id) as read_count,
          EXISTS(SELECT 1 FROM notice_reads nr WHERE nr.notice_id = n.id AND nr.user_id = ?) as is_read_by_me
         FROM notices n
         ${whereClause}
         ORDER BY n.is_pinned DESC, n.created_at DESC, n.id DESC`,
        [user.id]
      ),
    ]);

    const allUsersCount = Number(allUsersRow?.c || 0);
    const ownersCount = Number(ownersRow?.c || 0);

    return NextResponse.json({
      notices: rows.map((n) => ({
        id: Number(n.id),
        title: String(n.title),
        content: String(n.content),
        audience: String(n.audience),
        isPinned: Boolean(n.is_pinned),
        authorName: String(n.author_name),
        createdAt: String(n.created_at),
        readCount: Number(n.read_count || 0),
        totalAudienceCount:
          String(n.audience) === "OWNERS_ONLY" ? ownersCount : allUsersCount,
        isReadByMe: Boolean(n.is_read_by_me),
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
    const title = String(body.title || "").trim();
    const content = String(body.content || "").trim();
    const audience = body.audience === "OWNERS_ONLY" ? "OWNERS_ONLY" : "ALL";
    const isPinned = body.isPinned ? 1 : 0;

    if (!title || !content) {
      return NextResponse.json(
        { error: "יש להזין כותרת ותוכן להודעה" },
        { status: 400 }
      );
    }

    const db = await getDb();
    const res = await db.execute(
      `INSERT INTO notices (title, content, audience, is_pinned, author_name)
       VALUES (?, ?, ?, ?, ?)`,
      [title, content, audience, isPinned, admin.fullName]
    );

    const noticeId = res.lastInsertRowid;
    await db.execute(
      "INSERT OR IGNORE INTO notice_reads (notice_id, user_id) VALUES (?, ?)",
      [noticeId, admin.id]
    );

    return NextResponse.json({ id: noticeId }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await requireUser(["ADMIN"]);
    const url = new URL(req.url);
    const id = Number(url.searchParams.get("id"));
    if (!id) return NextResponse.json({ error: "מזהה חסר" }, { status: 400 });
    const db = await getDb();
    await db.execute("DELETE FROM notices WHERE id = ?", [id]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
