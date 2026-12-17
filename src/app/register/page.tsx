"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Home,
  KeyRound,
  User,
  UserPlus,
} from "lucide-react";
import { OwnerObligationBanner } from "@/components/OwnerObligationBanner";

function RegisterFormInner() {
  const searchParams = useSearchParams();
  const codeFromUrl = searchParams.get("code") || "";

  const [buildingName, setBuildingName] = useState("הבית המשותף");
  const [buildingAddress, setBuildingAddress] = useState("");
  const [apartments, setApartments] = useState<
    Array<{ id: number; number: string; floor: number }>
  >([]);

  const [form, setForm] = useState({
    inviteCode: codeFromUrl,
    apartmentId: "",
    role: "TENANT" as "TENANT" | "OWNER",
    fullName: "",
    phone: "",
    email: "",
    password: "",
    confirmPassword: "",
    leaseStart: new Date().toISOString().slice(0, 10),
    leaseEnd: "",
    alternativeAddress: "",
    notes: "",
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    if (codeFromUrl) {
      setForm((prev) => ({ ...prev, inviteCode: codeFromUrl }));
    }
  }, [codeFromUrl]);

  useEffect(() => {
    fetch("/api/auth/register")
      .then((r) => r.json())
      .then((data) => {
        if (data.building) {
          setBuildingName(data.building.name);
          setBuildingAddress(
            `רחוב ${data.building.street} ${data.building.streetNumber}, ${data.building.city}`
          );
        }
        if (data.apartments) {
          setApartments(data.apartments);
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (form.password !== form.confirmPassword) {
      setError("הסיסמאות שהוזנו אינן תואמות");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inviteCode: form.inviteCode,
          apartmentId: Number(form.apartmentId),
          role: form.role,
          fullName: form.fullName,
          phone: form.phone,
          email: form.email,
          password: form.password,
          leaseStart: form.leaseStart,
          leaseEnd: form.leaseEnd,
          alternativeAddress: form.alternativeAddress,
          notes: form.notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "שגיאה בשליחת בקשת ההצטרפות");
        return;
      }
      setSuccessMsg(data.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (successMsg) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-brand-50 via-slate-50 to-emerald-50/40 p-4">
        <div className="w-full max-w-md card p-7 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h1 className="text-xl font-extrabold text-slate-900">
            בקשת ההצטרפות נשלחה לוועד הבית!
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">{successMsg}</p>
          <div className="pt-2">
            <Link href="/login" className="btn-primary w-full">
              חזרה למסך הכניסה
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#f4f8ec] via-[#f8f5ee] to-[#eff7f5] p-4 py-8">
      <div className="w-full max-w-lg space-y-5">
        <div className="text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/building-logo.jpg"
            alt={buildingName}
            className="mx-auto mb-3 h-20 w-20 rounded-full object-cover shadow-md ring-4 ring-white border border-brand-200"
          />
          <h1 className="text-2xl font-extrabold text-[#1f3b47]">
            הצטרפות לאפליקציית {buildingName}
          </h1>
          {buildingAddress && (
            <p className="text-sm text-slate-500 mt-0.5">{buildingAddress}</p>
          )}
        </div>

        <div className="card p-6 space-y-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Building Invite Code */}
            <div className="rounded-xl bg-brand-50/70 border border-brand-200 p-3.5">
              <label className="label-text text-brand-900 flex items-center gap-1.5">
                <KeyRound className="h-3.5 w-3.5 text-brand-600" />
                קוד הצטרפות לבניין (מתקבל מוועד הבית בוואטסאפ) *
              </label>
              <input
                required
                dir="ltr"
                className="input-field text-center font-bold tracking-wider uppercase"
                placeholder="לדוגמה: VAAD-37"
                value={form.inviteCode}
                onChange={(e) =>
                  setForm({ ...form, inviteCode: e.target.value })
                }
              />
            </div>

            {/* Role Selector */}
            <div>
              <label className="label-text">מה הסטטוס שלך בבניין? *</label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, role: "TENANT" })}
                  className={`rounded-xl border p-3.5 text-right transition ${
                    form.role === "TENANT"
                      ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-500/20"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
                    <User className="h-4 w-4 text-emerald-600" />
                    שוכר / דייר גר
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    דמי ועד שוטפים, קבלות, תקלות ולוח מודעות
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, role: "OWNER" })}
                  className={`rounded-xl border p-3.5 text-right transition ${
                    form.role === "OWNER"
                      ? "border-indigo-500 bg-indigo-50 ring-2 ring-indigo-500/20"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
                    <Home className="h-4 w-4 text-indigo-600" />
                    בעל דירה (נכס)
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    דוחות, חיובים הוניים, עדכון שוכרים והצבעות
                  </p>
                </button>
              </div>
            </div>

            {form.role === "OWNER" && <OwnerObligationBanner compact />}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="label-text">מספר דירה *</label>
                <select
                  required
                  className="input-field"
                  value={form.apartmentId}
                  onChange={(e) =>
                    setForm({ ...form, apartmentId: e.target.value })
                  }
                >
                  <option value="">בחר דירה...</option>
                  {apartments.map((a) => (
                    <option key={a.id} value={a.id}>
                      דירה {a.number}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label-text">שם מלא *</label>
                <input
                  required
                  className="input-field"
                  placeholder="שם פרטי ומשפחה"
                  value={form.fullName}
                  onChange={(e) =>
                    setForm({ ...form, fullName: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="label-text">טלפון נייד *</label>
                <input
                  required
                  className="input-field"
                  placeholder="050-0000000"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div>
                <label className="label-text">אימייל (ישמש לכניסה) *</label>
                <input
                  type="email"
                  required
                  className="input-field"
                  placeholder="name@example.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
            </div>

            {form.role === "TENANT" ? (
              <div className="grid grid-cols-2 gap-3 rounded-xl bg-emerald-50/50 border border-emerald-100 p-3.5">
                <div>
                  <label className="label-text">תאריך תחילת חוזה *</label>
                  <input
                    type="date"
                    required
                    className="input-field"
                    value={form.leaseStart}
                    onChange={(e) =>
                      setForm({ ...form, leaseStart: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="label-text">תאריך סיום חוזה *</label>
                  <input
                    type="date"
                    required
                    className="input-field"
                    value={form.leaseEnd}
                    onChange={(e) =>
                      setForm({ ...form, leaseEnd: e.target.value })
                    }
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="label-text">
                  כתובת חלופית למכתבים (במידה ואינך מתגורר בבניין)
                </label>
                <input
                  className="input-field"
                  placeholder="רחוב, מספר, עיר"
                  value={form.alternativeAddress}
                  onChange={(e) =>
                    setForm({ ...form, alternativeAddress: e.target.value })
                  }
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="label-text">בחר סיסמה אישית (6+ תווים) *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  className="input-field"
                  value={form.password}
                  onChange={(e) =>
                    setForm({ ...form, password: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="label-text">אימות סיסמה *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  className="input-field"
                  value={form.confirmPassword}
                  onChange={(e) =>
                    setForm({ ...form, confirmPassword: e.target.value })
                  }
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
              disabled={submitting}
              className="btn-primary w-full py-3"
            >
              <UserPlus className="h-4 w-4" />
              {submitting ? "שולח בקשה..." : "שלח הרשמה לאישור ועד הבית"}
            </button>
          </form>

          <div className="text-center pt-2 border-t border-slate-100">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:underline"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              כבר יש לך חשבון פעיל? חזור למסך הכניסה
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
          טוען טופס הרשמה...
        </div>
      }
    >
      <RegisterFormInner />
    </Suspense>
  );
}
