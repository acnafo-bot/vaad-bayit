"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BellRing,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Landmark,
  MessageCircle,
  PlusCircle,
  Scale,
  Settings,
  TrendingDown,
  TrendingUp,
  Wallet,
  Wrench,
  X,
} from "lucide-react";
import { AuthenticatedPage } from "@/components/AuthenticatedPage";
import { OwnerObligationBanner } from "@/components/OwnerObligationBanner";
import { ReceiptModal } from "@/components/ReceiptModal";
import { ApartmentSummary, BuildingProfile, SessionUser } from "@/lib/types";
import {
  buildWhatsAppLink,
  formatCurrency,
  formatDate,
  formatMonthHebrew,
  TICKET_STATUS_LABELS,
  TICKET_URGENCY_LABELS,
} from "@/lib/format";

interface DashboardData {
  user: SessionUser;
  building: BuildingProfile;
  fund: {
    openingBalance: number;
    totalIncome: number;
    totalExpense: number;
    systemBalance: number;
    monthIncome: number;
    monthExpense: number;
    expectedMonthly: number;
    collectedMonthly: number;
    collectionPercent: number;
    actualBankBalance: number | null;
    bankGap: number | null;
    currentMonth: string;
  };
  apartments: ApartmentSummary[];
  myApartment: ApartmentSummary | null;
  alerts: {
    expiringLeases: Array<{
      apartmentId: number;
      apartmentNumber: string;
      tenantName: string;
      ownerName: string;
      leaseEnd: string;
      daysRemaining: number;
    }>;
    openTickets: Array<{
      id: number;
      title: string;
      location: string;
      urgency: string;
      status: string;
      apartmentNumber: string | null;
      createdAt: string;
    }>;
    vendorReminders: Array<{
      id: number;
      name: string;
      category: string;
      monthlyCost: number;
      billingDay: number;
      contractEnd: string | null;
      contractDaysLeft: number | null;
    }>;
    pendingReports: Array<{
      id: number;
      amount: number;
      payerName: string;
      payerRole: string;
      paymentMethod: string;
      paymentDate: string;
      apartmentNumber: string;
    }>;
    unreadNoticesCount: number;
  };
}

