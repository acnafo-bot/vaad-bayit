"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  CalendarClock,
  CheckCircle2,
  FileText,
  History,
  Home,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  RefreshCw,
  ShieldAlert,
  User,
  UserPlus,
  X,
} from "lucide-react";
import { AuthenticatedPage } from "@/components/AuthenticatedPage";
import { OwnerObligationBanner } from "@/components/OwnerObligationBanner";
import { ReceiptModal } from "@/components/ReceiptModal";
import {
  ApartmentSummary,
  ChargeRecord,
  ReceiptRecord,
  SessionUser,
} from "@/lib/types";
import {
  buildWhatsAppLink,
  formatCurrency,
  formatDate,
  OCCUPANCY_LABELS,
  PAYMENT_METHOD_LABELS,
} from "@/lib/format";

function ApartmentDetailContent({ user }: { user: SessionUser }) {
  const params = useParams<{ id: string }>();
  const aptId = params?.id;

  const [apartment, setApartment] = useState<ApartmentSummary | null>(null);
  const [charges, setCharges] = useState<ChargeRecord[]>([]);
  const [receipts, setReceipts] = useState<ReceiptRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedReceiptId, setSelectedReceiptId] = useState<number | null>(null);

  // Tenant replacement workflow modal state
  const [showReplaceModal, setShowReplaceModal] = useState(false);
  const [replaceMode, setReplaceMode] = useState<
    "REPLACE_TENANT" | "END_LEASE_TO_OWNER" | "END_LEASE_TO_VACANT"
  >("REPLACE_TENANT");
  const [tenantForm, setTenantForm] = useState({
    fullName: "",
    phone: "",
    email: "",
    leaseStart: new Date().toISOString().slice(0, 10),
    leaseEnd: "",
    archiveReason: "סיום חוזה והחלפת שוכר",
  });
  const [savingSwap, setSavingSwap] = useState(false);
  const [bannerMsg, setBannerMsg] = useState("");

  // Owner contact edit modal state
  const [showEditOwner, setShowEditOwner] = useState(false);
  const [ownerEdit, setOwnerEdit] = useState({
    fullName: "",
    phone: "",
    email: "",
    alternativeAddress: "",
    customMonthlyFee: "",
  });

  const load = () => {
    if (!aptId) return;
    setLoading(true);
    setError("");
    fetch(`/api/apartments/${aptId}`)
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) {
          setError(data.error || "שגיאה בטעינת כרטיס הדירה");
          return;
        }
        setApartment(data.apartment);
        setCharges(data.charges || []);
        setReceipts(data.receipts || []);
        setOwnerEdit({
          fullName: data.apartment.owner.fullName,
          phone: data.apartment.owner.phone,
          email: data.apartment.owner.email,
          alternativeAddress: data.apartment.owner.alternativeAddress,
          customMonthlyFee:
            data.apartment.customMonthlyFee !== null
              ? String(data.apartment.customMonthlyFee)
              : "",
        });
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aptId]);

  const handleReplaceTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSwap(true);
    setBannerMsg("");
    try {
      const res = await fetch(`/api/apartments/${aptId}/replace-tenant`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: replaceMode,
          ...tenantForm,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "שגיאה בעדכון השוכר");
        return;
      }
      setShowReplaceModal(false);
      setBannerMsg(data.message || "פרטי השוכר עודכנו בהצלחה");
      setTenantForm({
        fullName: "",
        phone: "",
        email: "",
        leaseStart: new Date().toISOString().slice(0, 10),
        leaseEnd: "",
        archiveReason: "סיום חוזה והחלפת שוכר",
      });
      load();
    } finally {
      setSavingSwap(false);
    }
  };

  const handleSaveOwner = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`/api/apartments/${aptId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        owner: {
          fullName: ownerEdit.fullName,
          phone: ownerEdit.phone,
          email: ownerEdit.email,
          alternativeAddress: ownerEdit.alternativeAddress,
        },
        ...(user.role === "ADMIN"
          ? { customMonthlyFee: ownerEdit.customMonthlyFee || null }
          : {}),
      }),
    });
    if (res.ok) {
      setShowEditOwner(false);
      setBannerMsg("פרטי בעל הנכס עודכנו בהצלחה.");
      load();
    }
  };

  if (loading) {
    return (
      <div className="card p-10 text-center text-sm text-slate-500">
        טוען כרטיס דירה...
      </div>
    );
  }

  if (error || !apartment) {
    return (
      <div className="card p-10 text-center space-y-3">
        <ShieldAlert className="h-10 w-10 text-rose-500 mx-auto" />
        <h2 className="text-lg font-bold text-slate-800">{error || "הדירה לא נמצאה"}</h2>
        <Link href="/apartments" className="btn-secondary">
          חזרה לרשימת הדירות
        </Link>
      </div>
    );
  }

  const canManageTenant =
    user.role === "ADMIN" ||
    (user.role === "OWNER" && user.apartmentId === apartment.id);

  const regularCharges = charges.filter((c) => c.chargeType === "REGULAR");
  const capitalCharges = charges.filter((c) => c.chargeType === "CAPITAL");

  const leaseDays = apartment.leaseDaysRemaining;
  const leaseAlert =
    leaseDays !== null && leaseDays !== undefined && leaseDays <= 30;

  return (
    <div className="space-y-6">
      {/* Top breadcrumb & title */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/apartments"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
          >
            <ArrowRight className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              כרטיס דירה {apartment.number}
            </h1>
            <p className="text-sm text-slate-500">
              קומה {apartment.floor} • {apartment.sqm} מ״ר • {apartment.rooms} חדרים •{" "}
              {OCCUPANCY_LABELS[apartment.occupancyType]} • דמי ועד:{" "}
              <strong>{formatCurrency(apartment.computedMonthlyFee)}</strong>/חודש
            </p>
          </div>
        </div>

        {canManageTenant && (
          <button
            type="button"
            onClick={() => setShowReplaceModal(true)}
            className="btn-primary"
          >
            <RefreshCw className="h-4 w-4" />
            עדכון / החלפת שוכר
          </button>
        )}
      </div>

      {/* Permanent Reporting Obligation Banner for Owners (and visible to Admin as reminder) */}
      {user.role === "OWNER" && (
        <OwnerObligationBanner
          onUpdateTenantClick={() => setShowReplaceModal(true)}
        />
      )}

      {bannerMsg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-medium text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          {bannerMsg}
        </div>
      )}

      {/* CORE UX FOCUS: SIDE-BY-SIDE DUAL VIEW (TENANT CARD + PROPERTY OWNER CARD) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Card 1: Tenant / Current Resident Card (Botanical Olive 3D Accent) */}
        <div className="card overflow-hidden border-brand-300/80 flex flex-col">
          <div className="bg-gradient-to-l from-brand-50 to-cream-50 border-b border-brand-200/70 px-5 py-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-md">
                <User className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-obsidian-900">
                  כרטיס שוכר (חיובים שוטפים)
                </h2>
                <p className="text-[11px] text-emerald-700">
                  משויך אוטומטית לדמי ועד חודשיים שוטפים
                </p>
              </div>
            </div>
            {canManageTenant && (
              <button
                type="button"
                onClick={() => setShowReplaceModal(true)}
                className="rounded-lg bg-white border border-emerald-200 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100/60 transition"
              >
                {apartment.activeTenant ? "החלף שוכר" : "הוסף שוכר"}
              </button>
            )}
          </div>

          <div className="p-5 flex-1 space-y-4">
            {apartment.activeTenant ? (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-lg font-extrabold text-slate-900">
                      {apartment.activeTenant.fullName}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-slate-600">
                      {apartment.activeTenant.phone && (
                        <a
                          href={`tel:${apartment.activeTenant.phone}`}
                          className="inline-flex items-center gap-1 hover:text-brand-600"
                        >
                          <Phone className="h-3.5 w-3.5 text-slate-400" />
                          {apartment.activeTenant.phone}
                        </a>
                      )}
                      {apartment.activeTenant.email && (
                        <span className="inline-flex items-center gap-1">
                          <Mail className="h-3.5 w-3.5 text-slate-400" />
                          {apartment.activeTenant.email}
                        </span>
                      )}
                    </div>
                  </div>
                  {apartment.activeTenant.phone && user.role === "ADMIN" && (
                    <a
                      href={buildWhatsAppLink(
                        apartment.activeTenant.phone,
                        `שלום ${apartment.activeTenant.fullName}, פנייה מוועד הבית בנוגע לדירה ${apartment.number}.`
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      וואטסאפ
                    </a>
                  )}
                </div>

                {/* Mandatory Lease Dates Box */}
                <div
                  className={`rounded-xl p-3.5 border ${
                    leaseAlert
                      ? "bg-amber-50 border-amber-200"
                      : "bg-slate-50 border-slate-200/80"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <Calendar className="h-4 w-4 text-emerald-600" />
                      תקופת חוזה שכירות
                    </span>
                    {leaseAlert && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-600 text-white px-2.5 py-0.5 text-[11px] font-bold">
                        <CalendarClock className="h-3 w-3" />
                        {leaseDays! >= 0
                          ? `מסתיים בעוד ${leaseDays} ימים!`
                          : `החוזה הסתיים לפני ${Math.abs(leaseDays!)} ימים`}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-slate-400 block">תאריך תחילת חוזה</span>
                      <span className="font-bold text-slate-800">
                        {formatDate(apartment.activeTenant.leaseStart)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">תאריך סיום חוזה</span>
                      <span className="font-bold text-slate-800">
                        {formatDate(apartment.activeTenant.leaseEnd)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Tenant Regular Fee Status */}
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                    <div className="text-[11px] text-slate-500">חוב דמי ועד שוטפים</div>
                    <div
                      className={`text-lg font-extrabold mt-0.5 ${
                        (apartment.regularDebt || 0) > 0
                          ? "text-rose-600"
                          : "text-emerald-600"
                      }`}
                    >
                      {formatCurrency(apartment.regularDebt || 0)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                    <div className="text-[11px] text-slate-500">יתרת זכות / תשלום מראש</div>
                    <div className="text-lg font-extrabold text-sky-700 mt-0.5">
                      {formatCurrency(apartment.creditBalance)}
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="py-6 text-center space-y-3">
                <UserPlus className="h-9 w-9 text-slate-300 mx-auto" />
                <div>
                  <div className="font-bold text-slate-700 text-sm">
                    אין שוכר רשום בדירה כרגע
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {apartment.occupancyType === "OWNER_OCCUPIED"
                      ? "הדירה בשימוש עצמי של בעל הנכס — דמי הוועד השוטפים משויכים לבעל הנכס."
                      : "הדירה מוגדרת ריקה — דמי הוועד השוטפים משויכים אוטומטית לבעל הנכס."}
                  </p>
                </div>
                {canManageTenant && (
                  <button
                    type="button"
                    onClick={() => setShowReplaceModal(true)}
                    className="btn-secondary text-xs"
                  >
                    הזנת שוכר חדש ותאריכי חוזה
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Card 2: Full Property Owner Card (Obsidian + Champagne Gold 3D Accent) */}
        <div className="card overflow-hidden border-gold-400/80 flex flex-col">
          <div className="bg-gradient-to-l from-gold-100/90 to-cream-50 border-b border-gold-300/70 px-5 py-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-obsidian-900 text-gold-200 shadow-md">
                <Home className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-obsidian-900">
                  כרטיס בעל הנכס המלא
                </h2>
                <p className="text-[11px] text-[#546a73] font-medium">
                  משויך אוטומטית לחיובים הוניים / פרויקטים מיוחדים
                </p>
              </div>
            </div>
            {canManageTenant && (
              <button
                type="button"
                onClick={() => setShowEditOwner(true)}
                className="btn-secondary py-1.5 px-3 text-xs"
              >
                ערוך פרטים
              </button>
            )}
          </div>

          <div className="p-5 flex-1 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-lg font-extrabold text-slate-900">
                  {apartment.owner.fullName}
                </div>
                <span className="inline-block mt-1 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-100 px-2 py-0.5 text-[11px] font-semibold">
                  {apartment.owner.livesInBuilding
                    ? "מתגורר בבניין"
                    : "אינו מתגורר בבניין (משקיע / משכיר)"}
                </span>
              </div>
              {apartment.owner.phone && user.role === "ADMIN" && (
                <a
                  href={buildWhatsAppLink(
                    apartment.owner.phone,
                    `שלום ${apartment.owner.fullName}, פנייה מוועד הבית בנוגע לדירה ${apartment.number}.`
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  וואטסאפ
                </a>
              )}
            </div>

            <div className="space-y-2.5 text-xs text-slate-700 bg-slate-50 rounded-xl p-3.5 border border-slate-200/70">
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-indigo-500 shrink-0" />
                <span className="text-slate-500 w-24 shrink-0">טלפון:</span>
                <span className="font-semibold">
                  {apartment.owner.phone || "לא הוזן"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-indigo-500 shrink-0" />
                <span className="text-slate-500 w-24 shrink-0">אימייל:</span>
                <span className="font-semibold">
                  {apartment.owner.email || "לא הוזן"}
                </span>
              </div>
              <div className="flex items-start gap-2">
                <MapPin className="h-4 w-4 text-indigo-500 shrink-0 mt-0.5" />
                <span className="text-slate-500 w-24 shrink-0">כתובת למכתבים:</span>
                <span className="font-semibold">
                  {apartment.owner.alternativeAddress || "כתובת הבניין"}
                </span>
              </div>
            </div>

            {/* Owner Capital Financials — STRICTLY HIDDEN FROM TENANT */}
            {user.role !== "TENANT" ? (
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-indigo-50/40 p-3 border border-indigo-100">
                  <div className="text-[11px] text-indigo-700">
                    חוב הוני (פרויקטים מיוחדים)
                  </div>
                  <div
                    className={`text-lg font-extrabold mt-0.5 ${
                      (apartment.capitalDebt || 0) > 0
                        ? "text-indigo-700"
                        : "text-emerald-600"
                    }`}
                  >
                    {formatCurrency(apartment.capitalDebt || 0)}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                  <div className="text-[11px] text-slate-500">
                    סה״כ פתוח בדירה (שוטף + הוני)
                  </div>
                  <div className="text-lg font-extrabold text-slate-900 mt-0.5">
                    {formatCurrency(apartment.totalDebt || 0)}
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3 text-xs text-slate-500">
                פרטי יצירת הקשר של בעל הנכס זמינים עבורך לנוחות התקשורת. נתונים
                פיננסיים הוניים של בעל הנכס מוסתרים בהתאם למדיניות הפרטיות.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Automatic Split Charges Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Regular Charges */}
        <div className="card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900 text-sm">
              פירוט דמי ועד שוטפים (
              {apartment.activeTenant ? "משויך לשוכר" : "משויך לבעל הנכס"})
            </h3>
            <Link
              href="/finances"
              className="text-xs font-semibold text-brand-600 hover:underline"
            >
              למסך תשלום / גבייה
            </Link>
          </div>
          {regularCharges.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">
              אין חיובים שוטפים להצגה
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {regularCharges.map((c) => (
                <div
                  key={c.id}
                  className="py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-semibold text-slate-800">{c.title}</div>
                    <div className="text-slate-400">
                      משלם: {c.payerName} • מועד: {formatDate(c.dueDate)}
                    </div>
                  </div>
                  <div className="text-left">
                    <div className="font-bold text-slate-900">
                      {formatCurrency(c.amount)}
                    </div>
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        c.status === "PAID"
                          ? "bg-emerald-100 text-emerald-700"
                          : c.status === "PARTIAL"
                          ? "bg-amber-100 text-amber-700"
                          : "bg-rose-100 text-rose-700"
                      }`}
                    >
                      {c.status === "PAID"
                        ? "שולם"
                        : c.status === "PARTIAL"
                        ? `חלקי (${formatCurrency(c.paidAmount)})`
                        : "פתוח"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Capital Charges — ONLY for Admin & Property Owner */}
        {user.role !== "TENANT" && (
          <div className="card p-5 space-y-3 border-indigo-100">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-indigo-950 text-sm">
                חיובים הוניים / פרויקטים מיוחדים (בעל הנכס בלבד)
              </h3>
              <span className="rounded-md bg-indigo-50 text-indigo-700 px-2 py-0.5 text-[10px] font-bold">
                מוסתר משוכרים
              </span>
            </div>
            {capitalCharges.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                אין חיובים הוניים בדירה זו
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {capitalCharges.map((c) => (
                  <div
                    key={c.id}
                    className="py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-800">{c.title}</div>
                      <div className="text-slate-400">
                        בעל נכס: {c.payerName} • לתשלום עד: {formatDate(c.dueDate)}
                      </div>
                    </div>
                    <div className="text-left">
                      <div className="font-bold text-slate-900">
                        {formatCurrency(c.amount)}
                      </div>
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          c.status === "PAID"
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-indigo-100 text-indigo-700"
                        }`}
                      >
                        {c.status === "PAID" ? "שולם" : "לתשלום בעל נכס"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Receipts Issued for this Apartment */}
      <div className="card p-5 space-y-3">
        <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
          <FileText className="h-4 w-4 text-brand-600" />
          קבלות שהופקו לדירה זו (על שם המשלם בפועל)
        </div>
        {receipts.length === 0 ? (
          <p className="text-xs text-slate-400 py-3">טרם הופקו קבלות להצגה.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 px-2">מס׳ קבלה</th>
                  <th className="py-2 px-2">משלם בפועל</th>
                  <th className="py-2 px-2">פירוט</th>
                  <th className="py-2 px-2">אמצעי</th>
                  <th className="py-2 px-2">תאריך</th>
                  <th className="py-2 px-2">סכום</th>
                  <th className="py-2 px-2">פעולה</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {receipts.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-2 font-bold text-brand-700">
                      #{r.receiptNumber}
                    </td>
                    <td className="py-2.5 px-2">
                      <span className="font-semibold text-slate-800">{r.payerName}</span>{" "}
                      <span className="text-[10px] rounded bg-slate-100 px-1.5 py-0.5 text-slate-500">
                        {r.payerRole === "TENANT" ? "שוכר" : "בעל נכס"}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-slate-600">{r.description}</td>
                    <td className="py-2.5 px-2 text-slate-500">
                      {PAYMENT_METHOD_LABELS[r.paymentMethod]}
                    </td>
                    <td className="py-2.5 px-2 text-slate-500">
                      {formatDate(r.paymentDate)}
                    </td>
                    <td className="py-2.5 px-2 font-bold text-emerald-700">
                      {formatCurrency(r.amount)}
                    </td>
                    <td className="py-2.5 px-2">
                      <button
                        type="button"
                        onClick={() => setSelectedReceiptId(r.id)}
                        className="text-brand-600 font-semibold hover:underline"
                      >
                        צפה / PDF
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Former Tenants Archive (Admin & Owner ONLY) */}
      {user.role !== "TENANT" && (
        <div className="card p-5 space-y-3 border-amber-200/80">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
              <History className="h-4 w-4 text-amber-600" />
              ארכיון דיירים (שוכרים קודמים והפרדת חובות עבר)
            </div>
            <span className="text-[11px] text-slate-500">
              חוב של דייר עוזב נשמר בנפרד ואינו מתערבב עם הדייר הנכנס
            </span>
          </div>

          {apartment.archivedTenants.length === 0 ? (
            <p className="text-xs text-slate-400 py-3">
              אין שוכרים קודמים בארכיון עבור דירה זו.
            </p>
          ) : (
            <div className="space-y-2.5">
              {apartment.archivedTenants.map((old) => (
                <div
                  key={old.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-slate-800 text-sm">
                      {old.fullName}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      תקופת שכירות: {formatDate(old.leaseStart)} –{" "}
                      {formatDate(old.leaseEnd)} • הועבר לארכיון:{" "}
                      {formatDate(old.archivedAt)}
                    </div>
                    <div className="text-xs text-slate-500">
                      טלפון: {old.phone || "—"} {old.archiveReason ? `• ${old.archiveReason}` : ""}
                    </div>
                  </div>
                  <div className="text-left">
                    {old.openDebt > 0 ? (
                      <div className="rounded-xl bg-amber-100 border border-amber-200 px-3 py-1.5 text-center">
                        <div className="text-[10px] font-semibold text-amber-800">
                          חוב עבר פתוח (שמור בנפרד)
                        </div>
                        <div className="text-sm font-extrabold text-amber-900">
                          {formatCurrency(old.openDebt)}
                        </div>
                      </div>
                    ) : (
                      <span className="rounded-full bg-emerald-100 text-emerald-700 px-3 py-1 text-xs font-semibold">
                        ללא חובות פתוחים
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modal: Tenant Update / Replacement Workflow */}
      {showReplaceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl overflow-hidden my-auto">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 bg-slate-50">
              <div className="flex items-center gap-2 font-bold text-slate-900">
                <RefreshCw className="h-5 w-5 text-brand-600" />
                עדכון / החלפת שוכר — דירה {apartment.number}
              </div>
              <button
                type="button"
                onClick={() => setShowReplaceModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleReplaceTenant} className="p-5 space-y-4">
              {apartment.activeTenant && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                  השוכר הנוכחי (<strong>{apartment.activeTenant.fullName}</strong>) יועבר
                  אוטומטית ל<strong>ארכיון הדיירים הקודמים</strong>. אם קיימת יתרת חוב
                  מתקופתו, היא תישמר בנפרד ולא תעבור לשוכר החדש.
                </div>
              )}

              <div>
                <label className="label-text">סוג הפעולה</label>
                <select
                  className="input-field"
                  value={replaceMode}
                  onChange={(e) =>
                    setReplaceMode(e.target.value as typeof replaceMode)
                  }
                >
                  <option value="REPLACE_TENANT">
                    הזנת שוכר חדש / החלפת שוכר קיים
                  </option>
                  <option value="END_LEASE_TO_OWNER">
                    סיום שכירות — מעבר למגורי בעל הנכס
                  </option>
                  <option value="END_LEASE_TO_VACANT">
                    סיום שכירות — הדירה הופכת לריקה
                  </option>
                </select>
              </div>

              {apartment.activeTenant && (
                <div>
                  <label className="label-text">סיבת סיום חוזה השוכר היוצא</label>
                  <input
                    className="input-field"
                    value={tenantForm.archiveReason}
                    onChange={(e) =>
                      setTenantForm({ ...tenantForm, archiveReason: e.target.value })
                    }
                  />
                </div>
              )}

              {replaceMode === "REPLACE_TENANT" && (
                <div className="space-y-3 pt-1">
                  <div>
                    <label className="label-text">שם מלא של השוכר החדש *</label>
                    <input
                      required
                      className="input-field"
                      placeholder="לדוגמה: יעל לוי"
                      value={tenantForm.fullName}
                      onChange={(e) =>
                        setTenantForm({ ...tenantForm, fullName: e.target.value })
                      }
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="label-text">טלפון נייד *</label>
                      <input
                        required
                        className="input-field"
                        placeholder="050-0000000"
                        value={tenantForm.phone}
                        onChange={(e) =>
                          setTenantForm({ ...tenantForm, phone: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <label className="label-text">אימייל (לכניסה למערכת)</label>
                      <input
                        type="email"
                        className="input-field"
                        placeholder="tenant@example.com"
                        value={tenantForm.email}
                        onChange={(e) =>
                          setTenantForm({ ...tenantForm, email: e.target.value })
                        }
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="label-text">תאריך תחילת חוזה *</label>
                      <input
                        type="date"
                        required
                        className="input-field"
                        value={tenantForm.leaseStart}
                        onChange={(e) =>
                          setTenantForm({ ...tenantForm, leaseStart: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <label className="label-text">תאריך סיום חוזה *</label>
                      <input
                        type="date"
                        required
                        className="input-field"
                        value={tenantForm.leaseEnd}
                        onChange={(e) =>
                          setTenantForm({ ...tenantForm, leaseEnd: e.target.value })
                        }
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    החיובים השוטפים החל מתאריך תחילת החוזה ישויכו אוטומטית לשוכר החדש.
                    (סיסמת כניסה ראשונית לשוכר החדש: 123456)
                  </p>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowReplaceModal(false)}
                  className="btn-secondary"
                >
                  ביטול
                </button>
                <button type="submit" disabled={savingSwap} className="btn-primary">
                  {savingSwap ? "מעדכן..." : "אשר ועדכן שוכר"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Owner Contact Details */}
      {showEditOwner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h3 className="font-bold text-slate-900">
                עריכת פרטי בעל הנכס — דירה {apartment.number}
              </h3>
              <button
                type="button"
                onClick={() => setShowEditOwner(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveOwner} className="p-5 space-y-3">
              <div>
                <label className="label-text">שם מלא</label>
                <input
                  required
                  className="input-field"
                  value={ownerEdit.fullName}
                  onChange={(e) =>
                    setOwnerEdit({ ...ownerEdit, fullName: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="label-text">טלפון</label>
                <input
                  className="input-field"
                  value={ownerEdit.phone}
                  onChange={(e) =>
                    setOwnerEdit({ ...ownerEdit, phone: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="label-text">אימייל</label>
                <input
                  type="email"
                  className="input-field"
                  value={ownerEdit.email}
                  onChange={(e) =>
                    setOwnerEdit({ ...ownerEdit, email: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="label-text">כתובת חלופית למכתבים</label>
                <input
                  className="input-field"
                  value={ownerEdit.alternativeAddress}
                  onChange={(e) =>
                    setOwnerEdit({
                      ...ownerEdit,
                      alternativeAddress: e.target.value,
                    })
                  }
                />
              </div>
              {user.role === "ADMIN" && (
                <div>
                  <label className="label-text">
                    תעריף חודשי מותאם אישית לדירה (השאר ריק לחישוב אוטומטי)
                  </label>
                  <input
                    type="number"
                    className="input-field"
                    value={ownerEdit.customMonthlyFee}
                    onChange={(e) =>
                      setOwnerEdit({
                        ...ownerEdit,
                        customMonthlyFee: e.target.value,
                      })
                    }
                  />
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEditOwner(false)}
                  className="btn-secondary"
                >
                  ביטול
                </button>
                <button type="submit" className="btn-primary">
                  שמור שינויים
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Receipt PDF Modal */}
      <ReceiptModal
        receiptId={selectedReceiptId}
        onClose={() => setSelectedReceiptId(null)}
      />
    </div>
  );
}

export default function ApartmentDetailPage() {
  return (
    <AuthenticatedPage>
      {({ user }) => <ApartmentDetailContent user={user} />}
    </AuthenticatedPage>
  );
}
