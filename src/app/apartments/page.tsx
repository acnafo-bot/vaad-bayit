"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building,
  CalendarClock,
  ChevronLeft,
  Home,
  Plus,
  Search,
  User,
  UserCheck,
  X,
} from "lucide-react";
import { AuthenticatedPage } from "@/components/AuthenticatedPage";
import { OwnerObligationBanner } from "@/components/OwnerObligationBanner";
import { ApartmentSummary, SessionUser } from "@/lib/types";
import { formatCurrency, formatDate, OCCUPANCY_LABELS } from "@/lib/format";

function ApartmentsListContent({ user }: { user: SessionUser }) {
  const [apartments, setApartments] = useState<ApartmentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterOcc, setFilterOcc] = useState<string>("ALL");
  const [showAddModal, setShowAddModal] = useState(false);

  const [newApt, setNewApt] = useState({
    number: "",
    floor: 1,
    sqm: 90,
    rooms: 3,
    occupancyType: "OWNER_OCCUPIED",
    ownerName: "",
    ownerPhone: "",
    ownerEmail: "",
    ownerAlternativeAddress: "",
    tenantName: "",
    tenantPhone: "",
    tenantEmail: "",
    leaseStart: new Date().toISOString().slice(0, 10),
    leaseEnd: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const load = () => {
    setLoading(true);
    fetch("/api/apartments")
      .then((r) => r.json())
      .then((data) => {
        if (data.apartments) setApartments(data.apartments);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = apartments.filter((a) => {
    if (filterOcc !== "ALL" && a.occupancyType !== filterOcc) return false;
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      a.number.toLowerCase().includes(q) ||
      a.owner.fullName.toLowerCase().includes(q) ||
      (a.activeTenant?.fullName || "").toLowerCase().includes(q)
    );
  });

  const handleAddApartment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/apartments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newApt),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "שגיאה בהוספת דירה");
        return;
      }
      setShowAddModal(false);
      setNewApt({
        number: "",
        floor: 1,
        sqm: 90,
        rooms: 3,
        occupancyType: "OWNER_OCCUPIED",
        ownerName: "",
        ownerPhone: "",
        ownerEmail: "",
        ownerAlternativeAddress: "",
        tenantName: "",
        tenantPhone: "",
        tenantEmail: "",
        leaseStart: new Date().toISOString().slice(0, 10),
        leaseEnd: "",
      });
      load();
    } finally {
      setSubmitting(false);
    }
  };

  const statusBadge = (st?: string) => {
    switch (st) {
      case "PAID":
        return (
          <span className="rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5 text-[11px] font-semibold">
            שולם החודש
          </span>
        );
      case "PREPAID":
        return (
          <span className="rounded-full bg-sky-100 text-sky-800 px-2.5 py-0.5 text-[11px] font-semibold">
            תשלום מראש / זכות
          </span>
        );
      case "PAST_DEBT":
        return (
          <span className="rounded-full bg-amber-100 text-amber-800 px-2.5 py-0.5 text-[11px] font-semibold">
            חוב עבר
          </span>
        );
      default:
        return (
          <span className="rounded-full bg-rose-100 text-rose-800 px-2.5 py-0.5 text-[11px] font-semibold">
            טרם שולם
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            דירות, בעלי נכסים ושוכרים
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {user.role === "ADMIN"
              ? "תצוגה מופרדת ומלאה של כל דירה, בעל הנכס, השוכר הנוכחי, תאריכי חוזה וארכיון דיירים"
              : "כרטיס הדירה שלך — צפייה בפרטי בעל הנכס, השוכר, חוזה השכירות והחיובים"}
          </p>
        </div>
        {user.role === "ADMIN" && (
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="btn-primary"
          >
            <Plus className="h-4 w-4" />
            הוסף דירה חדשה
          </button>
        )}
      </div>

      {/* Permanent reporting obligation notice for Property Owners */}
      {user.role === "OWNER" && <OwnerObligationBanner />}

      {/* Search & Filter (Admin) */}
      {user.role === "ADMIN" && (
        <div className="card p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-slate-400 absolute right-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="חיפוש לפי מס׳ דירה, שם בעל נכס או שם שוכר..."
              className="input-field pr-10"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              { key: "ALL", label: "הכול" },
              { key: "TENANT", label: "מושכרות" },
              { key: "OWNER_OCCUPIED", label: "מגורי בעלים" },
              { key: "VACANT", label: "ריקות" },
            ].map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilterOcc(f.key)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  filterOcc === f.key
                    ? "bg-brand-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Apartments Grid */}
      {loading ? (
        <div className="card p-10 text-center text-sm text-slate-500">
          טוען כרטיסי דירות...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((apt) => {
            const leaseEndingSoon =
              apt.leaseDaysRemaining !== null &&
              apt.leaseDaysRemaining !== undefined &&
              apt.leaseDaysRemaining <= 30;

            return (
              <Link
                key={apt.id}
                href={`/apartments/${apt.id}`}
                className="card p-5 hover:border-brand-300 hover:shadow-md transition group block"
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-2 pb-3.5 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700 font-extrabold text-lg border border-brand-100">
                      {apt.number}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">
                          דירה {apt.number}
                        </span>
                        {statusBadge(apt.currentMonthStatus)}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        קומה {apt.floor} • {apt.sqm} מ״ר • {apt.rooms} חד׳ •{" "}
                        {OCCUPANCY_LABELS[apt.occupancyType]}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 text-xs font-semibold text-brand-600 group-hover:translate-x-[-2px] transition">
                    לכרטיס המלא
                    <ChevronLeft className="h-4 w-4" />
                  </div>
                </div>

                {/* Dual Preview: Owner & Tenant Side-by-Side */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                  {/* Owner box */}
                  <div className="rounded-xl bg-indigo-50/50 border border-indigo-100 p-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-indigo-700 mb-1">
                      <Home className="h-3.5 w-3.5" />
                      בעל הנכס
                    </div>
                    <div className="text-sm font-bold text-slate-800 truncate">
                      {apt.owner.fullName}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {apt.owner.phone || "לא הוזן טלפון"}
                    </div>
                    {user.role !== "TENANT" &&
                      apt.capitalDebt !== undefined &&
                      apt.capitalDebt > 0 && (
                        <div className="mt-1.5 inline-block rounded-md bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-800">
                          חוב הוני: {formatCurrency(apt.capitalDebt)}
                        </div>
                      )}
                  </div>

                  {/* Tenant box */}
                  <div className="rounded-xl bg-emerald-50/50 border border-emerald-100 p-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 mb-1">
                      {apt.activeTenant ? (
                        <User className="h-3.5 w-3.5" />
                      ) : (
                        <UserCheck className="h-3.5 w-3.5" />
                      )}
                      {apt.activeTenant ? "שוכר נוכחי" : "מחזיק בנכס"}
                    </div>
                    {apt.activeTenant ? (
                      <>
                        <div className="text-sm font-bold text-slate-800 truncate">
                          {apt.activeTenant.fullName}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          עד {formatDate(apt.activeTenant.leaseEnd)}
                        </div>
                        {leaseEndingSoon && (
                          <div className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                            <CalendarClock className="h-3 w-3" />
                            {apt.leaseDaysRemaining! >= 0
                              ? `חוזה מסתיים בעוד ${apt.leaseDaysRemaining} ימים`
                              : "חוזה הסתיים!"}
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="text-xs text-slate-500 mt-1">
                        {apt.occupancyType === "OWNER_OCCUPIED"
                          ? "בעל הנכס מתגורר בדירה (משלם דמי ועד שוטפים)"
                          : "הדירה ריקה — בעל הנכס משלם שוטף והוני"}
                      </div>
                    )}
                  </div>
                </div>

                {/* Footer metrics */}
                <div className="mt-3.5 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500">
                    תעריף חודשי:{" "}
                    <strong className="text-slate-800">
                      {formatCurrency(apt.computedMonthlyFee)}
                    </strong>
                  </span>
                  <div className="flex items-center gap-3">
                    {apt.creditBalance > 0 && (
                      <span className="text-sky-700 font-semibold">
                        יתרת זכות: {formatCurrency(apt.creditBalance)}
                      </span>
                    )}
                    {apt.regularDebt !== undefined && apt.regularDebt > 0 && (
                      <span className="text-rose-600 font-semibold">
                        חוב שוטף: {formatCurrency(apt.regularDebt)}
                      </span>
                    )}
                    {user.role !== "TENANT" && apt.archivedTenants.length > 0 && (
                      <span className="text-slate-400">
                        {apt.archivedTenants.length} שוכרים בארכיון
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Add Apartment Modal (Admin) */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-xl rounded-2xl bg-white shadow-2xl overflow-hidden my-auto">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div className="flex items-center gap-2 font-bold text-slate-900">
                <Building className="h-5 w-5 text-brand-600" />
                הוספת דירה חדשה לבניין
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAddApartment} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="label-text">מס׳ דירה *</label>
                  <input
                    required
                    className="input-field"
                    value={newApt.number}
                    onChange={(e) => setNewApt({ ...newApt, number: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label-text">קומה</label>
                  <input
                    type="number"
                    className="input-field"
                    value={newApt.floor}
                    onChange={(e) => setNewApt({ ...newApt, floor: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="label-text">שטח (מ״ר)</label>
                  <input
                    type="number"
                    className="input-field"
                    value={newApt.sqm}
                    onChange={(e) => setNewApt({ ...newApt, sqm: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="label-text">חדרים</label>
                  <input
                    type="number"
                    step="0.5"
                    className="input-field"
                    value={newApt.rooms}
                    onChange={(e) => setNewApt({ ...newApt, rooms: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div>
                <label className="label-text">סטטוס אכלוס</label>
                <select
                  className="input-field"
                  value={newApt.occupancyType}
                  onChange={(e) =>
                    setNewApt({ ...newApt, occupancyType: e.target.value })
                  }
                >
                  <option value="OWNER_OCCUPIED">מגורי בעלים</option>
                  <option value="TENANT">מושכרת לשוכר</option>
                  <option value="VACANT">דירה ריקה</option>
                </select>
              </div>

              <div className="rounded-xl bg-indigo-50/60 border border-indigo-100 p-4 space-y-3">
                <div className="text-xs font-bold text-indigo-800">פרטי בעל הנכס</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="label-text">שם מלא *</label>
                    <input
                      required
                      className="input-field"
                      value={newApt.ownerName}
                      onChange={(e) => setNewApt({ ...newApt, ownerName: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label-text">טלפון</label>
                    <input
                      className="input-field"
                      value={newApt.ownerPhone}
                      onChange={(e) => setNewApt({ ...newApt, ownerPhone: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label-text">אימייל (לכניסה למערכת)</label>
                    <input
                      type="email"
                      className="input-field"
                      value={newApt.ownerEmail}
                      onChange={(e) => setNewApt({ ...newApt, ownerEmail: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label-text">כתובת חלופית למכתבים</label>
                    <input
                      className="input-field"
                      value={newApt.ownerAlternativeAddress}
                      onChange={(e) =>
                        setNewApt({ ...newApt, ownerAlternativeAddress: e.target.value })
                      }
                    />
                  </div>
                </div>
              </div>

              {newApt.occupancyType === "TENANT" && (
                <div className="rounded-xl bg-emerald-50/60 border border-emerald-100 p-4 space-y-3">
                  <div className="text-xs font-bold text-emerald-800">
                    פרטי השוכר ותאריכי חוזה (חובה)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="label-text">שם מלא שוכר *</label>
                      <input
                        required
                        className="input-field"
                        value={newApt.tenantName}
                        onChange={(e) =>
                          setNewApt({ ...newApt, tenantName: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <label className="label-text">טלפון שוכר</label>
                      <input
                        className="input-field"
                        value={newApt.tenantPhone}
                        onChange={(e) =>
                          setNewApt({ ...newApt, tenantPhone: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <label className="label-text">תאריך תחילת חוזה *</label>
                      <input
                        type="date"
                        required
                        className="input-field"
                        value={newApt.leaseStart}
                        onChange={(e) =>
                          setNewApt({ ...newApt, leaseStart: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <label className="label-text">תאריך סיום חוזה *</label>
                      <input
                        type="date"
                        required
                        className="input-field"
                        value={newApt.leaseEnd}
                        onChange={(e) =>
                          setNewApt({ ...newApt, leaseEnd: e.target.value })
                        }
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="btn-secondary"
                >
                  ביטול
                </button>
                <button type="submit" disabled={submitting} className="btn-primary">
                  {submitting ? "שומר..." : "הוסף דירה"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ApartmentsPage() {
  return (
    <AuthenticatedPage>
      {({ user }) => <ApartmentsListContent user={user} />}
    </AuthenticatedPage>
  );
}
