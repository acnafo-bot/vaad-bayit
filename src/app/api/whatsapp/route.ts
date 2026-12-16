import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import {
  getApartmentsWithDetails,
  getBuildingProfile,
} from "@/lib/finance";
import { handleApiError } from "@/lib/api-helpers";

export async function GET() {
  try {
    const user = await requireUser(["ADMIN"]);
    const db = await getDb();
    const [building, apartments, logs] = await Promise.all([
      getBuildingProfile(db),
      getApartmentsWithDetails(db, user),
      db.queryAll<Record<string, unknown>>(
        "SELECT * FROM whatsapp_logs ORDER BY created_at DESC, id DESC LIMIT 50"
      ),
    ]);

    return NextResponse.json({
      building,
      apartments,
      logs: logs.map((l) => ({
        id: Number(l.id),
        targetType: String(l.target_type),
        recipientName: String(l.recipient_name),
        recipientPhone: String(l.recipient_phone || ""),
        apartmentNumber: l.apartment_number ? String(l.apartment_number) : null,
        message: String(l.message),
        sentByName: String(l.sent_by_name),
        createdAt: String(l.created_at),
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
    const db = await getDb();

    if (body.action === "UPDATE_GROUPS") {
      await db.execute(
        `UPDATE building
         SET whatsapp_residents_group_name = ?,
             whatsapp_residents_group_link = ?,
             whatsapp_owners_group_name = ?,
             whatsapp_owners_group_link = ?
         WHERE id = 1`,
        [
          String(body.whatsappResidentsGroupName || "קבוצת דיירים גרים / שוכרים"),
          String(body.whatsappResidentsGroupLink || ""),
          String(body.whatsappOwnersGroupName || "קבוצת בעלי דירות"),
          String(body.whatsappOwnersGroupLink || ""),
        ]
      );
      return NextResponse.json({
        ok: true,
        building: await getBuildingProfile(db),
        message: "קישורי קבוצות הוואטסאפ נשמרו בהצלחה!",
      });
    }

    const targetType = String(body.targetType || "PERSONAL");
    const recipientName = String(body.recipientName || "").trim();
    const recipientPhone = String(body.recipientPhone || "").trim();
    const apartmentNumber = body.apartmentNumber
      ? String(body.apartmentNumber)
      : null;
    const message = String(body.message || "").trim();
    const alsoPostNotice = Boolean(body.alsoPostNotice);
    const noticeTitle = String(body.noticeTitle || "").trim();

    if (!recipientName || !message) {
      return NextResponse.json(
        { error: "יש להזין נמען ותוכן הודעה" },
        { status: 400 }
      );
    }

    const res = await db.execute(
      `INSERT INTO whatsapp_logs (
        target_type, recipient_name, recipient_phone, apartment_number, message, sent_by_name
      ) VALUES (?, ?, ?, ?, ?, ?)`,
      [
        targetType,
        recipientName,
        recipientPhone,
        apartmentNumber,
        message,
        admin.fullName,
      ]
    );

    if (
      alsoPostNotice &&
      (targetType === "GROUP_RESIDENTS" || targetType === "GROUP_OWNERS")
    ) {
      const audience = targetType === "GROUP_OWNERS" ? "OWNERS_ONLY" : "ALL";
      const nRes = await db.execute(
        `INSERT INTO notices (title, content, audience, is_pinned, author_name)
         VALUES (?, ?, ?, 0, ?)`,
        [
          noticeTitle ||
            (targetType === "GROUP_OWNERS"
              ? "הודעה לבעלי הנכסים (פורסם גם בוואטסאפ)"
              : "הודעה לדיירי הבניין (פורסם גם בוואטסאפ)"),
          message,
          audience,
          admin.fullName,
        ]
      );
      await db.execute(
        "INSERT OR IGNORE INTO notice_reads (notice_id, user_id) VALUES (?, ?)",
        [nRes.lastInsertRowid, admin.id]
      );
    }

    return NextResponse.json(
      { id: res.lastInsertRowid, ok: true },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
