import { NextRequest, NextResponse } from "next/server";
import { verifyRequestAuthorization } from "@/lib/license-edge";
import { getWatermarkHeaderValue } from "@/lib/watermark";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Never block static assets or the safe lock screen itself
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/unauthorized") ||
    pathname === "/favicon.ico" ||
    pathname === "/manifest.json" ||
    /\.(svg|png|jpg|jpeg|webp|ico|css|js)$/i.test(pathname)
  ) {
    return NextResponse.next();
  }

  const host =
    req.headers.get("x-forwarded-host") ||
    req.headers.get("host") ||
    req.nextUrl.host ||
    "";

  const auth = await verifyRequestAuthorization(host);
  const watermarkHeader = getWatermarkHeaderValue(host);

  if (!auth.allowed) {
    if (pathname.startsWith("/api/")) {
      const blockedRes = NextResponse.json(
        {
          error:
            "הפעלת המערכת נחסמה באופן בטוח — הדומיין או הרישיון אינם מורשים. הנתונים שמורים במלואם.",
          code: auth.reason || "UNAUTHORIZED_INSTANCE",
        },
        { status: 403 }
      );
      blockedRes.headers.set("X-Shchenim-Trace", watermarkHeader);
      return blockedRes;
    }

    const url = req.nextUrl.clone();
    url.pathname = "/unauthorized";
    url.searchParams.set("code", auth.reason || "UNAUTHORIZED_INSTANCE");
    const rewriteRes = NextResponse.rewrite(url, { status: 403 });
    rewriteRes.headers.set("X-Shchenim-Trace", watermarkHeader);
    return rewriteRes;
  }

  const res = NextResponse.next();
  res.headers.set("X-Shchenim-Trace", watermarkHeader);
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
