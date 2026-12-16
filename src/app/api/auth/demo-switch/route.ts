import { NextResponse } from "next/server";

// Production security hardening: Demo role switching is permanently disabled
// so tenants and owners can NEVER switch to Committee Admin or other users.
export async function POST() {
  return NextResponse.json(
    { error: "מעבר מהיר בין משתמשים מושבת לצורכי אבטחת מידע. יש להתחבר עם אימייל וסיסמה אישית." },
    { status: 403 }
  );
}