function DashboardContent({ user }: { user: SessionUser }) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  // Quick record payment modal (Admin)
  const [quickPayApt, setQuickPayApt] = useState<ApartmentSummary | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("BIT");
  const [payRole, setPayRole] = useState<"TENANT" | "OWNER">("TENANT");
  const [payDesc, setPayDesc] = useState("");
  const [paySubmitting, setPaySubmitting] = useState(false);
  const [createdReceiptId, setCreatedReceiptId] = useState<number | null>(null);

  const load = () => {
    setLoading(true);
    fetch("/api/dashboard")
      .then((r) => r.json())
      .then((res) => {
        if (res.fund) setData(res);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const openQuickPay = (apt: ApartmentSummary) => {
    const defaultRole = apt.activeTenant ? "TENANT" : "OWNER";
    setQuickPayApt(apt);
    setPayRole(defaultRole);
    setPayAmount(String(apt.regularDebt || apt.computedMonthlyFee));
    setPayMethod("BIT");
    setPayDesc(
      `דמי ועד שוטפים — ${
        apt.openMonths && apt.openMonths.length > 0
          ? apt.openMonths.map(formatMonthHebrew).join(", ")
          : formatMonthHebrew(data?.fund.currentMonth)
      }`
    );
  };

  const handleQuickPaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickPayApt) return;
    setPaySubmitting(true);
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          apartmentId: quickPayApt.id,
          payerRole: payRole,
          amount: Number(payAmount),
          paymentMethod: payMethod,
          description: payDesc,
          monthsCovered: quickPayApt.openMonths?.join(", ") || data?.fund.currentMonth,
        }),
      });
      const out = await res.json();
      if (!res.ok) {
        alert(out.error || "שגיאה ברישום התשלום");
        return;
      }
      setQuickPayApt(null);
      if (out.receiptId) setCreatedReceiptId(out.receiptId);
      load();
    } finally {
      setPaySubmitting(false);
    }
  };

  if (loading || !data) {
    return (
      <div className="card p-10 text-center text-sm text-slate-500">
        טוען את לוח הבקרה של הבניין...
      </div>
    );
  }

  const { fund, apartments, alerts, building, myApartment } = data;

  const statusConfig = {
    PAID: {
      label: "שולם החודש",
      card: "border-emerald-300/70 bg-gradient-to-b from-[#fafdf9] to-[#f1f9f4]",
      badge: "bg-emerald-100 text-emerald-800",
      dot: "bg-emerald-500",
    },
    UNPAID: {
      label: "טרם שולם",
      card: "border-rose-300/75 bg-gradient-to-b from-[#fffafa] to-[#fdf1f1]",
      badge: "bg-rose-100 text-rose-800",
      dot: "bg-rose-500",
    },
    PREPAID: {
      label: "תשלום מראש / זכות",
      card: "border-sky-300/75 bg-gradient-to-b from-[#f9fcff] to-[#eef6fc]",
      badge: "bg-sky-100 text-sky-800",
      dot: "bg-sky-500",
    },
    PAST_DEBT: {
      label: "חוב עבר",
      card: "border-amber-300/80 bg-gradient-to-b from-[#fffdf7] to-[#fdf4e4]",
      badge: "bg-amber-100 text-amber-800",
      dot: "bg-amber-500",
    },
  };

  const buildReminderLink = (apt: ApartmentSummary) => {
    const payer = apt.activeTenant || apt.owner;
    const monthsText =
      apt.openMonths && apt.openMonths.length > 0
        ? apt.openMonths.map(formatMonthHebrew).join(", ")
        : formatMonthHebrew(fund.currentMonth);
    const amountDue = apt.regularDebt || apt.computedMonthlyFee;
    const msg = `שלום ${payer.fullName},\nתזכורת ידידותית מוועד הבית ${building.name} (דירה ${apt.number}):\nקיים יתרת תשלום דמי ועד עבור: ${monthsText}\nסכום לתשלום: ${formatCurrency(amountDue)}\n\nניתן לשלם בקלות ב-Bit: ${building.bitLink || "—"}\nאו בהעברה ל${building.bankName}, סניף ${building.bankBranch}, חשבון ${building.bankAccount} (${building.bankBeneficiary}).\nלאחר התשלום ניתן לדווח באפליקציה בלחיצת כפתור ולקבל קבלה. תודה!`;
    return buildWhatsAppLink(payer.phone || apt.owner.phone, msg);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            שלום, {user.fullName}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {building.name} • רחוב {building.street} {building.streetNumber}
            {building.entrance ? ` כניסה ${building.entrance}` : ""}, {building.city}
            {building.gush ? ` • גוש ${building.gush}` : ""}
            {building.helka ? ` חלקה ${building.helka}` : ""} • חודש{" "}
            {formatMonthHebrew(fund.currentMonth)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {user.role === "ADMIN" && (
            <Link href="/settings" className="btn-secondary text-xs">
              <Settings className="h-4 w-4 text-slate-500" />
              ערוך פרטי בניין וכתובת
            </Link>
          )}
          {alerts.unreadNoticesCount > 0 && (
            <Link
              href="/notices"
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-50 border border-brand-200 px-3.5 py-2 text-xs font-bold text-brand-700 hover:bg-brand-100 transition"
            >
              <BellRing className="h-4 w-4" />
              {alerts.unreadNoticesCount} הודעות ועד חדשות
            </Link>
          )}
          <Link href="/finances" className="btn-primary text-xs">
            <CreditCard className="h-4 w-4" />
            {user.role === "ADMIN" ? "ניהול גבייה וקבלות" : "תשלום דמי ועד / שילמתי"}
          </Link>
        </div>
      </div>

      {/* Permanent Obligation Banner for Property Owners */}
      {user.role === "OWNER" && myApartment && (
        <OwnerObligationBanner
          compact
          onUpdateTenantClick={() => {
            window.location.href = `/apartments/${myApartment.id}`;
          }}
        />
      )}

      {/* Personal Status Card for Owner / Tenant */}
      {user.role !== "ADMIN" && myApartment && (
        <div className="card p-5 bg-gradient-to-l from-brand-50/70 via-white to-white border-brand-200/80 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold text-brand-700">
              המצב האישי שלך — דירה {myApartment.number}
            </div>
            <div className="text-lg font-extrabold text-slate-900 mt-1">
              {user.role === "TENANT"
                ? (myApartment.regularDebt || 0) > 0
                  ? `יתרה פתוחה לדמי ועד שוטפים: ${formatCurrency(myApartment.regularDebt || 0)}`
                  : "דמי הוועד השוטפים שלך משולמים במלואם!"
                : (myApartment.capitalDebt || 0) > 0
                ? `קיים חיוב הוני פתוח לבעל הנכס: ${formatCurrency(myApartment.capitalDebt || 0)}`
                : "אין חיובים הוניים פתוחים על שמך"}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {user.role === "TENANT"
                ? `תעריף חודשי לדירה: ${formatCurrency(myApartment.computedMonthlyFee)} • חוזה בתוקף עד ${formatDate(myApartment.activeTenant?.leaseEnd)}`
                : myApartment.activeTenant
                ? `הדירה מושכרת ל-${myApartment.activeTenant.fullName} (חוזה עד ${formatDate(myApartment.activeTenant.leaseEnd)})`
                : "הדירה רשומה ללא שוכר פעיל — דמי הוועד השוטפים משויכים אליך"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/finances" className="btn-primary text-xs">
              תשלום / דיווח &quot;שילמתי&quot;
            </Link>
            <Link href={`/apartments/${myApartment.id}`} className="btn-secondary text-xs">
              לכרטיס הדירה שלי
            </Link>
          </div>
        </div>
      )}

      {/* 4 KPI Summary Cards — Obsidian 3D Balance Vault + 3 Sculpted Ceramic Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="vault-3d p-5 text-white flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-gold-200">
              יתרת קופה נוכחית (בזמן אמת)
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 border border-gold-400/35 text-gold-200">
              <Wallet className="h-5 w-5" />
            </div>
          </div>
          <div className="text-3xl font-extrabold text-white mt-2.5 tracking-tight">
            {formatCurrency(fund.systemBalance)}
          </div>
          <div className="flex flex-wrap gap-1.5 mt-3">
            <span className="rounded-lg bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-[#dcebe8]">
              פתיחה {formatCurrency(fund.openingBalance)}
            </span>
            <span className="rounded-lg bg-brand-600/45 border border-brand-400/40 px-2 py-0.5 text-[10px] font-bold text-brand-100">
              הכנסות {formatCurrency(fund.totalIncome)}
            </span>
          </div>
        </div>

        <div className="card card-hover p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#546a73]">
              גבייה החודש מול צפי חודשי
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-200/70 text-emerald-700 shadow-xs">
              <TrendingUp className="h-5 w-5" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 mt-2.5">
            <span className="text-2xl font-extrabold text-obsidian-900">
              {formatCurrency(fund.collectedMonthly)}
            </span>
            <span className="text-xs font-semibold text-[#82949c]">
              מתוך {formatCurrency(fund.expectedMonthly)}
            </span>
          </div>
          <div className="mt-3">
            <div className="flex justify-between text-[11px] font-bold mb-1">
              <span className="text-emerald-700">{fund.collectionPercent}% נגבה</span>
              <span className="text-[#82949c]">שוטף</span>
            </div>
            <div className="h-2 rounded-full bg-cream-100 overflow-hidden shadow-inner">
              <div
                className="h-full rounded-full bg-gradient-to-l from-emerald-600 to-brand-500 transition-all"
                style={{ width: `${Math.min(100, fund.collectionPercent)}%` }}
              />
            </div>
          </div>
        </div>

        <div className="card card-hover p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#546a73]">
              סה״כ הוצאות החודש
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 border border-brand-200/70 text-brand-700 shadow-xs">
              <TrendingDown className="h-5 w-5" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-obsidian-900 mt-2.5">
            {formatCurrency(fund.monthExpense)}
          </div>
          <div className="text-[11px] font-medium text-[#6d8088] mt-1.5">
            סה״כ הוצאות מצטברות: {formatCurrency(fund.totalExpense)}
          </div>
        </div>

        <Link
          href="/ledger"
          className="card card-hover p-5 hover:border-gold-400 transition block"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#546a73]">
              פער התאמה מול הבנק
            </span>
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-xl border shadow-xs ${
                fund.bankGap === 0
                  ? "bg-emerald-50 border-emerald-200/70 text-emerald-700"
                  : "bg-gold-100 border-gold-300/80 text-gold-600"
              }`}
            >
              <Scale className="h-5 w-5" />
            </div>
          </div>
          <div
            className={`text-2xl font-extrabold mt-2.5 ${
              fund.bankGap === 0
                ? "text-emerald-700"
                : fund.bankGap === null
                ? "text-[#546a73]"
                : "text-amber-700"
            }`}
          >
            {fund.bankGap === null
              ? "טרם הוזן"
              : fund.bankGap === 0
              ? "₪0 (מאוזן)"
              : formatCurrency(fund.bankGap)}
          </div>
          <div className="text-[11px] font-medium text-[#6d8088] mt-1.5">
            {fund.actualBankBalance !== null
              ? `יתרה בבנק: ${formatCurrency(fund.actualBankBalance)}`
              : "לחץ לביצוע התאמת בנק"}
          </div>
        </Link>
      </div>

      {/* Main Grid: Resident Visual Status Grid + Alerts Center */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Visual Resident Status Grid */}
        <div className="xl:col-span-2 card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                סטטוס גבייה לפי דירות — {formatMonthHebrew(fund.currentMonth)}
              </h2>
              <p className="text-xs text-slate-500">
                חיווי צבעוני מיידי לכל דירות הבניין ופעולות מהירות
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> שולם
              </span>
              <span className="inline-flex items-center gap-1 text-rose-700">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> טרם שולם
              </span>
              <span className="inline-flex items-center gap-1 text-sky-700">
                <span className="h-2.5 w-2.5 rounded-full bg-sky-500" /> זכות/מראש
              </span>
              <span className="inline-flex items-center gap-1 text-amber-700">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> חוב עבר
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {apartments.map((apt) => {
              const cfg = statusConfig[apt.currentMonthStatus || "UNPAID"];
              const payerName = apt.activeTenant
                ? apt.activeTenant.fullName
                : apt.owner.fullName;
              const isMine = user.apartmentId === apt.id;

              return (
                <div
                  key={apt.id}
                  className={`tile-3d border p-4 ${cfg.card} ${
                    isMine ? "ring-2 ring-gold-400" : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={
                        user.role === "ADMIN" || isMine
                          ? `/apartments/${apt.id}`
                          : "/apartments"
                      }
                      className="flex items-center gap-2.5 group"
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white font-extrabold text-slate-800 shadow-sm border border-slate-200/80">
                        {apt.number}
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-900 group-hover:text-brand-700">
                          דירה {apt.number} • {payerName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {apt.activeTenant
                            ? `שוכר (בעלים: ${apt.owner.fullName})`
                            : "בעל נכס"}
                        </div>
                      </div>
                    </Link>

                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold shrink-0 ${cfg.badge}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
                      {cfg.label}
                    </span>
                  </div>

                  {/* Financial summary & Quick Actions */}
                  <div className="mt-3 pt-2.5 border-t border-slate-200/60 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-slate-600">
                      {apt.regularDebt !== undefined && apt.regularDebt > 0 ? (
                        <span className="font-bold text-rose-700">
                          יתרה שוטפת: {formatCurrency(apt.regularDebt)}
                        </span>
                      ) : apt.creditBalance > 0 ? (
                        <span className="font-bold text-sky-700">
                          יתרת זכות: {formatCurrency(apt.creditBalance)}
                        </span>
                      ) : (
                        <span className="text-emerald-700 font-medium">
                          מעודכן לחודש זה
                        </span>
                      )}
                    </div>

                    {user.role === "ADMIN" && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openQuickPay(apt)}
                          className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-brand-50 hover:text-brand-700 hover:border-brand-200 transition"
                        >
                          <PlusCircle className="h-3.5 w-3.5" />
                          רשום תשלום
                        </button>
                        {(apt.currentMonthStatus === "UNPAID" ||
                          apt.currentMonthStatus === "PAST_DEBT") && (
                          <a
                            href={buildReminderLink(apt)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 transition"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            תזכורת
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Alerts & Upcoming Tasks Center */}
        <div className="space-y-4">
          {/* Pending payment reports */}
          {alerts.pendingReports.length > 0 && (
            <div className="card p-4 border-brand-200 bg-brand-50/40 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-brand-900 flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-brand-600" />
                  דיווחי &quot;שילמתי&quot; ממתינים ({alerts.pendingReports.length})
                </span>
                <Link
                  href="/finances"
                  className="text-[11px] font-bold text-brand-700 hover:underline"
                >
                  לאישור מהיר
                </Link>
              </div>
              {alerts.pendingReports.map((pr) => (
                <div
                  key={pr.id}
                  className="rounded-xl bg-white border border-brand-100 p-2.5 text-xs flex items-center justify-between"
                >
                  <div>
                    <div className="font-bold text-slate-800">
                      דירה {pr.apartmentNumber} — {pr.payerName}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {formatDate(pr.paymentDate)}
                    </div>
                  </div>
                  <div className="font-extrabold text-brand-700">
                    {formatCurrency(pr.amount)}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Expiring Lease Contracts */}
          <div className="card p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                <CalendarClock className="h-4 w-4 text-amber-600" />
                חוזי שכירות המסתיימים בקרוב
              </span>
            </div>
            {alerts.expiringLeases.length === 0 ? (
              <p className="text-xs text-slate-400">
                אין חוזי שכירות המסתיימים ב-35 הימים הקרובים.
              </p>
            ) : (
              alerts.expiringLeases.map((l) => (
                <Link
                  key={l.apartmentId}
                  href={`/apartments/${l.apartmentId}`}
                  className="block rounded-xl bg-amber-50 border border-amber-200/80 p-3 hover:bg-amber-100/70 transition"
                >
                  <div className="flex items-center justify-between text-xs font-bold text-amber-950">
                    <span>
                      דירה {l.apartmentNumber} — {l.tenantName}
                    </span>
                    <span className="rounded-md bg-amber-600 text-white px-2 py-0.5 text-[10px]">
                      {l.daysRemaining >= 0
                        ? `עוד ${l.daysRemaining} ימים`
                        : "פג תוקף!"}
                    </span>
                  </div>
                  <div className="text-[11px] text-amber-800 mt-1">
                    בעל נכס: {l.ownerName} • סיום חוזה: {formatDate(l.leaseEnd)}
                  </div>
                </Link>
              ))
            )}
          </div>

          {/* Open Maintenance Tickets */}
          <div className="card p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                <Wrench className="h-4 w-4 text-rose-500" />
                תקלות פתוחות בטיפול ({alerts.openTickets.length})
              </span>
              <Link
                href="/maintenance"
                className="text-[11px] font-semibold text-brand-600 hover:underline"
              >
                לכל הקריאות
              </Link>
            </div>
            {alerts.openTickets.length === 0 ? (
              <p className="text-xs text-slate-400">אין תקלות פתוחות בבניין כרגע.</p>
            ) : (
              alerts.openTickets.map((t) => (
                <Link
                  key={t.id}
                  href="/maintenance"
                  className="block rounded-xl bg-slate-50 border border-slate-200/80 p-2.5 hover:bg-slate-100/70 transition"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-800 truncate">
                      {t.title}
                    </span>
                    <span
                      className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                        t.urgency === "URGENT"
                          ? "bg-rose-100 text-rose-700"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {TICKET_URGENCY_LABELS[t.urgency as keyof typeof TICKET_URGENCY_LABELS]}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {t.location} •{" "}
                    {TICKET_STATUS_LABELS[t.status as keyof typeof TICKET_STATUS_LABELS]}
                  </div>
                </Link>
              ))
            )}
          </div>

          {/* Recurring Vendors Reminders */}
          <div className="card p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                <Landmark className="h-4 w-4 text-brand-600" />
                תשלומים קבועים לספקים
              </span>
              <Link
                href="/maintenance"
                className="text-[11px] font-semibold text-brand-600 hover:underline"
              >
                יומן ספקים
              </Link>
            </div>
            <div className="space-y-2">
              {alerts.vendorReminders.slice(0, 5).map((v) => (
                <div
                  key={v.id}
                  className="flex items-center justify-between text-xs py-1 border-b border-slate-100 last:border-0"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-800 truncate">
                      {v.name}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      חיוב ב-{v.billingDay} לחודש
                      {v.contractDaysLeft !== null && v.contractDaysLeft <= 30 && (
                        <span className="text-amber-600 font-semibold mr-1.5">
                          • חוזה פג בעוד {v.contractDaysLeft} ימים!
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="font-bold text-slate-700 shrink-0">
                    {formatCurrency(v.monthlyCost)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Quick Payment Modal (Admin) */}
      {quickPayApt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 bg-slate-50">
              <div className="font-bold text-slate-900 flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-brand-600" />
                רישום תשלום מהיר — דירה {quickPayApt.number}
              </div>
              <button
                type="button"
                onClick={() => setQuickPayApt(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleQuickPaySubmit} className="p-5 space-y-3.5">
              <div>
                <label className="label-text">משלם בפועל (יופיע על הקבלה)</label>
                <select
                  className="input-field"
                  value={payRole}
                  onChange={(e) =>
                    setPayRole(e.target.value as "TENANT" | "OWNER")
                  }
                >
                  {quickPayApt.activeTenant && (
                    <option value="TENANT">
                      שוכר — {quickPayApt.activeTenant.fullName}
                    </option>
                  )}
                  <option value="OWNER">
                    בעל נכס — {quickPayApt.owner.fullName}
                  </option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-text">סכום שהתקבל (₪)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    className="input-field"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                  />
                </div>
                <div>
                  <label className="label-text">אמצעי תשלום</label>
                  <select
                    className="input-field"
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value)}
                  >
                    <option value="BIT">ביט (Bit)</option>
                    <option value="PAYBOX">פייבוקס (PayBox)</option>
                    <option value="BANK_TRANSFER">העברה בנקאית</option>
                    <option value="CHECK">צ׳ק</option>
                    <option value="CASH">מזומן</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="label-text">פירוט הקבלה</label>
                <input
                  required
                  className="input-field"
                  value={payDesc}
                  onChange={(e) => setPayDesc(e.target.value)}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setQuickPayApt(null)}
                  className="btn-secondary"
                >
                  ביטול
                </button>
                <button type="submit" disabled={paySubmitting} className="btn-primary">
                  {paySubmitting ? "מפיק קבלה..." : "רשום תשלום והפק קבלה PDF"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ReceiptModal
        receiptId={createdReceiptId}
        onClose={() => setCreatedReceiptId(null)}
      />
    </div>
  );
}

export default function DashboardPage() {
  return (
    <AuthenticatedPage>
      {({ user }) => <DashboardContent user={user} />}
    </AuthenticatedPage>
  );
}
