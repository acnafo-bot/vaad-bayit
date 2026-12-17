"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  Lock,
  Mail,
  ShieldCheck,
  UserPlus,
  Smartphone,
} from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [buildingName, setBuildingName] = useState("ועדית — ניהול ועד בית");
  const [buildingAddress, setBuildingAddress] = useState("");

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
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#f4f8ec] via-[#f8f5ee] to-[#eff7f5] p-4">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/building-logo.jpg"
            alt={buildingName}
            className="mx-auto mb-3 h-24 w-24 rounded-full object-cover shadow-lg ring-4 ring-white border border-brand-200"
          />
          <h1 className="text-2xl font-extrabold text-[#1f3b47]">
            {buildingName}
          </h1>
          {buildingAddress && (
            <p className="text-sm text-slate-500 mt-1">{buildingAddress}</p>
          )}
          <p className="text-xs text-slate-400 mt-1">
            אפליקציית ניהול ועד הבית לדיירים, שוכרים ובעלי נכסים
          </p>
        </div>

        <div className="card p-6 sm:p-7 space-y-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label-text">כתובת אימייל</label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-400 absolute right-3.5 top-3" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input-field pr-10"
                  placeholder="name@example.com"
                />
              </div>
            </div>

            <div>
              <label className="label-text">סיסמה אישית</label>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-400 absolute right-3.5 top-3" />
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
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full py-3"
            >
              {loading ? "מתחבר..." : "כניסה למערכת"}
            </button>
          </form>

          {/* Resident & Owner Self-Registration CTA */}
          <div className="pt-5 border-t border-slate-100 space-y-3">
            <div className="text-center text-xs text-slate-500">
              שוכר או בעל דירה חדש בבניין?
            </div>
            <Link
              href="/register"
              className="btn-secondary w-full py-2.5 border-brand-200 text-brand-700 bg-brand-50/50 hover:bg-brand-50"
            >
              <UserPlus className="h-4 w-4" />
              הרשמה ועדכון פרטים לדיירים ובעלי דירות
            </Link>
          </div>
        </div>

        <div className="rounded-2xl bg-white/80 border border-slate-200/80 p-3.5 flex items-start gap-2.5 text-xs text-slate-500">
          <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <strong className="text-slate-700">גישה מאובטחת והפרדת הרשאות:</strong>{" "}
            ניהול כספים, הוצאות והגדרות הבניין שמורים למנהל הוועד בלבד. דיירים
            ובעלי נכסים נהנים משקיפות מלאה, תשלום מהיר בביט/בנק והורדת קבלות.
          </div>
        </div>

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
          <Smartphone className="h-3.5 w-3.5" />
          טיפ לנייד: ניתן לבחור בדפדפן &quot;הוסף למסך הבית&quot; לשימוש כאפליקציה
        </div>
      </div>
    </div>
  );
}
