import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { readStoredFile } from "@/lib/uploads";
import { handleApiError } from "@/lib/api-helpers";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  try {
    await requireUser();
    const { filename } = await context.params;
    const stored = await readStoredFile(filename);
    if (!stored) {
      return NextResponse.json({ error: "הקובץ לא נמצא" }, { status: 404 });
    }

    return new NextResponse(new Uint8Array(stored.buffer), {
      status: 200,
      headers: {
        "Content-Type": stored.contentType,
        "Content-Disposition": `inline; filename="${encodeURIComponent(stored.downloadName)}"`,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
