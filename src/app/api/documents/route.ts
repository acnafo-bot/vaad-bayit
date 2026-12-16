import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { saveUploadedFile } from "@/lib/uploads";
import { handleApiError } from "@/lib/api-helpers";

export async function GET() {
  try {
    const user = await requireUser();
    const db = await getDb();

    let sql = "SELECT * FROM documents WHERE 1=1";
    if (user.role === "TENANT") {
      sql += " AND visibility = 'ALL'";
    } else if (user.role === "OWNER") {
      sql += " AND visibility IN ('ALL', 'OWNERS_ONLY')";
    }
    sql += " ORDER BY document_date DESC, id DESC";

    const rows = await db.queryAll<Record<string, unknown>>(sql);

    return NextResponse.json({
      documents: rows.map((d) => ({
        id: Number(d.id),
        title: String(d.title),
        category: String(d.category),
        visibility: String(d.visibility),
        fileUrl: String(d.file_url),
        fileName: String(d.file_name),
        fileSize: Number(d.file_size || 0),
        uploadedByName: String(d.uploaded_by_name),
        documentDate: String(d.document_date),
        notes: String(d.notes || ""),
        createdAt: String(d.created_at),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireUser(["ADMIN"]);
    const form = await req.formData();

    const title = String(form.get("title") || "").trim();
    const category = String(form.get("category") || "מסמכים כלליים");
    const visibility = String(form.get("visibility") || "ALL");
    const documentDate = String(
      form.get("documentDate") || new Date().toISOString().slice(0, 10)
    );
    const notes = String(form.get("notes") || "");
    const file = form.get("file");

    if (!title || !(file instanceof File) || file.size === 0) {
      return NextResponse.json(
        { error: "יש להזין כותרת ולצרף קובץ להעלאה" },
        { status: 400 }
      );
    }

    const saved = await saveUploadedFile(file);
    const db = await getDb();
    const res = await db.execute(
      `INSERT INTO documents (
        title, category, visibility, file_url, file_name, file_size,
        uploaded_by_name, document_date, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        title,
        category,
        visibility,
        saved.fileUrl,
        saved.fileName,
        saved.fileSize,
        admin.fullName,
        documentDate,
        notes,
      ]
    );

    return NextResponse.json({ id: res.lastInsertRowid }, { status: 201 });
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
    await db.execute("DELETE FROM documents WHERE id = ?", [id]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
