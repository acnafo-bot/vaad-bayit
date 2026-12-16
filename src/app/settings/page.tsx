"use client";

import React, { useEffect, useState } from "react";
import {
  Building2,
  CreditCard,
  MessageCircle,
  Save,
  Upload,
  RefreshCcw,
  ShieldAlert,
  History,
  CheckCircle2,
} from "lucide-react";
import { AuthenticatedPage } from "@/components/AuthenticatedPage";
import { SignaturePad } from "@/components/SignaturePad";
import { BuildingProfile, CommitteeRotation } from "@/lib/types";
import { formatDate } from "@/lib/format";

interface EligibleUser {
  id: number;
  fullName: string;
  email: string;
  role: string;
  apartmentNumber: string | null;
}

function SettingsContent({
  currentUserId,
  role,
  refreshAuth,
}: {
  currentUserId: number;
  role: string;
  refreshAuth: () => void;
}) {
  const [form, setForm] = useState<BuildingProfile | null>(null);
  const [rotations, setRotations] = useState<CommitteeRotation[]>([]);
  const [eligibleUsers, setEligibleUsers] = useState<EligibleUser[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [dirty, setDirty] = useState(false);
  const [rotateTargetId, setRotateTargetId] = useState<number>(0);
  const [rotateNotes, setRotateNotes] = useState("");
  const [rotating, setRotating] = useState(false);

  const load = () => {
    fetch("/api/building")
      .then((r) => r.json())
      .then((data) => {
        if (data.building) setForm(data.building);
        if (data.rotations) setRotations(data.rotations);
        if (data.eligibleUsers) {
          setEligibleUsers(data.eligibleUsers);
          const firstOther = data.eligibleUsers.find(
            (u: EligibleUser) => u.id !== currentUserId
          );
          if (firstOther) setRotateTargetId(firstOther.id);
        }
      });
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hasLoadedForm = form !== null;
  useEffect(() => {
    if (hasLoadedForm && typeof window !== "undefined" && window.location.hash === "#building-details") {
      const el = document.getElementById("building-name-input");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.focus();
      }
    }
  }, [hasLoadedForm]);

  const updateField = (patch: Partial<BuildingProfile>) => {
    if (!form) return;
    setForm({ ...form, ...patch });
    setDirty(true);
  };

  if (role !== "ADMIN") {
    return (
      <div className="card p-8 text-center">
        <ShieldAlert className="h-10 w-10 text-amber-500 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-slate-800">גישה למנהל הוועד בלבד</h2>
        <p className="text-sm text-slate-500 mt-1">
          רק נציג ועד הבית המוגדר כמנהל יכול לערוך את הגדרות הבניין או לבצע רוטציית ועד.
        </p>
      </div>
    );
  }

  if (!form) {
    return <div className="card p-8 text-center text-sm text-slate-500">טוען הגדרות בניין...</div>;
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage("");
    setErrorMsg("");
    try {
      const res = await fetch("/api/building", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (res.ok) {
        if (data.building) setForm(data.building);
        setDirty(false);
        setMessage("פרטי הבית המשותף והגדרות הבניין נשמרו בהצלחה!");
        refreshAuth();
        setTimeout(() => setMessage(""), 5000);
      } else {
        setErrorMsg(data.error || "אירעה שגיאה בשמירת ההגדרות");
      }
    } catch {
      setErrorMsg("שגיאת תקשורת מול השרת בעת השמירה");
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setForm({ ...form, logoDataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRotate = async () => {
    if (!rotateTargetId) return;
    if (
      !window.confirm(
        "האם אתה בטוח שברצונך להעביר את הרשאות מנהל הוועד לדייר שנבחר? כל הנתונים וההיסטוריה יישמרו במלואם, ותפקידך יעבור לבעל נכס."
      )
    ) {
      return;
    }
    setRotating(true);
    try {
      const res = await fetch("/api/building/rotate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUserId: rotateTargetId,
          notes: rotateNotes || "העברת תפקיד בסיום קדנציה",
        }),
      });
      const data = await res.json();
      if (res.ok) {
        alert(data.message);
        window.location.href = "/";
      } else {
        alert(data.error || "שגיאה בהעברת התפקיד");
      }
    } finally {
      setRotating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            פרופיל הבית המשותף, תעריפים ורוטציית ועד
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            ניהול כתובת ופרטי הבניין, חשבון הבנק, אשראי, קבוצות וואטסאפ, לוגו וחתימה דיגיטלית
          </p>
        </div>
        <button
          type="submit"
          form="building-settings-form"
          disabled={saving}
          className="btn-primary px-5"
        >
          <Save className="h-4 w-4" />
          {saving ? "שומר שינויים..." : dirty ? "שמור שינויים *" : "שמור הגדרות בניין"}
        </button>
      </div>

      {message && (
        <div className="fixed bottom-6 left-6 z-50 rounded-2xl bg-emerald-600 px-5 py-3.5 text-sm font-bold text-white shadow-xl flex items-center gap-2.5">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          {message}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-medium text-rose-800">
          {errorMsg}
        </div>
      )}

      <form id="building-settings-form" onSubmit={handleSave} className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Building Details */}
          <div id="building-details" className="card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 text-base font-bold text-slate-800 border-b border-slate-100 pb-3">
              <span className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-brand-600" />
                פרטי הבית המשותף והכתובת
              </span>
              <button
                type="submit"
                disabled={saving}
                className="btn-primary py-1.5 px-3 text-xs"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? "שומר..." : "שמור פרטים"}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="label-text">שם הבניין / הבית המשותף</label>
                <input
                  id="building-name-input"
                  className="input-field"
                  value={form.name}
                  onChange={(e) => updateField({ name: e.target.value })}
                />
              </div>
              <div>
                <label className="label-text">רחוב</label>
                <input
                  className="input-field"
                  value={form.street}
                  onChange={(e) => setForm({ ...form, street: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label-text">מספר בית</label>
                  <input
                    className="input-field"
                    value={form.streetNumber}
                    onChange={(e) => setForm({ ...form, streetNumber: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label-text">כניסה</label>
                  <input
                    className="input-field"
                    placeholder="א׳ / ראשית"
                    value={form.entrance}
                    onChange={(e) => setForm({ ...form, entrance: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className="label-text">עיר</label>
                <input
                  className="input-field"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                />
              </div>
              <div>
                <label className="label-text">מיקוד</label>
                <input
                  className="input-field text-left"
                  dir="ltr"
                  placeholder="6209112"
                  value={form.zipCode}
                  onChange={(e) => setForm({ ...form, zipCode: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label-text">גוש</label>
                  <input
                    className="input-field"
                    placeholder="למשל 6214"
                    value={form.gush}
                    onChange={(e) => setForm({ ...form, gush: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label-text">חלקה</label>
                  <input
                    className="input-field"
                    placeholder="למשל 42"
                    value={form.helka}
                    onChange={(e) => setForm({ ...form, helka: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label-text">קומות</label>
                  <input
                    type="number"
                    className="input-field"
                    value={form.floorsCount}
                    onChange={(e) =>
                      setForm({ ...form, floorsCount: Number(e.target.value) })
                    }
                  />
                </div>
                <div>
                  <label className="label-text">דירות</label>
                  <input
                    type="number"
                    className="input-field"
                    value={form.apartmentsCount}
                    onChange={(e) =>
                      setForm({ ...form, apartmentsCount: Number(e.target.value) })
                    }
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="label-text">טלפון חירום / מוקד ועד הבית</label>
                <input
                  className="input-field"
                  placeholder="למשל: 050-5551001 (דוד כהן - יו״ר הוועד)"
                  value={form.emergencyPhone}
                  onChange={(e) =>
                    setForm({ ...form, emergencyPhone: e.target.value })
                  }
                />
              </div>
              <div className="sm:col-span-2">
                <label className="label-text">
                  פרטי הרכוש המשותף והערות (מעליות, חניון, מקלט, קוד כניסה וכו׳)
                </label>
                <textarea
                  rows={2}
                  className="input-field"
                  placeholder="למשל: מעלית אחת, מקלט בקומת קרקע, חניון תת-קרקעי עם 8 חניות, גג משותף"
                  value={form.sharedPropertyNotes}
                  onChange={(e) =>
                    setForm({ ...form, sharedPropertyNotes: e.target.value })
                  }
                />
              </div>
            </div>

            {/* Logo Upload */}
            <div className="pt-2 border-t border-slate-100">
              <label className="label-text">לוגו הבניין (מוטמע אוטומטית על קבלות ומסמכים)</label>
              <div className="flex items-center gap-4">
                {form.logoDataUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={form.logoDataUrl}
                    alt="לוגו"
                    className="h-14 w-14 rounded-xl border border-slate-200 object-cover"
                  />
                )}
                <label className="btn-secondary text-xs cursor-pointer">
                  <Upload className="h-4 w-4" />
                  העלה לוגו חדש
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Bank & Payment Links + Fee Settings */}
          <div className="card p-5 space-y-4">
            <div className="flex items-center gap-2 text-base font-bold text-slate-800 border-b border-slate-100 pb-3">
              <CreditCard className="h-5 w-5 text-brand-600" />
              חשבון בנק, אמצעי סליקה ותעריף חודשי
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="label-text">שם הבנק</label>
                <input
                  className="input-field"
                  value={form.bankName}
                  onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label-text">סניף</label>
                  <input
                    className="input-field"
                    value={form.bankBranch}
                    onChange={(e) => setForm({ ...form, bankBranch: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label-text">מס׳ חשבון</label>
                  <input
                    className="input-field"
                    value={form.bankAccount}
                    onChange={(e) => setForm({ ...form, bankAccount: e.target.value })}
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="label-text">שם המוטב</label>
                <input
                  className="input-field"
                  value={form.bankBeneficiary}
                  onChange={(e) =>
                    setForm({ ...form, bankBeneficiary: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="label-text">קישור לתשלום ב-Bit</label>
                <input
                  className="input-field text-left"
                  dir="ltr"
                  value={form.bitLink}
                  onChange={(e) => setForm({ ...form, bitLink: e.target.value })}
                />
              </div>
              <div>
                <label className="label-text">קישור לתשלום ב-PayBox</label>
                <input
                  className="input-field text-left"
                  dir="ltr"
                  value={form.payboxLink}
                  onChange={(e) => setForm({ ...form, payboxLink: e.target.value })}
                />
              </div>

              <div>
                <label className="label-text">שיטת חישוב דמי ועד</label>
                <select
                  className="input-field"
                  value={form.feeMode}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      feeMode: e.target.value as BuildingProfile["feeMode"],
                    })
                  }
                >
                  <option value="UNIFORM">תעריף אחיד לכל הדירות</option>
                  <option value="BY_SQM">דיפרנציאלי לפי שטח (מ״ר)</option>
                  <option value="BY_ROOMS">דיפרנציאלי לפי מספר חדרים</option>
                  <option value="BY_FLOOR">דיפרנציאלי לפי קומה</option>
                </select>
              </div>
              {form.feeMode === "BY_SQM" ? (
                <div>
                  <label className="label-text">תעריף למ״ר (₪)</label>
                  <input
                    type="number"
                    step="0.1"
                    className="input-field"
                    value={form.ratePerSqm}
                    onChange={(e) =>
                      setForm({ ...form, ratePerSqm: Number(e.target.value) })
                    }
                  />
                </div>
              ) : (
                <div>
                  <label className="label-text">דמי ועד בסיסיים לחודש (₪)</label>
                  <input
                    type="number"
                    className="input-field"
                    value={form.baseMonthlyFee}
                    onChange={(e) =>
                      setForm({ ...form, baseMonthlyFee: Number(e.target.value) })
                    }
                  />
                </div>
              )}

              <div className="sm:col-span-2">
                <label className="label-text">יתרת פתיחה לקופת הבניין (₪)</label>
                <input
                  type="number"
                  className="input-field"
                  value={form.openingBalance}
                  onChange={(e) =>
                    setForm({ ...form, openingBalance: Number(e.target.value) })
                  }
                />
              </div>
            </div>
          </div>
        </div>

        {/* Credit Card & Online Clearing + WhatsApp Groups */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Credit Card & Online Credit Clearing */}
          <div className="card p-5 space-y-4">
            <div className="flex items-center gap-2 text-base font-bold text-slate-800 border-b border-slate-100 pb-3">
              <CreditCard className="h-5 w-5 text-indigo-600" />
              פרטי אשראי וסליקה באשראי
            </div>

            <div className="space-y-3">
              <div>
                <label className="label-text">
                  קישור לתשלום באשראי לדיירים (Grow / משולם / Cardcom / PayPlus)
                </label>
                <input
                  className="input-field text-left"
                  dir="ltr"
                  placeholder="https://pay.grow.link/..."
                  value={form.creditCardPaymentLink}
                  onChange={(e) =>
                    setForm({ ...form, creditCardPaymentLink: e.target.value })
                  }
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  יוצג אוטומטית לדיירים במסך התשלומים לצד Bit, PayBox ופרטי הבנק.
                </p>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <div className="text-xs font-bold text-slate-700 mb-2">
                  כרטיס אשראי של ועד הבית (למעקב ותיעוד הוצאות הבניין)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="label-text">חברת אשראי / סוג כרטיס</label>
                    <input
                      className="input-field"
                      placeholder="למשל: כאל ויזה / ישראכרט / מקס"
                      value={form.creditCardProvider}
                      onChange={(e) =>
                        setForm({ ...form, creditCardProvider: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className="label-text">4 ספרות אחרונות (מאובטח)</label>
                    <input
                      maxLength={4}
                      className="input-field text-left"
                      dir="ltr"
                      placeholder="1234"
                      value={form.creditCardLast4}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          creditCardLast4: e.target.value
                            .replace(/[^\d]/g, "")
                            .slice(0, 4),
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className="label-text">שם המחזיק בכרטיס</label>
                    <input
                      className="input-field"
                      placeholder="למשל: ועד הבית / דוד כהן"
                      value={form.creditCardHolder}
                      onChange={(e) =>
                        setForm({ ...form, creditCardHolder: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className="label-text">תוקף (MM/YY)</label>
                    <input
                      className="input-field text-left"
                      dir="ltr"
                      placeholder="08/29"
                      value={form.creditCardExpiry}
                      onChange={(e) =>
                        setForm({ ...form, creditCardExpiry: e.target.value })
                      }
                    />
                  </div>
                </div>
                <p className="text-[11px] text-slate-400 mt-2">
                  מטעמי אבטחת מידע נשמרות 4 הספרות האחרונות בלבד (ללא מספר כרטיס מלא או CVV).
                </p>
              </div>
            </div>
          </div>

          {/* Existing WhatsApp Groups Settings */}
          <div className="card p-5 space-y-4 border-emerald-200/80">
            <div className="flex items-center gap-2 text-base font-bold text-slate-800 border-b border-slate-100 pb-3">
              <MessageCircle className="h-5 w-5 text-emerald-600" />
              קבוצות וואטסאפ קיימות של הבניין
            </div>

            <div className="space-y-4">
              <div className="rounded-xl bg-emerald-50/60 border border-emerald-100 p-3.5 space-y-2.5">
                <div className="text-xs font-extrabold text-emerald-900">
                  קבוצה 1: דיירים גרים / שוכרים
                </div>
                <div>
                  <label className="label-text">שם הקבוצה (כפי שמופיע בוואטסאפ)</label>
                  <input
                    className="input-field"
                    value={form.whatsappResidentsGroupName}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        whatsappResidentsGroupName: e.target.value,
                      })
                    }
                  />
                </div>
                <div>
                  <label className="label-text">
                    קישור לקבוצת הוואטסאפ (אופציונלי — מ-״הזמנה דרך קישור״)
                  </label>
                  <input
                    className="input-field text-left"
                    dir="ltr"
                    placeholder="https://chat.whatsapp.com/..."
                    value={form.whatsappResidentsGroupLink}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        whatsappResidentsGroupLink: e.target.value,
                      })
                    }
                  />
                </div>
              </div>

              <div className="rounded-xl bg-indigo-50/60 border border-indigo-100 p-3.5 space-y-2.5">
                <div className="text-xs font-extrabold text-indigo-900">
                  קבוצה 2: בעלי דירות (בעלי נכסים)
                </div>
                <div>
                  <label className="label-text">שם הקבוצה (כפי שמופיע בוואטסאפ)</label>
                  <input
                    className="input-field"
                    value={form.whatsappOwnersGroupName}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        whatsappOwnersGroupName: e.target.value,
                      })
                    }
                  />
                </div>
                <div>
                  <label className="label-text">
                    קישור לקבוצת הוואטסאפ (אופציונלי — מ-״הזמנה דרך קישור״)
                  </label>
                  <input
                    className="input-field text-left"
                    dir="ltr"
                    placeholder="https://chat.whatsapp.com/..."
                    value={form.whatsappOwnersGroupLink}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        whatsappOwnersGroupLink: e.target.value,
                      })
                    }
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Digital Signature */}
        <div className="card p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-800">
            חתימה דיגיטלית של הוועד (להטמעה אוטומטית על גבי קבלות PDF)
          </h2>
          <SignaturePad
            currentUrl={form.signatureDataUrl}
            onChange={(url) => setForm({ ...form, signatureDataUrl: url })}
          />
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="btn-primary px-6">
            <Save className="h-4 w-4" />
            {saving ? "שומר שינויים..." : "שמור הגדרות בניין"}
          </button>
        </div>
      </form>

      {/* Committee Rotation Section */}
      <div className="card p-5 space-y-5 border-indigo-200/80">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
            <RefreshCcw className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              רוטציית ועד (העברת תפקיד מנהל הוועד)
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              בסיום הקדנציה ניתן להעביר את הרשאות הניהול לבעל נכס אחר בבניין בלחיצה
              אחת. כל היסטוריית התנועות, הקבלות, הדיירים והמסמכים נשמרת במלואה.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end bg-slate-50 p-4 rounded-xl border border-slate-200/80">
          <div>
            <label className="label-text">בחר מנהל ועד חדש</label>
            <select
              className="input-field"
              value={rotateTargetId}
              onChange={(e) => setRotateTargetId(Number(e.target.value))}
            >
              {eligibleUsers
                .filter((u) => u.id !== currentUserId)
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName} {u.apartmentNumber ? `(דירה ${u.apartmentNumber})` : ""}
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="label-text">הערת חפיפה / פרוטוקול</label>
            <input
              className="input-field"
              placeholder="למשל: החלטת אסיפת דיירים דצמבר 2026"
              value={rotateNotes}
              onChange={(e) => setRotateNotes(e.target.value)}
            />
          </div>
          <button
            type="button"
            disabled={rotating || !rotateTargetId}
            onClick={handleRotate}
            className="btn-primary bg-indigo-600 hover:bg-indigo-700"
          >
            <RefreshCcw className="h-4 w-4" />
            {rotating ? "מעביר תפקיד..." : "העבר הרשאות ניהול"}
          </button>
        </div>

        {rotations.length > 0 && (
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600 mb-2">
              <History className="h-4 w-4 text-slate-400" />
              היסטוריית רוטציות ועד בבניין:
            </div>
            <div className="space-y-2">
              {rotations.map((rot) => (
                <div
                  key={rot.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-bold text-slate-800">{rot.fromUserName}</span>
                    <span className="mx-2 text-slate-400">←</span>
                    <span className="font-bold text-indigo-700">{rot.toUserName}</span>
                    {rot.notes && (
                      <span className="block sm:inline sm:mr-2 text-slate-500 mt-0.5 sm:mt-0">
                        ({rot.notes})
                      </span>
                    )}
                  </div>
                  <span className="text-slate-400">{formatDate(rot.rotatedAt)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <AuthenticatedPage>
      {({ user, refreshAuth }) => (
        <SettingsContent
          currentUserId={user.id}
          role={user.role}
          refreshAuth={refreshAuth}
        />
      )}
    </AuthenticatedPage>
  );
}
