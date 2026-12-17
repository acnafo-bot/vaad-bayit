"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Lock,
  Mail,
  ShieldCheck,
  UserPlus,
  Smartphone,
  Sparkles,
  CheckCircle2,
} from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [buildingName, setBuildingName] = useState("ארבע ארצות 37");
  const [buildingAddress, setBuildingAddress] = useState("רחוב ארבע ארצות 37, תל אביב");

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data) => {
        if (data.user) {
          router.replace("/");
        } else if (data.building) {
          setBuildingName(data.building.name);
          setBuildingAddress(
            `רחוב ${data.building.street} ${data.building.streetNumber}, ${data.building.city}`
          );
        }
      })
      .catch(() => {});
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "אימייל או סיסמה שגויים");
        return;
      }
      router.push("/");
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-[#f3eee2]">
      {/* Right Column in RTL (First in DOM): Sculpted 3D Ceramic Login Form */}
      <div className="flex flex-col items-center justify-center p-6 sm:p-10 lg:p-14 order-1">
        <div className="w-full max-w-md space-y-5">
          {/* Mobile-only compact 3D Medallion Header */}
          <div className="lg:hidden text-center space-y-2.5 pb-1">
            <div className="stage-3d inline-block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/building-logo.jpg"
                alt={buildingName}
                className="medallion-3d mx-auto h-24 w-24 object-cover"
              />
            </div>
            <h1 className="text-2xl font-extrabold text-obsidian-900">
              {buildingName}
            </h1>
            <p className="text-xs text-[#546a73]">{buildingAddress}</p>
          </div>

          {/* Sculpted Ceramic Login Card */}
          <div className="card p-7 sm:p-8 space-y-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-extrabold text-obsidian-900">
                  כניסה למערכת הבניין
                </h2>
                <p className="text-xs text-[#546a73] mt-1">
                  הזן את כתובת האימייל והסיסמה האישית שלך
                </p>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/building-logo.jpg"
                alt={buildingName}
                className="hidden lg:block h-14 w-14 rounded-full object-cover ring-2 ring-gold-400 shadow-md shrink-0"
              />
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="label-text">כתובת אימייל</label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-[#82949c] absolute right-3.5 top-3" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="input-field pr-10"
                    placeholder="arba.aratzot37@gmail.com"
                  />
                </div>
              </div>

              <div>
                <label className="label-text">סיסמה אישית</label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-[#82949c] absolute right-3.5 top-3" />
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input-field pr-10"
                    placeholder="הזן סיסמה"
                  />
                </div>
              </div>

              {error && (
                <div className="rounded-2xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-bold text-rose-700">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full py-3.5 text-sm"
              >
                {loading ? "מתחבר..." : "כניסה מאובטחת למערכת"}
              </button>
            </form>

            {/* Resident & Owner Self-Registration CTA */}
            <div className="pt-5 border-t border-cream-200 space-y-3">
              <div className="text-center text-xs font-medium text-[#546a73]">
                שוכר או בעל דירה חדש בבניין?
              </div>
              <Link href="/register" className="btn-secondary w-full py-3 text-xs">
                <UserPlus className="h-4 w-4 text-brand-600" />
                הרשמה ועדכון פרטים לדיירים ובעלי דירות
              </Link>
            </div>
          </div>

          {/* Security Strip */}
          <div className="rounded-2xl bg-brand-50/90 border border-brand-200/80 p-3.5 flex items-start gap-2.5 text-xs text-brand-900 shadow-sm">
            <ShieldCheck className="h-4 w-4 text-brand-600 shrink-0 mt-0.5" />
            <div>
              <strong>גישה מאובטחת והפרדת הרשאות:</strong> ניהול כספים, הוצאות
              והגדרות הבניין שמורים למנהל הוועד בלבד. דיירים ובעלי נכסים נהנים
              משקיפות מלאה, תשלום מהיר ב-Bit ובנק והורדת קבלות PDF.
            </div>
          </div>

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#6d8088]">
            <Smartphone className="h-3.5 w-3.5" />
            טיפ לנייד: ניתן לבחור בדפדפן &quot;הוסף למסך הבית&quot; לשימוש כאפליקציה
          </div>
        </div>
      </div>

      {/* Left Column in RTL (Second in DOM): True 3D Luxury Architectural Showcase Stage */}
      <div
        className="hidden lg:flex relative flex-col items-center justify-between overflow-hidden p-12 text-white order-2"
        style={{
          background:
            "linear-gradient(140deg, #0f2028 0%, #19343e 54%, #2d4925 100%)",
        }}
      >
        {/* Ambient Botanical & Gold Light Orbs */}
        <div
          className="pointer-events-none absolute top-16 right-16 h-96 w-96 rounded-full opacity-20 blur-3xl"
          style={{ background: "#84a94c" }}
        />
        <div
          className="pointer-events-none absolute bottom-16 left-10 h-72 w-72 rounded-full opacity-15 blur-3xl"
          style={{ background: "#c9a96e" }}
        />

        {/* Top Extruded 3D Medallion + Title */}
        <div className="relative z-10 text-center space-y-4 pt-4">
          <div className="stage-3d inline-block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/building-logo.jpg"
              alt={buildingName}
              className="medallion-3d mx-auto h-36 w-36 object-cover"
            />
          </div>
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-white">
              {buildingName} · תל אביב
            </h1>
            <p className="text-sm text-[#c7dcd8] mt-1.5">
              ניהול ועד בית שקוף, מאובטח וחכם לדיירים ולבעלי הנכסים
            </p>
          </div>
        </div>

        {/* Center True 3D Perspective Stage with Tilted Vault & Floating Pills */}
        <div className="stage-3d relative z-10 w-full max-w-md py-6 space-y-6">
          {/* Top Floating 3D Badge */}
          <div className="flex justify-start">
            <div className="float-pill-3d inline-flex items-center gap-2 rounded-2xl bg-brand-50/95 border border-brand-300/60 px-4 py-2 text-xs font-extrabold text-brand-900">
              <Sparkles className="h-3.5 w-3.5 text-brand-600" />
              תשלום מהיר ב-Bit + קבלת PDF אוטומטית
            </div>
          </div>

          {/* 3D Tilted Obsidian Vault Card */}
          <div className="tilted-vault-3d vault-3d p-7 space-y-5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-gold-200">
                פורטל הבית המשותף
              </span>
              <span className="rounded-full bg-brand-600/35 border border-brand-400/50 px-3 py-1 text-[11px] font-bold text-brand-100">
                מעודכן בזמן אמת
              </span>
            </div>

            <div>
              <div className="text-xs text-[#b5ccc8]">שקיפות וגבייה חכמה</div>
              <div className="text-3xl font-extrabold text-white mt-1">
                {buildingName}
              </div>
            </div>

            <div className="h-px bg-gold-400/25" />

            <div className="grid grid-cols-3 gap-3 text-right">
              <div>
                <div className="text-[11px] text-[#9fbab6]">ניהול דירות</div>
                <div className="text-sm font-extrabold text-emerald-300 mt-0.5">
                  שוכר + בעלים
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#9fbab6]">סליקה ודיווח</div>
                <div className="text-sm font-extrabold text-gold-200 mt-0.5">
                  Bit + בנק
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#9fbab6]">שקיפות 24/7</div>
                <div className="text-sm font-extrabold text-white mt-0.5">
                  ענן מאובטח
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Floating 3D Security Pill */}
          <div className="flex justify-end">
            <div className="float-pill-3d inline-flex items-center gap-2 rounded-2xl bg-white border border-gold-400/60 px-4 py-2.5 text-xs font-extrabold text-obsidian-900">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              הפרדת הרשאות מלאה · ניהול כספים לוועד בלבד
            </div>
          </div>
        </div>

        {/* Bottom Architectural Caption */}
        <div className="relative z-10 text-xs text-[#9cb4b0] font-medium">
          {buildingAddress} · גישה מאובטחת בענן 24/7
        </div>
      </div>
    </div>
  );
}
