import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { saveUploadedFile } from "@/lib/uploads";
import { handleApiError } from "@/lib/api-helpers";

export async function GET() {
  try {
    await requireUser();
    const db = await getDb();
    const rows = await db.queryAll<Record<string, unknown>>(
      `SELECT t.*, a.number as apartment_number, v.name as vendor_name
       FROM tickets t
       LEFT JOIN apartments a ON a.id = t.apartment_id
       LEFT JOIN vendors v ON v.id = t.vendor_id
       ORDER BY CASE t.status WHEN 'OPEN' THEN 0 WHEN 'IN_PROGRESS' THEN 1 ELSE 2 END, t.created_at DESC`
    );

    return NextResponse.json({
      tickets: rows.map((t) => ({
        id: Number(t.id),
        apartmentId: t.apartment_id ? Number(t.apartment_id) : null,
        apartmentNumber: t.apartment_number ? String(t.apartment_number) : null,
        reportedByUserId: Number(t.reported_by_user_id),
        reportedByName: String(t.reported_by_name),
        title: String(t.title),
        description: String(t.description),
        location: String(t.location),
        urgency: String(t.urgency),
        status: String(t.status),
        photoUrl: t.photo_url ? String(t.photo_url) : null,
        vendorId: t.vendor_id ? Number(t.vendor_id) : null,
        vendorName: t.vendor_name ? String(t.vendor_name) : null,
        repairCost:
          t.repair_cost !== null && t.repair_cost !== undefined
            ? Number(t.repair_cost)
            : null,
        invoiceFileUrl: t.invoice_file_url ? String(t.invoice_file_url) : null,
        linkedTransactionId: t.linked_transaction_id
          ? Number(t.linked_transaction_id)
          : null,
        createdAt: String(t.created_at),
        updatedAt: String(t.updated_at),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const db = await getDb();
    const contentType = req.headers.get("content-type") || "";

    let title = "";
    let description = "";
    let location = "";
    let urgency = "MEDIUM";
    let photoUrl: string | null = null;

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      title = String(form.get("title") || "").trim();
      description = String(form.get("description") || "").trim();
      location = String(form.get("location") || "").trim();
      urgency = String(form.get("urgency") || "MEDIUM");
      const photo = form.get("photo");
      if (photo instanceof File && photo.size > 0) {
        const saved = await saveUploadedFile(photo);
        photoUrl = saved.fileUrl;
      }
    } else {
      const body = await req.json();
      title = String(body.title || "").trim();
      description = String(body.description || "").trim();
      location = String(body.location || "").trim();
      urgency = String(body.urgency || "MEDIUM");
    }

    if (!title || !location) {
      return NextResponse.json(
        { error: "יש להזין כותרת ומיקום לתקלה" },
        { status: 400 }
      );
    }

    const res = await db.execute(
      `INSERT INTO tickets (
        apartment_id, reported_by_user_id, reported_by_name,
        title, description, location, urgency, status, photo_url
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'OPEN', ?)`,
      [
        user.apartmentId,
        user.id,
        user.fullName,
        title,
        description,
        location,
        urgency,
        photoUrl,
      ]
    );

    return NextResponse.json({ id: res.lastInsertRowid }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
