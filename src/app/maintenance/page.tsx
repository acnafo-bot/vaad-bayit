"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Building,
  CalendarClock,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  MessageCircle,
  Phone,
  Plus,
  Receipt,
  Trash2,
  Upload,
  Wrench,
  X,
} from "lucide-react";
import { AuthenticatedPage } from "@/components/AuthenticatedPage";
import { SessionUser, TicketRecord, VendorRecord } from "@/lib/types";
import {
  buildWhatsAppLink,
  daysUntil,
  DEFAULT_EXPENSE_CATEGORIES,
  formatCurrency,
  formatDate,
  PAYMENT_METHOD_LABELS,
  TICKET_STATUS_LABELS,
  TICKET_URGENCY_LABELS,
} from "@/lib/format";

function MaintenanceContent({ user }: { user: SessionUser }) {
  const [tab, setTab] = useState<"TICKETS" | "VENDORS">("VENDORS");
  const [tickets, setTickets] = useState<TicketRecord[]>([]);
  const [vendors, setVendors] = useState<VendorRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");
  const [expandedVendorId, setExpandedVendorId] = useState<number | null>(null);
  const [payingVendor, setPayingVendor] = useState<VendorRecord | null>(null);
  const [payVendorForm, setPayVendorForm] = useState({
    amount: "",
    transactionDate: new Date().toISOString().slice(0, 10),
    description: "",
    paymentMethod: "BANK_TRANSFER",
  });

  // New Ticket Modal
  const [showTicketModal, setShowTicketModal] = useState(false);
  const [ticketForm, setTicketForm] = useState({
    title: "",
    location: "",
    urgency: "MEDIUM",
    description: "",
  });
  const [ticketPhoto, setTicketPhoto] = useState<File | null>(null);

  // Admin Edit/Resolve Ticket Modal (with repair invoice -> ledger link!)
  const [editingTicket, setEditingTicket] = useState<TicketRecord | null>(null);
  const [editTicketForm, setEditTicketForm] = useState({
    status: "IN_PROGRESS",
    vendorId: "",
    repairCost: "",
    recordInLedger: true,
    expenseCategory: "תיקונים, אינסטלציה ושונות",
  });
  const [invoiceFile, setInvoiceFile] = useState<File | null>(null);

  // New Vendor Modal (Admin)
  const [showVendorModal, setShowVendorModal] = useState(false);
  const [vendorForm, setVendorForm] = useState({
    name: "",
    category: DEFAULT_EXPENSE_CATEGORIES[0],
    phone: "",
    email: "",
    monthlyCost: "",
    billingDay: "1",
    contractStart: "",
    contractEnd: "",
    notes: "",
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [tRes, vRes] = await Promise.all([
        fetch("/api/tickets").then((r) => r.json()),
        fetch("/api/vendors").then((r) => r.json()),
      ]);
      setTickets(tRes.tickets || []);
      setVendors(vRes.vendors || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    const fd = new FormData();
    fd.append("title", ticketForm.title);
    fd.append("location", ticketForm.location);
    fd.append("urgency", ticketForm.urgency);
    fd.append("description", ticketForm.description);
    if (ticketPhoto) fd.append("photo", ticketPhoto);

    const res = await fetch("/api/tickets", { method: "POST", body: fd });
    if (res.ok) {
      setShowTicketModal(false);
      setTicketForm({ title: "", location: "", urgency: "MEDIUM", description: "" });
      setTicketPhoto(null);
      setToast("קריאת השירות נפתחה בהצלחה ונשלחה לטיפול הוועד.");
      loadAll();
    } else {
      const d = await res.json();
      alert(d.error || "שגיאה בפתיחת קריאה");
    }
  };

  const openEditTicket = (t: TicketRecord) => {
    setEditingTicket(t);
    setEditTicketForm({
      status: t.status,
      vendorId: t.vendorId ? String(t.vendorId) : "",
      repairCost: t.repairCost ? String(t.repairCost) : "",
      recordInLedger: !t.linkedTransactionId,
      expenseCategory: "תיקונים, אינסטלציה ושונות",
    });
    setInvoiceFile(null);
  };

  const handleUpdateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTicket) return;
    const fd = new FormData();
    fd.append("status", editTicketForm.status);
    fd.append("vendorId", editTicketForm.vendorId);
    if (editTicketForm.repairCost) fd.append("repairCost", editTicketForm.repairCost);
    fd.append("recordInLedger", String(editTicketForm.recordInLedger));
    fd.append("expenseCategory", editTicketForm.expenseCategory);
    if (invoiceFile) fd.append("invoice", invoiceFile);

    const res = await fetch(`/api/tickets/${editingTicket.id}`, {
      method: "PATCH",
      body: fd,
    });
    const data = await res.json();
    if (res.ok) {
      setEditingTicket(null);
      setToast(data.message || "הקריאה עודכנה בהצלחה.");
      loadAll();
    } else {
      alert(data.error || "שגיאה בעדכון הקריאה");
    }
  };

  const handleCreateVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/vendors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...vendorForm,
        monthlyCost: Number(vendorForm.monthlyCost || 0),
        billingDay: Number(vendorForm.billingDay || 1),
      }),
    });
    if (res.ok) {
      setShowVendorModal(false);
      setVendorForm({
        name: "",
        category: DEFAULT_EXPENSE_CATEGORIES[0],
        phone: "",
        email: "",
        monthlyCost: "",
        billingDay: "1",
        contractStart: "",
        contractEnd: "",
        notes: "",
      });
      setToast("הספק נוסף בהצלחה ליומן הספקים.");
      loadAll();
    }
  };

  const openPayVendor = (v: VendorRecord) => {
    setPayingVendor(v);
    setPayVendorForm({
      amount: String(v.monthlyCost || ""),
      transactionDate: new Date().toISOString().slice(0, 10),
      description: `תשלום לספק — ${v.name}`,
      paymentMethod: "BANK_TRANSFER",
    });
  };

  const handlePayVendorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingVendor) return;
    const res = await fetch("/api/vendors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "RECORD_MONTHLY_PAYMENT",
        vendorId: payingVendor.id,
        amount: Number(payVendorForm.amount),
        transactionDate: payVendorForm.transactionDate,
        description: payVendorForm.description,
        paymentMethod: payVendorForm.paymentMethod,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setPayingVendor(null);
      setToast(data.message);
      loadAll();
    } else {
      alert(data.error || "שגיאה ברישום התשלום");
    }
  };

  const handleDeleteVendor = async (id: number) => {
    if (!window.confirm("להסיר ספק זה מהרשימה הפעילה?")) return;
    await fetch(`/api/vendors?id=${id}`, { method: "DELETE" });
    loadAll();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            תחזוקה, ספקים וקריאות שירות
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            פתיחה ומעקב אחר תקלות בבניין, הצמדת חשבוניות תיקון לספר ההוצאות ויומן ספקים קבועים
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowTicketModal(true)}
            className="btn-primary text-xs"
          >
            <Plus className="h-4 w-4" />
            פתח קריאת שירות / תקלה
          </button>
          {user.role === "ADMIN" && (
            <button
              type="button"
              onClick={() => setShowVendorModal(true)}
              className="btn-secondary text-xs"
            >
              <Building className="h-4 w-4" />
              הוסף ספק קבוע
            </button>
          )}
        </div>
      </div>

      {toast && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-medium text-emerald-800 flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            {toast}
          </span>
          <button type="button" onClick={() => setToast("")}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setTab("TICKETS")}
          className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
            tab === "TICKETS"
              ? "bg-brand-600 text-white"
              : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
          }`}
        >
          קריאות שירות ותקלות ({tickets.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("VENDORS")}
          className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
            tab === "VENDORS"
              ? "bg-brand-600 text-white"
              : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
          }`}
        >
          יומן ספקים קבועים ({vendors.length})
        </button>
      </div>

      {loading ? (
        <div className="card p-10 text-center text-sm text-slate-500">טוען נתונים...</div>
      ) : tab === "TICKETS" ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {tickets.map((t) => (
            <div key={t.id} className="card p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          t.status === "RESOLVED"
                            ? "bg-emerald-100 text-emerald-800"
                            : t.status === "IN_PROGRESS"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {TICKET_STATUS_LABELS[t.status]}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                          t.urgency === "URGENT"
                            ? "bg-rose-600 text-white"
                            : t.urgency === "HIGH"
                            ? "bg-orange-100 text-orange-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        דחיפות: {TICKET_URGENCY_LABELS[t.urgency]}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mt-1.5">
                      #{t.id} • {t.title}
                    </h3>
                  </div>
                  {user.role === "ADMIN" && (
                    <button
                      type="button"
                      onClick={() => openEditTicket(t)}
                      className="btn-secondary py-1.5 px-3 text-xs shrink-0"
                    >
                      נהל / עדכן
                    </button>
                  )}
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  {t.description || "ללא תיאור נוסף"}
                </p>

                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500">
                  <span>מיקום: <strong>{t.location}</strong></span>
                  <span>
                    נפתח ע״י: <strong>{t.reportedByName}</strong>
                    {t.apartmentNumber ? ` (דירה ${t.apartmentNumber})` : ""}
                  </span>
                  <span>תאריך: {formatDate(t.createdAt)}</span>
                </div>

                {t.photoUrl && (
                  <a
                    href={t.photoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-slate-200"
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    צפה בתמונת התקלה שצורפה
                  </a>
                )}
              </div>

              {(t.vendorName || t.repairCost || t.linkedTransactionId) && (
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="text-slate-600">
                    {t.vendorName && (
                      <span>
                        ספק מטפל: <strong>{t.vendorName}</strong>
                      </span>
                    )}
                    {t.repairCost ? (
                      <span className="mr-3">
                        עלות תיקון:{" "}
                        <strong className="text-slate-900">
                          {formatCurrency(t.repairCost)}
                        </strong>
                      </span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2">
                    {t.linkedTransactionId && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                        <Receipt className="h-3 w-3" />
                        מקושר לספר ההוצאות
                      </span>
                    )}
                    {t.invoiceFileUrl && (
                      <a
                        href={t.invoiceFileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-brand-600 font-semibold hover:underline"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        חשבונית
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Summary Banner for All Recurring Vendors YTD */}
          <div className="card p-4 bg-gradient-to-l from-brand-50/80 via-white to-white border-brand-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-brand-700">
                סיכום תשלומים לספקים קבועים מתחילת שנת 2026
              </div>
              <div className="text-sm text-slate-600 mt-0.5">
                {vendors.length} ספקים פעילים בבניין • פירוט מלא של כל תשלום שהועבר לכל ספק מופיע בכל כרטיס למטה
              </div>
            </div>
            <div className="rounded-xl bg-brand-600 text-white px-4 py-2 text-left">
              <div className="text-[10px] opacity-85">סה״כ שולם לספקים ב-2026</div>
              <div className="text-lg font-extrabold">
                {formatCurrency(
                  vendors.reduce((s, v) => s + (v.ytdPaid || 0), 0)
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {vendors.map((v) => {
              const daysLeft = daysUntil(v.contractEnd);
              const renewingSoon = daysLeft !== null && daysLeft <= 30;
              const payments = v.payments || [];
              const showAll = expandedVendorId === v.id;
              const visiblePayments = showAll ? payments : payments.slice(0, 6);

              return (
                <div key={v.id} className="card p-5 space-y-4">
                  {/* Vendor Header */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-brand-50 text-brand-700 border border-brand-200 px-2.5 py-0.5 text-[11px] font-bold">
                          {v.category}
                        </span>
                        <span className="rounded-md bg-sage-50 text-sage-700 border border-sage-200 px-2.5 py-0.5 text-[11px] font-bold">
                          שולם מתחילת השנה: {formatCurrency(v.ytdPaid || 0)} ({payments.length} תשלומים)
                        </span>
                      </div>
                      <h3 className="text-lg font-extrabold text-[#1f3b47] mt-1.5">
                        {v.name}
                      </h3>
                      {v.notes && (
                        <p className="text-xs text-slate-600 mt-0.5">{v.notes}</p>
                      )}
                    </div>
                    <div className="text-left">
                      <div className="text-xl font-extrabold text-brand-700">
                        {v.monthlyCost > 0
                          ? formatCurrency(v.monthlyCost)
                          : "משתנה / הו״ק"}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {v.notes.includes("כל 3 חודשים") || v.notes.includes("רבעוני")
                          ? `תשלום רבעוני (כל 3 חודשים)`
                          : `מועד חיוב: ${v.billingDay} לחודש`}
                      </div>
                    </div>
                  </div>

                  {/* Contact & Contract Row */}
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                    {v.phone && (
                      <a
                        href={`tel:${v.phone}`}
                        className="inline-flex items-center gap-1 hover:text-brand-600"
                      >
                        <Phone className="h-3.5 w-3.5 text-slate-400" />
                        {v.phone}
                      </a>
                    )}
                    {v.contractEnd && (
                      <span
                        className={`inline-flex items-center gap-1 ${
                          renewingSoon ? "text-amber-700 font-bold" : "text-slate-500"
                        }`}
                      >
                        <CalendarClock className="h-3.5 w-3.5" />
                        תוקף חוזה: {formatDate(v.contractEnd)}
                        {renewingSoon &&
                          (daysLeft! >= 0
                            ? ` (נותרו ${daysLeft} ימים לחידוש!)`
                            : " (פג תוקף!)")}
                      </span>
                    )}
                  </div>

                  {/* Full Payment History Table for this Vendor */}
                  <div className="rounded-xl border border-[#e6dfd0] bg-[#fbf9f4] overflow-hidden">
                    <div className="px-4 py-2.5 border-b border-[#e6dfd0] flex items-center justify-between text-xs">
                      <span className="font-bold text-[#1f3b47]">
                        פירוט תשלומים שהועברו לספק (מתחילת השנה)
                      </span>
                      <span className="font-extrabold text-brand-700">
                        סה״כ: {formatCurrency(v.totalPaid || 0)}
                      </span>
                    </div>
                    {payments.length === 0 ? (
                      <div className="px-4 py-3 text-xs text-slate-400">
                        טרם נרשמו תשלומים בספר ההוצאות לספק זה.
                      </div>
                    ) : (
                      <>
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs text-right">
                            <thead className="bg-white/70 text-slate-500 border-b border-[#ebe3d3]">
                              <tr>
                                <th className="py-2 px-3">תאריך</th>
                                <th className="py-2 px-3">פירוט התשלום</th>
                                <th className="py-2 px-3">אמצעי</th>
                                <th className="py-2 px-3 text-left">סכום</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#ebe3d3]/70">
                              {visiblePayments.map((p) => (
                                <tr key={p.id} className="hover:bg-white/80">
                                  <td className="py-2 px-3 whitespace-nowrap text-slate-600">
                                    {formatDate(p.transactionDate)}
                                  </td>
                                  <td className="py-2 px-3 text-slate-800 font-medium">
                                    {p.description}
                                  </td>
                                  <td className="py-2 px-3 text-slate-500">
                                    {p.paymentMethod
                                      ? PAYMENT_METHOD_LABELS[p.paymentMethod]
                                      : "—"}
                                  </td>
                                  <td className="py-2 px-3 text-left font-bold text-rose-700 whitespace-nowrap">
                                    {formatCurrency(p.amount)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        {payments.length > 6 && (
                          <div className="px-4 py-2 border-t border-[#e6dfd0] text-center">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedVendorId(showAll ? null : v.id)
                              }
                              className="text-xs font-bold text-brand-700 hover:underline"
                            >
                              {showAll
                                ? "הצג פחות"
                                : `הצג את כל ${payments.length} התשלומים`}
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {user.role === "ADMIN" && (
                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openPayVendor(v)}
                          className="btn-primary py-1.5 px-3.5 text-xs"
                        >
                          <Receipt className="h-3.5 w-3.5" />
                          רשום תשלום חדש לספק
                        </button>
                        {v.phone && (
                          <a
                            href={buildWhatsAppLink(
                              v.phone,
                              `שלום ${v.name}, פנייה מוועד הבית.`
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
                      <button
                        type="button"
                        onClick={() => handleDeleteVendor(v.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg"
                        title="הסר ספק"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Modal: New Ticket */}
      {showTicketModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 bg-slate-50">
              <div className="font-bold text-slate-900 flex items-center gap-2">
                <Wrench className="h-5 w-5 text-brand-600" />
                פתיחת קריאת שירות / דיווח תקלה
              </div>
              <button
                type="button"
                onClick={() => setShowTicketModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateTicket} className="p-5 space-y-3.5">
              <div>
                <label className="label-text">כותרת התקלה *</label>
                <input
                  required
                  className="input-field"
                  placeholder="למשל: דלת כניסה לא נטרקת"
                  value={ticketForm.title}
                  onChange={(e) =>
                    setTicketForm({ ...ticketForm, title: e.target.value })
                  }
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-text">מיקום בבניין *</label>
                  <input
                    required
                    className="input-field"
                    placeholder="לובי / קומה 2 / חניון"
                    value={ticketForm.location}
                    onChange={(e) =>
                      setTicketForm({ ...ticketForm, location: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="label-text">רמת דחיפות</label>
                  <select
                    className="input-field"
                    value={ticketForm.urgency}
                    onChange={(e) =>
                      setTicketForm({ ...ticketForm, urgency: e.target.value })
                    }
                  >
                    <option value="LOW">נמוכה</option>
                    <option value="MEDIUM">רגילה</option>
                    <option value="HIGH">גבוהה</option>
                    <option value="URGENT">דחוף (חירום / נזילה)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="label-text">תיאור מפורט</label>
                <textarea
                  rows={3}
                  className="input-field"
                  value={ticketForm.description}
                  onChange={(e) =>
                    setTicketForm({ ...ticketForm, description: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="label-text">צירוף תמונה של התקלה (אופציונלי)</label>
                <label className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600 cursor-pointer">
                  <Upload className="h-4 w-4 text-brand-600" />
                  {ticketPhoto ? ticketPhoto.name : "העלה תמונה מהנייד או המחשב"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setTicketPhoto(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTicketModal(false)}
                  className="btn-secondary"
                >
                  ביטול
                </button>
                <button type="submit" className="btn-primary">
                  שלח קריאה לוועד
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Admin Manage Ticket & Link Repair Invoice to Ledger */}
      {editingTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 bg-slate-50">
              <div className="font-bold text-slate-900">
                ניהול תקלה #{editingTicket.id}
              </div>
              <button
                type="button"
                onClick={() => setEditingTicket(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleUpdateTicket} className="p-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-text">סטטוס טיפול</label>
                  <select
                    className="input-field"
                    value={editTicketForm.status}
                    onChange={(e) =>
                      setEditTicketForm({ ...editTicketForm, status: e.target.value })
                    }
                  >
                    <option value="OPEN">פתוח</option>
                    <option value="IN_PROGRESS">בטיפול</option>
                    <option value="RESOLVED">טופל</option>
                  </select>
                </div>
                <div>
                  <label className="label-text">שיוך ספק מטפל</label>
                  <select
                    className="input-field"
                    value={editTicketForm.vendorId}
                    onChange={(e) =>
                      setEditTicketForm({ ...editTicketForm, vendorId: e.target.value })
                    }
                  >
                    <option value="">ללא שיוך ספק</option>
                    {vendors.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-text">עלות התיקון (₪)</label>
                  <input
                    type="number"
                    min="0"
                    className="input-field"
                    placeholder="למשל 450"
                    value={editTicketForm.repairCost}
                    onChange={(e) =>
                      setEditTicketForm({ ...editTicketForm, repairCost: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="label-text">קטגוריית הוצאה</label>
                  <select
                    className="input-field"
                    value={editTicketForm.expenseCategory}
                    onChange={(e) =>
                      setEditTicketForm({
                        ...editTicketForm,
                        expenseCategory: e.target.value,
                      })
                    }
                  >
                    {DEFAULT_EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="label-text">הצמדת חשבונית תיקון (אופציונלי)</label>
                <label className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600 cursor-pointer">
                  <Upload className="h-4 w-4 text-brand-600" />
                  {invoiceFile ? invoiceFile.name : "בחר קובץ חשבונית PDF / תמונה"}
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) => setInvoiceFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
              </div>

              {!editingTicket.linkedTransactionId && (
                <label className="flex items-center gap-2 rounded-xl bg-brand-50 border border-brand-200 p-3 text-xs font-semibold text-brand-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editTicketForm.recordInLedger}
                    onChange={(e) =>
                      setEditTicketForm({
                        ...editTicketForm,
                        recordInLedger: e.target.checked,
                      })
                    }
                  />
                  הצמד ורשום את עלות התיקון אוטומטית בספר ההוצאות של הבניין
                </label>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingTicket(null)}
                  className="btn-secondary"
                >
                  ביטול
                </button>
                <button type="submit" className="btn-primary">
                  עדכן קריאה
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Record Payment to Vendor */}
      {payingVendor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 bg-brand-50/70">
              <div className="font-bold text-[#1f3b47] flex items-center gap-2">
                <Receipt className="h-5 w-5 text-brand-600" />
                רישום תשלום לספק — {payingVendor.name}
              </div>
              <button
                type="button"
                onClick={() => setPayingVendor(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handlePayVendorSubmit} className="p-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-text">סכום התשלום (₪) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    className="input-field"
                    value={payVendorForm.amount}
                    onChange={(e) =>
                      setPayVendorForm({ ...payVendorForm, amount: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="label-text">תאריך תשלום</label>
                  <input
                    type="date"
                    required
                    className="input-field"
                    value={payVendorForm.transactionDate}
                    onChange={(e) =>
                      setPayVendorForm({
                        ...payVendorForm,
                        transactionDate: e.target.value,
                      })
                    }
                  />
                </div>
              </div>
              <div>
                <label className="label-text">אמצעי תשלום</label>
                <select
                  className="input-field"
                  value={payVendorForm.paymentMethod}
                  onChange={(e) =>
                    setPayVendorForm({
                      ...payVendorForm,
                      paymentMethod: e.target.value,
                    })
                  }
                >
                  <option value="BANK_TRANSFER">העברה בנקאית / הוראת קבע</option>
                  <option value="BIT">ביט (Bit)</option>
                  <option value="CASH">מזומן</option>
                  <option value="CHECK">צ׳ק</option>
                  <option value="CREDIT_CARD">אשראי</option>
                </select>
              </div>
              <div>
                <label className="label-text">פירוט התשלום *</label>
                <input
                  required
                  className="input-field"
                  placeholder="למשל: גינון רבעוני — אוקטובר-דצמבר 2026"
                  value={payVendorForm.description}
                  onChange={(e) =>
                    setPayVendorForm({
                      ...payVendorForm,
                      description: e.target.value,
                    })
                  }
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayingVendor(null)}
                  className="btn-secondary"
                >
                  ביטול
                </button>
                <button type="submit" className="btn-primary">
                  רשום תשלום והוסף לספר ההוצאות
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: New Vendor */}
      {showVendorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 bg-slate-50">
              <div className="font-bold text-slate-900 flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-brand-600" />
                הוספת ספק קבוע ליומן הבניין
              </div>
              <button
                type="button"
                onClick={() => setShowVendorModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateVendor} className="p-5 space-y-3">
              <div>
                <label className="label-text">שם הספק / חברה *</label>
                <input
                  required
                  className="input-field"
                  value={vendorForm.name}
                  onChange={(e) => setVendorForm({ ...vendorForm, name: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-text">תחום / קטגוריה</label>
                  <select
                    className="input-field"
                    value={vendorForm.category}
                    onChange={(e) =>
                      setVendorForm({ ...vendorForm, category: e.target.value })
                    }
                  >
                    {DEFAULT_EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label-text">טלפון</label>
                  <input
                    className="input-field"
                    value={vendorForm.phone}
                    onChange={(e) => setVendorForm({ ...vendorForm, phone: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-text">עלות חודשית קבועה (₪)</label>
                  <input
                    type="number"
                    className="input-field"
                    value={vendorForm.monthlyCost}
                    onChange={(e) =>
                      setVendorForm({ ...vendorForm, monthlyCost: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="label-text">יום חיוב בחודש</label>
                  <input
                    type="number"
                    min="1"
                    max="28"
                    className="input-field"
                    value={vendorForm.billingDay}
                    onChange={(e) =>
                      setVendorForm({ ...vendorForm, billingDay: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-text">תחילת חוזה</label>
                  <input
                    type="date"
                    className="input-field"
                    value={vendorForm.contractStart}
                    onChange={(e) =>
                      setVendorForm({ ...vendorForm, contractStart: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="label-text">תוקף חוזה (לתזכורת חידוש)</label>
                  <input
                    type="date"
                    className="input-field"
                    value={vendorForm.contractEnd}
                    onChange={(e) =>
                      setVendorForm({ ...vendorForm, contractEnd: e.target.value })
                    }
                  />
                </div>
              </div>
              <div>
                <label className="label-text">הערות</label>
                <input
                  className="input-field"
                  value={vendorForm.notes}
                  onChange={(e) => setVendorForm({ ...vendorForm, notes: e.target.value })}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowVendorModal(false)}
                  className="btn-secondary"
                >
                  ביטול
                </button>
                <button type="submit" className="btn-primary">
                  שמור ספק
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function MaintenancePage() {
  return (
    <AuthenticatedPage>
      {({ user }) => <MaintenanceContent user={user} />}
    </AuthenticatedPage>
  );
}
