import crypto from "crypto";
import { cookies } from "next/headers";
import { getDb } from "./db";
import { verifyCodeIntegrity } from "./integrity";
import { SessionUser, UserRole } from "./types";

const SESSION_COOKIE = "vaad_session";
const SESSION_SECRET =
  process.env.VAAD_SESSION_SECRET || "vaad-bayit-local-secret-key-2026-v1";

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, key] = storedHash.split(":");
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  const keyBuf = Buffer.from(key, "hex");
  const derivedBuf = Buffer.from(derived, "hex");
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function signToken(payload: string): string {
  return crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payload)
    .digest("hex");
}

export function createSessionToken(userId: number): string {
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 7; // 7 days
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp })).toString(
    "base64url"
  );
  const sig = signToken(payload);
  return `${payload}.${sig}`;
}

export function parseSessionToken(token: string | undefined): number | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = signToken(payload);
  if (sig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { uid: number; exp: number };
    if (!parsed.uid || parsed.exp < Date.now()) return null;
    return parsed.uid;
  } catch {
    return null;
  }
}

export async function setSessionCookie(userId: number) {
  const token = createSessionToken(userId);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && Boolean(process.env.VERCEL),
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  const userId = parseSessionToken(token);
  if (!userId) return null;

  const db = await getDb();
  const row = await db.queryOne<{
    id: number;
    email: string;
    full_name: string;
    phone: string;
    role: UserRole;
    apartment_id: number | null;
    apartment_number: string | null;
  }>(
    `SELECT u.id, u.email, u.full_name, u.phone, u.role, u.apartment_id, a.number as apartment_number
     FROM users u
     LEFT JOIN apartments a ON a.id = u.apartment_id
     WHERE u.id = ? AND u.is_active = 1`,
    [userId]
  );

  if (!row) return null;

  return {
    id: Number(row.id),
    email: String(row.email),
    fullName: String(row.full_name),
    phone: String(row.phone || ""),
    role: String(row.role) as UserRole,
    apartmentId: row.apartment_id ? Number(row.apartment_id) : null,
    apartmentNumber: row.apartment_number ? String(row.apartment_number) : null,
  };
}

export async function requireUser(
  allowedRoles?: UserRole[]
): Promise<SessionUser> {
  const integrity = verifyCodeIntegrity();
  if (!integrity.ok) {
    throw new Error("FORBIDDEN");
  }
  const user = await getCurrentUser();
  if (!user) {
    throw new AuthError("נדרשת התחברות למערכת", 401);
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    throw new AuthError("אין לך הרשאה לבצע פעולה זו", 403);
  }
  return user;
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}
