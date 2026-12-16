import fs from "fs";
import path from "path";
import crypto from "crypto";
import { getDb } from "./db";

export const UPLOADS_DIR = path.join(process.cwd(), "data", "uploads");

const MIME_MAP: Record<string, string> = {
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".txt": "text/plain; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".xlsx":
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

/**
 * Saves uploaded files directly into the SQLite/Turso `stored_files` table
 * so uploads work 100% seamlessly on Vercel Serverless AND locally!
 */
export async function saveUploadedFile(
  file: File
): Promise<{ fileUrl: string; fileName: string; fileSize: number }> {
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  if (buffer.length > 4 * 1024 * 1024) {
    throw new Error("גודל הקובץ חורג מהמגבלה (מקסימום 4MB)");
  }

  const originalName = file.name || "file";
  const ext =
    path
      .extname(originalName)
      .replace(/[^a-zA-Z0-9.]/g, "")
      .slice(0, 10)
      .toLowerCase() || ".bin";
  const safeStoredName = `${Date.now()}-${crypto
    .randomBytes(6)
    .toString("hex")}${ext}`;
  const mimeType = file.type || MIME_MAP[ext] || "application/octet-stream";

  const db = await getDb();
  await db.execute(
    `INSERT INTO stored_files (filename, original_name, mime_type, file_size, data_base64)
     VALUES (?, ?, ?, ?, ?)`,
    [safeStoredName, originalName, mimeType, buffer.length, buffer.toString("base64")]
  );

  return {
    fileUrl: `/api/files/${safeStoredName}`,
    fileName: originalName,
    fileSize: buffer.length,
  };
}

export async function readStoredFile(filename: string): Promise<{
  buffer: Buffer;
  contentType: string;
  downloadName: string;
} | null> {
  const base = path.basename(filename);
  if (base !== filename || base.includes("..")) return null;

  const db = await getDb();
  const row = await db.queryOne<{
    original_name: string;
    mime_type: string;
    data_base64: string;
  }>(
    "SELECT original_name, mime_type, data_base64 FROM stored_files WHERE filename = ?",
    [base]
  );

  if (row) {
    return {
      buffer: Buffer.from(String(row.data_base64), "base64"),
      contentType: String(row.mime_type || "application/octet-stream"),
      downloadName: String(row.original_name || base),
    };
  }

  // Fallback to local disk for pre-existing local files
  const localPath = path.join(UPLOADS_DIR, base);
  if (fs.existsSync(localPath)) {
    const ext = path.extname(localPath).toLowerCase();
    return {
      buffer: fs.readFileSync(localPath),
      contentType: MIME_MAP[ext] || "application/octet-stream",
      downloadName: base,
    };
  }

  return null;
}
