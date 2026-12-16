import { NextResponse } from "next/server";
import { AuthError } from "./auth";

export function handleApiError(err: unknown) {
  if (err instanceof AuthError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  console.error("[API ERROR]", err);
  const message =
    err instanceof Error ? err.message : "אירעה שגיאה בלתי צפויה בשרת";
  return NextResponse.json({ error: message }, { status: 500 });
}
