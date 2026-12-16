import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";

export async function GET() {
  try {
    const user = await requireUser(["ADMIN", "OWNER"]);
    const db = await getDb();

    const polls = await db.queryAll<Record<string, unknown>>(
      "SELECT * FROM polls ORDER BY is_closed ASC, created_at DESC"
    );

    const result = await Promise.all(
      polls.map(async (p) => {
        const pollId = Number(p.id);
        const [options, myVote] = await Promise.all([
          db.queryAll<{ id: number; label: string; votes_count: number }>(
            `SELECT o.id, o.label,
              (SELECT COUNT(*) FROM poll_votes v WHERE v.option_id = o.id) as votes_count
             FROM poll_options o
             WHERE o.poll_id = ?`,
            [pollId]
          ),
          user.apartmentId
            ? db.queryOne<{ option_id: number }>(
                "SELECT option_id FROM poll_votes WHERE poll_id = ? AND apartment_id = ?",
                [pollId, user.apartmentId]
              )
            : Promise.resolve(undefined),
        ]);

        const totalVotes = options.reduce(
          (s, o) => s + Number(o.votes_count),
          0
        );

        return {
          id: pollId,
          title: String(p.title),
          description: String(p.description || ""),
          closesAt: String(p.closes_at),
          isClosed: Boolean(p.is_closed),
          createdByName: String(p.created_by_name),
          createdAt: String(p.created_at),
          options: options.map((o) => ({
            id: Number(o.id),
            label: String(o.label),
            votesCount: Number(o.votes_count),
          })),
          totalVotes,
          myVoteOptionId: myVote ? Number(myVote.option_id) : null,
        };
      })
    );

    return NextResponse.json({ polls: result });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireUser(["ADMIN"]);
    const body = await req.json();
    const title = String(body.title || "").trim();
    const description = String(body.description || "").trim();
    const closesAt = String(body.closesAt || "");
    const options: string[] = Array.isArray(body.options)
      ? body.options.map((o: unknown) => String(o || "").trim()).filter(Boolean)
      : [];

    if (!title || options.length < 2) {
      return NextResponse.json(
        { error: "יש להזין נושא להצבעה ולפחות 2 אפשרויות" },
        { status: 400 }
      );
    }

    const db = await getDb();
    const pRes = await db.execute(
      `INSERT INTO polls (title, description, closes_at, is_closed, created_by_name)
       VALUES (?, ?, ?, 0, ?)`,
      [
        title,
        description,
        closesAt || new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
        admin.fullName,
      ]
    );
    const pollId = pRes.lastInsertRowid;
    for (const opt of options) {
      await db.execute(
        "INSERT INTO poll_options (poll_id, label) VALUES (?, ?)",
        [pollId, opt]
      );
    }

    return NextResponse.json({ id: pollId }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
