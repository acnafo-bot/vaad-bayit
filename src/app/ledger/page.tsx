"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Filter,
  Plus,
  Printer,
  Scale,
  Tag,
  Upload,
  X,
} from "lucide-react";
import { AuthenticatedPage } from "@/components/AuthenticatedPage";
import { ReceiptModal } from "@/components/ReceiptModal";
import { BuildingProfile, LedgerTransaction, SessionUser } from "@/lib/types";
import { formatCurrency, formatDate, PAYMENT_METHOD_LABELS } from "@/lib/format";

function LedgerContent({
  user,
  building,
}: {
  user: SessionUser;
  building: BuildingProfile;
}) {
  const [transactions, setTransactions] = useState<LedgerTransaction[]>([]);
  const [categories, setCategories] = useState<Array<{ id: number; name: string }>>([]);
  const [reconciliation, setReconciliation] = useState({
    systemBalance: 0,
    actualBankBalance: null as number | null,
    bankGap: null as number | null,
    bankReconciledAt: null as string | null,
    bankReconciliationNotes: "",
  });
  const [loading, setLoading] = useState(true);
  const [selectedReceiptId, setSelectedReceiptId] = useState<number | null>(null);
  const [toast, setToast] = useState("");
  const reportRef = useRef<HTMLDivElement | null>(null);

  // Filters
  const [filterType, setFilterType] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterMonth, setFilterMonth] = useState("");
  const [filterFrom, setFilterFrom] = useState("");
  const [filterTo, setFilterTo] = useState("");

  // Bank reconciliation inputs
  const [bankInput, setBankInput] = useState("");
  const [bankNotes, setBankNotes] = useState("");
  const [savingBank, setSavingBank] = useState(false);

  // Add transaction modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [txForm, setTxForm] = useState({
    type: "EXPENSE" as "INCOME" | "EXPENSE",
    category: "ניקיון חדר מדרגות",
    description: "",
    amount: "",
    transactionDate: new Date().toISOString().slice(0, 10),
    paymentMethod: "BANK_TRANSFER",
  });
  const [invoiceFile, setInvoiceFile] = useState<File | null>(null);

  // Add custom category
  const [newCatName, setNewCatName] = useState("");
  const [showCatModal, setShowCatModal] = useState(false);

  const load = () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (filterType) params.set("type", filterType);
    if (filterCategory) params.set("category", filterCategory);
    if (filterMonth) params.set("month", filterMonth);
    if (filterFrom) params.set("from", filterFrom);
    if (filterTo) params.set("to", filterTo);

    fetch(`/api/ledger?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        setTransactions(data.transactions || []);
        setCategories(data.categories || []);
        if (data.reconciliation) {
          setReconciliation(data.reconciliation);
          setBankInput(
            data.reconciliation.actualBankBalance !== null
              ? String(data.reconciliation.actualBankBalance)
              : ""
          );
          setBankNotes(data.reconciliation.bankReconciliationNotes || "");
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterType, filterCategory, filterMonth, filterFrom, filterTo]);

  const handleSaveBankReconciliation = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBank(true);
    try {
      const res = await fetch("/api/ledger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "RECONCILE_BANK",
          actualBankBalance: bankInput === "" ? null : Number(bankInput),
          notes: bankNotes,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setToast(data.message);
        load();
      }
    } finally {
      setSavingBank(false);
    }
  };

  const handleAddTx = async (e: React.FormEvent) => {
    e.preventDefault();
    const fd = new FormData();
    fd.append("type", txForm.type);
    fd.append("category", txForm.category);
    fd.append("description", txForm.description);
    fd.append("amount", txForm.amount);
    fd.append("transactionDate", txForm.transactionDate);
    fd.append("paymentMethod", txForm.paymentMethod);
    if (invoiceFile) fd.append("invoice", invoiceFile);

    const res = await fetch("/api/ledger", { method: "POST", body: fd });
    if (res.ok) {
      setShowAddModal(false);
      setTxForm({ ...txForm, description: "", amount: "" });
      setInvoiceFile(null);
      setToast("התנועה נרשמה בספר התנועות בהצלחה.");
      load();
    } else {
      const d = await res.json();
      alert(d.error || "שגיאה ברישום התנועה");
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const res = await fetch("/api/ledger", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "ADD_CATEGORY", name: newCatName.trim() }),
    });
    if (res.ok) {
      setNewCatName("");
      setShowCatModal(false);
      setToast("קטגוריית ההוצאה נוספה בהצלחה.");
      load();
    }
  };

  const handleExportExcel = async () => {
    const XLSX = await import("xlsx");
    const rows = transactions.map((t) => ({
      תאריך: formatDate(t.transactionDate),
      סוג: t.type === "INCOME" ? "הכנסה" : "הוצאה",
      קטגוריה: t.category,
      תיאור: t.description,
      דירה: t.apartmentNumber ? `דירה ${t.apartmentNumber}` : "",
      "אמצעי תשלום": t.paymentMethod
        ? PAYMENT_METHOD_LABELS[t.paymentMethod]
        : "",
      "סכום (₪)": t.type === "INCOME" ? t.amount : -t.amount,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    ws["!views"] = [{ RTL: true }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "ספר תנועות");
    XLSX.writeFile(
      wb,
      `sefer-tnuot-${building.streetNumber || "vaad"}-${new Date().toISOString().slice(0, 10)}.xlsx`
    );
  };

  const handleExportPdf = async () => {
    if (!reportRef.current) return;
    try {
      const html2canvas = (await import("html2canvas")).default;
      const { jsPDF } = await import("jspdf");
      const canvas = await html2canvas(reportRef.current, {
        scale: 1.8,
        backgroundColor: "#ffffff",
      });
      const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      const w = pdf.internal.pageSize.getWidth() - 16;
      const h = (canvas.height * w) / canvas.width;
      pdf.addImage(canvas.toDataURL("image/png"), "PNG", 8, 8, w, Math.min(h, 190));
      pdf.save(`doch-tnuot-${new Date().toISOString().slice(0, 10)}.pdf`);
    } catch {
      window.print();
    }
  };

  const filteredIncome = transactions
    .filter((t) => t.type === "INCOME")
    .reduce((s, t) => s + t.amount, 0);
  const filteredExpense = transactions
    .filter((t) => t.type === "EXPENSE")
    .reduce((s, t) => s + t.amount, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            ספר תנועות והתאמת בנק
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            שקיפות מלאה של כלל ההכנסות וההוצאות, סינון מתקדם, התאמת יתרה מול הבנק וייצוא לאקסל ו-PDF
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="btn-secondary text-xs"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            ייצוא Excel (XLSX)
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="btn-secondary text-xs"
          >
            <Download className="h-4 w-4 text-rose-600" />
            ייצוא PDF
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="btn-secondary text-xs"
          >
            <Printer className="h-4 w-4" />
            הדפס
          </button>
          {user.role === "ADMIN" && (
            <>
              <button
                type="button"
                onClick={() => setShowCatModal(true)}
                className="btn-secondary text-xs"
              >
                <Tag className="h-4 w-4" />
                קטגוריה חדשה
              </button>
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="btn-primary text-xs"
              >
                <Plus className="h-4 w-4" />
                הוסף הוצאה / הכנסה
              </button>
            </>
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

      {/* Bank Reconciliation Card */}
      <div className="card p-5 space-y-4">
        <div className="flex items-center gap-2 font-bold text-slate-900">
          <Scale className="h-5 w-5 text-brand-600" />
          התאמת בנק (Bank Reconciliation)
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4">
            <div className="text-xs text-slate-500 font-semibold">
              יתרה מחושבת במערכת
            </div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">
              {formatCurrency(reconciliation.systemBalance)}
            </div>
          </div>
          <div className="rounded-xl bg-brand-50/60 border border-brand-200/80 p-4">
            <div className="text-xs text-brand-700 font-semibold">
              יתרה בפועל בחשבון הבנק
            </div>
            <div className="text-2xl font-extrabold text-brand-900 mt-1">
              {reconciliation.actualBankBalance !== null
                ? formatCurrency(reconciliation.actualBankBalance)
                : "לא הוזן"}
            </div>
            {reconciliation.bankReconciledAt && (
              <div className="text-[11px] text-brand-600 mt-0.5">
                עודכן ב-{formatDate(reconciliation.bankReconciledAt)}
              </div>
            )}
          </div>
          <div
            className={`rounded-xl border p-4 ${
              reconciliation.bankGap === 0
                ? "bg-emerald-50 border-emerald-200"
                : "bg-amber-50 border-amber-200"
            }`}
          >
            <div className="text-xs font-semibold text-slate-600">
              פער התאמה (בנק פחות מערכת)
            </div>
            <div
              className={`text-2xl font-extrabold mt-1 ${
                reconciliation.bankGap === 0
                  ? "text-emerald-700"
                  : "text-amber-800"
              }`}
            >
              {reconciliation.bankGap === null
                ? "—"
                : reconciliation.bankGap === 0
                ? "₪0 — התאמה מלאה!"
                : formatCurrency(reconciliation.bankGap)}
            </div>
            {reconciliation.bankReconciliationNotes && (
              <div className="text-[11px] text-slate-600 mt-0.5">
                {reconciliation.bankReconciliationNotes}
              </div>
            )}
          </div>
        </div>

        {user.role === "ADMIN" && (
          <form
            onSubmit={handleSaveBankReconciliation}
            className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end pt-2 border-t border-slate-100"
          >
            <div>
              <label className="label-text">הזן יתרה בפועל מחשבון הבנק (₪)</label>
              <input
                type="number"
                step="0.01"
                className="input-field"
                value={bankInput}
                onChange={(e) => setBankInput(e.target.value)}
              />
            </div>
            <div>
              <label className="label-text">הערת התאמה (עמלות בנק / צ׳קים שטרם נפרעו)</label>
              <input
                className="input-field"
                value={bankNotes}
                onChange={(e) => setBankNotes(e.target.value)}
                placeholder="למשל: עמלת ניהול חשבון חודשית"
              />
            </div>
            <button type="submit" disabled={savingBank} className="btn-primary">
              {savingBank ? "מעדכן..." : "עדכן התאמת בנק"}
            </button>
          </form>
        )}
      </div>

      {/* Filters */}
      <div className="card p-4 space-y-3">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
          <Filter className="h-4 w-4 text-brand-600" />
          סינון ספר התנועות
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <select
            className="input-field"
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
          >
            <option value="">כל התנועות (הכנסות + הוצאות)</option>
            <option value="INCOME">הכנסות בלבד</option>
            <option value="EXPENSE">הוצאות בלבד</option>
          </select>

          <select
            className="input-field"
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
          >
            <option value="">כל הקטגוריות</option>
            <option value="דמי ועד שוטפים">דמי ועד שוטפים</option>
            <option value="גבייה הונית / פרויקטים">גבייה הונית / פרויקטים</option>
            {categories.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>

          <input
            type="month"
            className="input-field"
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
            title="סינון לפי חודש"
          />

          <input
            type="date"
            className="input-field"
            value={filterFrom}
            onChange={(e) => setFilterFrom(e.target.value)}
            title="מתאריך"
          />

          <div className="flex gap-2">
            <input
              type="date"
              className="input-field"
              value={filterTo}
              onChange={(e) => setFilterTo(e.target.value)}
              title="עד תאריך"
            />
            {(filterType || filterCategory || filterMonth || filterFrom || filterTo) && (
              <button
                type="button"
                onClick={() => {
                  setFilterType("");
                  setFilterCategory("");
                  setFilterMonth("");
                  setFilterFrom("");
                  setFilterTo("");
                }}
                className="btn-secondary px-3 text-xs shrink-0"
              >
                נקה
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Printable Ledger Table */}
      <div id="printable-report" ref={reportRef} className="card overflow-hidden">
        <div className="bg-slate-50 border-b border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="font-bold text-slate-800">
            ספר תנועות — {building.name} ({transactions.length} תנועות)
          </div>
          <div className="flex items-center gap-4">
            <span className="text-emerald-700 font-bold">
              סה״כ הכנסות בסינון: {formatCurrency(filteredIncome)}
            </span>
            <span className="text-rose-700 font-bold">
              סה״כ הוצאות בסינון: {formatCurrency(filteredExpense)}
            </span>
          </div>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">טוען ספר תנועות...</div>
        ) : transactions.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            לא נמצאו תנועות התואמות לסינון שנבחר.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead className="bg-slate-50/70 border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-3 px-4">תאריך</th>
                  <th className="py-3 px-4">סוג</th>
                  <th className="py-3 px-4">קטגוריה</th>
                  <th className="py-3 px-4">תיאור</th>
                  <th className="py-3 px-4">אסמכתא / קבלה</th>
                  <th className="py-3 px-4">סכום</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                      {formatDate(t.transactionDate)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          t.type === "INCOME"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {t.type === "INCOME" ? "הכנסה" : "הוצאה"}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-700">
                      {t.category}
                    </td>
                    <td className="py-3 px-4 text-slate-700">{t.description}</td>
                    <td className="py-3 px-4">
                      {t.receiptId ? (
                        <button
                          type="button"
                          onClick={() => setSelectedReceiptId(t.receiptId)}
                          className="text-brand-600 font-semibold hover:underline"
                        >
                          קבלה #{t.receiptNumber}
                        </button>
                      ) : t.invoiceFileUrl ? (
                        <a
                          href={t.invoiceFileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-brand-600 font-semibold hover:underline"
                        >
                          צפה בחשבונית
                        </a>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td
                      className={`py-3 px-4 font-extrabold whitespace-nowrap ${
                        t.type === "INCOME" ? "text-emerald-700" : "text-rose-700"
                      }`}
                    >
                      {t.type === "INCOME" ? "+" : "-"}
                      {formatCurrency(t.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Expense / Income Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 bg-slate-50">
              <div className="font-bold text-slate-900">רישום תנועה בספר התנועות</div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAddTx} className="p-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-text">סוג תנועה</label>
                  <select
                    className="input-field"
                    value={txForm.type}
                    onChange={(e) =>
                      setTxForm({
                        ...txForm,
                        type: e.target.value as "INCOME" | "EXPENSE",
                      })
                    }
                  >
                    <option value="EXPENSE">הוצאה</option>
                    <option value="INCOME">הכנסה אחרת</option>
                  </select>
                </div>
                <div>
                  <label className="label-text">תאריך</label>
                  <input
                    type="date"
                    required
                    className="input-field"
                    value={txForm.transactionDate}
                    onChange={(e) =>
                      setTxForm({ ...txForm, transactionDate: e.target.value })
                    }
                  />
                </div>
              </div>

              <div>
                <label className="label-text">קטגוריה</label>
                <select
                  className="input-field"
                  value={txForm.category}
                  onChange={(e) =>
                    setTxForm({ ...txForm, category: e.target.value })
                  }
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                  <option value="הכנסות שונות">הכנסות שונות</option>
                </select>
              </div>

              <div>
                <label className="label-text">תיאור *</label>
                <input
                  required
                  className="input-field"
                  placeholder="למשל: החלפת נורות בלובי"
                  value={txForm.description}
                  onChange={(e) =>
                    setTxForm({ ...txForm, description: e.target.value })
                  }
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-text">סכום (₪) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="0.01"
                    className="input-field"
                    value={txForm.amount}
                    onChange={(e) =>
                      setTxForm({ ...txForm, amount: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="label-text">אמצעי תשלום</label>
                  <select
                    className="input-field"
                    value={txForm.paymentMethod}
                    onChange={(e) =>
                      setTxForm({ ...txForm, paymentMethod: e.target.value })
                    }
                  >
                    <option value="BANK_TRANSFER">העברה בנקאית</option>
                    <option value="CREDIT_CARD">אשראי</option>
                    <option value="CHECK">צ׳ק</option>
                    <option value="CASH">מזומן</option>
                    <option value="BIT">ביט</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="label-text">צירוף חשבונית / קבלת ספק (אופציונלי)</label>
                <label className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600 cursor-pointer">
                  <Upload className="h-4 w-4 text-brand-600" />
                  {invoiceFile ? invoiceFile.name : "בחר קובץ חשבונית (PDF / תמונה)"}
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) => setInvoiceFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="btn-secondary"
                >
                  ביטול
                </button>
                <button type="submit" className="btn-primary">
                  שמור תנועה
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Custom Category Modal */}
      {showCatModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div className="font-bold text-slate-900">הוספת קטגוריית הוצאה</div>
              <button
                type="button"
                onClick={() => setShowCatModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAddCategory} className="p-5 space-y-4">
              <div>
                <label className="label-text">שם הקטגוריה</label>
                <input
                  required
                  className="input-field"
                  placeholder="למשל: אחזקת שער חשמלי / הדברה"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCatModal(false)}
                  className="btn-secondary"
                >
                  ביטול
                </button>
                <button type="submit" className="btn-primary">
                  הוסף קטגוריה
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ReceiptModal
        receiptId={selectedReceiptId}
        onClose={() => setSelectedReceiptId(null)}
      />
    </div>
  );
}

export default function LedgerPage() {
  return (
    <AuthenticatedPage>
      {({ user, building }) => <LedgerContent user={user} building={building} />}
    </AuthenticatedPage>
  );
}
