"use client";

import React, { useEffect, useState } from "react";
import {
  CalendarPlus,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  FileText,
  Landmark,
  Pencil,
  Plus,
  Receipt,
  Send,
  Sparkles,
  Trash2,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import { AuthenticatedPage } from "@/components/AuthenticatedPage";
import { ReceiptModal } from "@/components/ReceiptModal";
import {
  ApartmentSummary,
  BuildingProfile,
  CapitalProject,
  ChargeRecord,
  PaymentReportRecord,
  ReceiptRecord,
  SessionUser,
} from "@/lib/types";
import {
  addMonths,
  formatCurrency,
  formatDate,
  formatMonthHebrew,
  getCurrentYearMonth,
  PAYMENT_METHOD_LABELS,
} from "@/lib/format";

function FinancesContent({
  user,
  building,
  refreshAuth,
}: {
  user: SessionUser;
  building: BuildingProfile;
  refreshAuth: () => void;
}) {
  const [tab, setTab] = useState<"CHARGES" | "CAPITAL" | "RECEIPTS" | "REPORTS">(
    "CHARGES"
  );
  const [charges, setCharges] = useState<ChargeRecord[]>([]);
  const [projects, setProjects] = useState<CapitalProject[]>([]);
  const [receipts, setReceipts] = useState<ReceiptRecord[]>([]);
  const [reports, setReports] = useState<PaymentReportRecord[]>([]);
  const [apartments, setApartments] = useState<ApartmentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedBank, setCopiedBank] = useState(false);
  const [toast, setToast] = useState("");
  const [selectedReceiptId, setSelectedReceiptId] = useState<number | null>(null);

  // Modals
  const [showReportModal, setShowReportModal] = useState(false);
  const [showAdminPayModal, setShowAdminPayModal] = useState(false);
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [showOpeningDebtModal, setShowOpeningDebtModal] = useState(false);
  const [showBankModal, setShowBankModal] = useState(false);
  const [editingProject, setEditingProject] = useState<CapitalProject | null>(null);
  const [editingCharge, setEditingCharge] = useState<ChargeRecord | null>(null);

  // Quick Bank / Bit / Credit Edit Form
  const [bankForm, setBankForm] = useState({
    bankName: building.bankName,
    bankBranch: building.bankBranch,
    bankAccount: building.bankAccount,
    bankBeneficiary: building.bankBeneficiary,
    bitLink: building.bitLink,
    payboxLink: building.payboxLink,
    creditCardPaymentLink: building.creditCardPaymentLink,
  });
  const [savingBank, setSavingBank] = useState(false);

  const [editProjectForm, setEditProjectForm] = useState({
    title: "",
    description: "",
    totalAmount: "",
    splitMode: "EQUAL" as "EQUAL" | "BY_SQM",
    dueDate: "",
  });

  const [editChargeForm, setEditChargeForm] = useState({
    title: "",
    amount: "",
    dueDate: "",
  });

  // "שילמתי" Self-Report Form
  const [reportForm, setReportForm] = useState({
    chargeId: "",
    amount: String(building.baseMonthlyFee || 320),
    paymentMethod: "BIT",
    paymentDate: new Date().toISOString().slice(0, 10),
    referenceNumber: "",
    monthsCovered: getCurrentYearMonth(),
    notes: "",
  });
  const [proofFile, setProofFile] = useState<File | null>(null);

  // Admin Direct Payment / Prepayment Form
  const [adminPayForm, setAdminPayForm] = useState({
    apartmentId: "",
    payerRole: "TENANT" as "TENANT" | "OWNER",
    chargeId: "",
    amount: String(building.baseMonthlyFee || 320),
    paymentMethod: "BANK_TRANSFER",
    paymentDate: new Date().toISOString().slice(0, 10),
    referenceNumber: "",
    description: `דמי ועד שוטפים — ${formatMonthHebrew(getCurrentYearMonth())}`,
    monthsCovered: getCurrentYearMonth(),
    isPrepayment: false,
    prepaymentMonths: 12,
  });

  // Capital Project Form
  const [projectForm, setProjectForm] = useState({
    title: "",
    description: "",
    totalAmount: "",
    splitMode: "EQUAL" as "EQUAL" | "BY_SQM",
    dueDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
  });

  // Generate Monthly Charges Form
  const [genMonth, setGenMonth] = useState(addMonths(getCurrentYearMonth(), 1));

  // Opening Debt Form
  const [openingDebtForm, setOpeningDebtForm] = useState({
    apartmentId: "",
    payerRole: "OWNER" as "OWNER" | "TENANT",
    amount: "",
    title: "יתרת חוב עבר (יתרת פתיחה)",
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [cRes, pRes, aRes] = await Promise.all([
        fetch("/api/charges").then((r) => r.json()),
        fetch("/api/payments").then((r) => r.json()),
        fetch("/api/apartments").then((r) => r.json()),
      ]);
      setCharges(cRes.charges || []);
      setProjects(cRes.projects || []);
      setReceipts(pRes.receipts || []);
      setReports(pRes.reports || []);
      setApartments(aRes.apartments || []);
      if (aRes.apartments?.[0] && !adminPayForm.apartmentId) {
        const first = aRes.apartments[0] as ApartmentSummary;
        setAdminPayForm((prev) => ({
          ...prev,
          apartmentId: String(first.id),
          payerRole: first.activeTenant ? "TENANT" : "OWNER",
        }));
        setOpeningDebtForm((prev) => ({ ...prev, apartmentId: String(first.id) }));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const copyBankDetails = () => {
    const text = `מוטב: ${building.bankBeneficiary}\nבנק: ${building.bankName}\nסניף: ${building.bankBranch}\nמספר חשבון: ${building.bankAccount}`;
    navigator.clipboard.writeText(text);
    setCopiedBank(true);
    setTimeout(() => setCopiedBank(false), 2500);
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const fd = new FormData();
    if (reportForm.chargeId) fd.append("chargeId", reportForm.chargeId);
    fd.append("amount", reportForm.amount);
    fd.append("paymentMethod", reportForm.paymentMethod);
    fd.append("paymentDate", reportForm.paymentDate);
    fd.append("referenceNumber", reportForm.referenceNumber);
    fd.append("monthsCovered", reportForm.monthsCovered);
    fd.append("notes", reportForm.notes);
    if (proofFile) fd.append("proof", proofFile);

    const res = await fetch("/api/payments/report", { method: "POST", body: fd });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "שגיאה בשליחת הדיווח");
      return;
    }
    setShowReportModal(false);
    setProofFile(null);
    setToast(data.message);
    loadAll();
  };

  const handleReviewReport = async (id: number, action: "APPROVE" | "REJECT") => {
    const rejectionReason =
      action === "REJECT"
        ? window.prompt("סיבת דחיית הדיווח:", "לא נמצאה תנועה תואמת בבנק") || ""
        : "";
    if (action === "REJECT" && !rejectionReason) return;

    const res = await fetch(`/api/payments/reports/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, rejectionReason }),
    });
    const data = await res.json();
    if (res.ok) {
      setToast(data.message);
      if (data.receiptId) setSelectedReceiptId(data.receiptId);
      loadAll();
    } else {
      alert(data.error || "שגיאה בטיפול בדיווח");
    }
  };

  const handleAdminPaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...adminPayForm,
        apartmentId: Number(adminPayForm.apartmentId),
        chargeId: adminPayForm.chargeId ? Number(adminPayForm.chargeId) : null,
        amount: Number(adminPayForm.amount),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "שגיאה ברישום התשלום");
      return;
    }
    setShowAdminPayModal(false);
    setToast(data.message);
    if (data.receiptId) setSelectedReceiptId(data.receiptId);
    loadAll();
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/charges", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "CREATE_CAPITAL_PROJECT",
        ...projectForm,
        totalAmount: Number(projectForm.totalAmount),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "שגיאה ביצירת הפרויקט");
      return;
    }
    setShowProjectModal(false);
    setProjectForm({
      title: "",
      description: "",
      totalAmount: "",
      splitMode: "EQUAL",
      dueDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    });
    setToast(data.message);
    setTab("CAPITAL");
    loadAll();
  };

  const handleGenerateMonthly = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/charges", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "GENERATE_MONTHLY",
        billingMonth: genMonth,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setShowGenerateModal(false);
      setToast(data.message);
      loadAll();
    } else {
      alert(data.error);
    }
  };

  const handleAddOpeningDebt = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/charges", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "ADD_OPENING_DEBT",
        apartmentId: Number(openingDebtForm.apartmentId),
        payerRole: openingDebtForm.payerRole,
        amount: Number(openingDebtForm.amount),
        title: openingDebtForm.title,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setShowOpeningDebtModal(false);
      setOpeningDebtForm({ ...openingDebtForm, amount: "" });
      setToast(data.message);
      loadAll();
    } else {
      alert(data.error);
    }
  };

  const openBankModal = () => {
    setBankForm({
      bankName: building.bankName,
      bankBranch: building.bankBranch,
      bankAccount: building.bankAccount,
      bankBeneficiary: building.bankBeneficiary,
      bitLink: building.bitLink,
      payboxLink: building.payboxLink,
      creditCardPaymentLink: building.creditCardPaymentLink,
    });
    setShowBankModal(true);
  };

  const handleSaveBankDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBank(true);
    try {
      const res = await fetch("/api/building", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...building,
          ...bankForm,
        }),
      });
      if (res.ok) {
        setShowBankModal(false);
        setToast("פרטי חשבון הבנק ואמצעי התשלום עודכנו בהצלחה!");
        refreshAuth();
      } else {
        const d = await res.json();
        alert(d.error || "שגיאה בעדכון פרטי הבנק");
      }
    } finally {
      setSavingBank(false);
    }
  };

  const openEditProject = (p: CapitalProject) => {
    setEditingProject(p);
    setEditProjectForm({
      title: p.title,
      description: p.description,
      totalAmount: String(p.totalAmount),
      splitMode: p.splitMode,
      dueDate: p.dueDate,
    });
  };

  const handleUpdateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProject) return;
    const res = await fetch("/api/charges", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "UPDATE_CAPITAL_PROJECT",
        projectId: editingProject.id,
        ...editProjectForm,
        totalAmount: Number(editProjectForm.totalAmount),
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setEditingProject(null);
      setToast(data.message);
      loadAll();
    } else {
      alert(data.error || "שגיאה בעדכון הפרויקט");
    }
  };

  const handleCancelProject = async (p: CapitalProject) => {
    if (
      !window.confirm(
        `האם לבטל ולמחוק את פרויקט הגבייה ההונית "${p.title}" ואת כל חיוביו לבעלי הנכסים?`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/charges?projectId=${p.id}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (res.ok) {
      setToast(data.message);
      loadAll();
    } else {
      alert(data.error || "שגיאה בביטול הפרויקט");
    }
  };

  const openEditCharge = (c: ChargeRecord) => {
    setEditingCharge(c);
    setEditChargeForm({
      title: c.title,
      amount: String(c.amount),
      dueDate: c.dueDate,
    });
  };

  const handleUpdateCharge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCharge) return;
    const res = await fetch("/api/charges", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "UPDATE_CHARGE",
        chargeId: editingCharge.id,
        title: editChargeForm.title,
        amount: Number(editChargeForm.amount),
        dueDate: editChargeForm.dueDate,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setEditingCharge(null);
      setToast(data.message);
      loadAll();
    } else {
      alert(data.error || "שגיאה בעדכון החיוב");
    }
  };

  const handleCancelCharge = async (c: ChargeRecord) => {
    if (
      !window.confirm(
        `לבטל ולמחוק את החיוב "${c.title}" (דירה ${c.apartmentNumber}, ${formatCurrency(c.amount)})?`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/charges?chargeId=${c.id}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (res.ok) {
      setToast(data.message);
      loadAll();
    } else {
      alert(data.error || "שגיאה בביטול החיוב");
    }
  };

  const pendingReports = reports.filter((r) => r.status === "PENDING");
  const regularCharges = charges.filter((c) => c.chargeType !== "CAPITAL");
  const capitalCharges = charges.filter((c) => c.chargeType === "CAPITAL");
  const myUnpaidCharges = charges.filter((c) => c.status !== "PAID");

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            גבייה, תשלומים והפקת קבלות
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {user.role === "ADMIN"
              ? "ניהול חיובים שוטפים והוניים, אישור דיווחי 'שילמתי', תשלומים מראש והפקת קבלות PDF"
              : user.role === "OWNER"
              ? "צפייה בחיובים שוטפים והוניים, ביצוע תשלום מהיר והורדת קבלות"
              : "תשלום דמי ועד שוטפים, דיווח העברה וצפייה בקבלות האישיות שלך"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {user.role === "ADMIN" ? (
            <>
              <button
                type="button"
                onClick={() => setShowAdminPayModal(true)}
                className="btn-primary text-xs"
              >
                <Plus className="h-4 w-4" />
                רשום תשלום / מראש
              </button>
              <button
                type="button"
                onClick={() => setShowGenerateModal(true)}
                className="btn-secondary text-xs"
              >
                <CalendarPlus className="h-4 w-4" />
                הפק חיוב חודשי
              </button>
              <button
                type="button"
                onClick={() => setShowProjectModal(true)}
                className="btn-secondary text-xs"
              >
                <Sparkles className="h-4 w-4 text-indigo-600" />
                גבייה הונית (פרויקט)
              </button>
              <button
                type="button"
                onClick={() => setShowOpeningDebtModal(true)}
                className="btn-secondary text-xs"
              >
                חוב עבר / פתיחה
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setShowReportModal(true)}
              className="btn-primary"
            >
              <Send className="h-4 w-4" />
              שילמתי — דווח על תשלום
            </button>
          )}
        </div>
      </div>

      {toast && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-medium text-emerald-800 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            {toast}
          </span>
          <button type="button" onClick={() => setToast("")}>
            <X className="h-4 w-4 text-emerald-700" />
          </button>
        </div>
      )}

      {/* Payment Access Card: Luxury Obsidian 3D Payment Hub (Bit / PayBox + Copy Bank Details) */}
      <div className="vault-3d p-6 text-white">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-center">
          <div className="lg:col-span-2 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-extrabold text-gold-200">
                <Landmark className="h-4 w-4 text-gold-300" />
                פרטי חשבון הבנק ו-Bit של ועד הבית להעברה
              </div>
              {user.role === "ADMIN" && (
                <button
                  type="button"
                  onClick={openBankModal}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white/12 border border-gold-400/45 px-3 py-1.5 text-xs font-bold text-gold-200 hover:bg-white/20 transition"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  עדכן פרטי בנק / ביט / אשראי
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-[#c7dcd8]">
              <span>
                מוטב: <strong className="text-white">{building.bankBeneficiary}</strong>
              </span>
              <span>
                בנק: <strong className="text-white">{building.bankName}</strong>
              </span>
              <span>
                סניף: <strong className="text-white">{building.bankBranch}</strong>
              </span>
              <span>
                חשבון: <strong className="text-white">{building.bankAccount}</strong>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={copyBankDetails}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-white/12 border border-gold-400/40 px-3.5 py-2 text-xs font-bold text-gold-100 hover:bg-white/20 transition"
              >
                {copiedBank ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-300" />
                    הועתק ללוח!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    העתק פרטי חשבון בלחיצה
                  </>
                )}
              </button>
              {building.bitLink && (
                <a
                  href={building.bitLink}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-primary py-2 px-4 text-xs"
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  תשלום מהיר ב-Bit
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
              {building.payboxLink && (
                <a
                  href={building.payboxLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-sage-600 border border-sage-200/35 px-3.5 py-2 text-xs font-bold text-white hover:bg-sage-500 transition shadow-md"
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  תשלום ב-PayBox
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
              {building.creditCardPaymentLink && (
                <a
                  href={building.creditCardPaymentLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-gold-500/90 px-3.5 py-2 text-xs font-bold text-obsidian-950 hover:bg-gold-400 transition shadow-md"
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  תשלום באשראי
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>

          <div className="rounded-2xl bg-white/10 backdrop-blur-xs border border-gold-400/35 p-4 text-center space-y-2.5">
            <div className="text-xs font-bold text-gold-100">
              העברתם תשלום בביט או בבנק?
            </div>
            <button
              type="button"
              onClick={() => setShowReportModal(true)}
              className="btn-primary w-full text-xs"
            >
              <Send className="h-4 w-4" />
              דווח &quot;שילמתי&quot; + העלאת אסמכתא
            </button>
          </div>
        </div>
      </div>

      {/* Admin Fast Approval Queue for Pending "שילמתי" Reports */}
      {user.role === "ADMIN" && pendingReports.length > 0 && (
        <div className="card p-5 border-amber-300 bg-amber-50/40 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-amber-950 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-amber-600" />
              תור אישורים מהיר — דיווחי &quot;שילמתי&quot; מדיירים ({pendingReports.length})
            </h2>
          </div>
          <div className="space-y-2.5">
            {pendingReports.map((pr) => (
              <div
                key={pr.id}
                className="rounded-xl bg-white border border-amber-200 p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
              >
                <div className="space-y-0.5 text-xs">
                  <div className="font-bold text-slate-900 text-sm">
                    דירה {pr.apartmentNumber} — {pr.payerName} (
                    {pr.payerRole === "TENANT" ? "שוכר" : "בעל נכס"}) •{" "}
                    <span className="text-brand-700">
                      {formatCurrency(pr.amount)}
                    </span>
                  </div>
                  <div className="text-slate-500">
                    אמצעי: {PAYMENT_METHOD_LABELS[pr.paymentMethod]} • תאריך:{" "}
                    {formatDate(pr.paymentDate)}
                    {pr.referenceNumber && ` • אסמכתא: ${pr.referenceNumber}`}
                    {pr.monthsCovered && ` • עבור: ${pr.monthsCovered}`}
                  </div>
                  {pr.notes && (
                    <div className="text-slate-600 italic">&quot;{pr.notes}&quot;</div>
                  )}
                  {pr.proofFileUrl && (
                    <a
                      href={pr.proofFileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-brand-600 font-semibold hover:underline mt-1"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      צפה באסמכתא / צילום מסך שצורף
                    </a>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleReviewReport(pr.id, "APPROVE")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition"
                  >
                    <Check className="h-4 w-4" />
                    אשר והפק קבלה PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReviewReport(pr.id, "REJECT")}
                    className="inline-flex items-center gap-1 rounded-xl bg-white border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition"
                  >
                    <XCircle className="h-4 w-4" />
                    דחה
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setTab("CHARGES")}
          className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
            tab === "CHARGES"
              ? "bg-brand-600 text-white"
              : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
          }`}
        >
          חיובים שוטפים ({regularCharges.length})
        </button>
        {user.role !== "TENANT" && (
          <button
            type="button"
            onClick={() => setTab("CAPITAL")}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === "CAPITAL"
                ? "bg-indigo-600 text-white"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            גבייה הונית / פרויקטים ({projects.length})
          </button>
        )}
        <button
          type="button"
          onClick={() => setTab("RECEIPTS")}
          className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
            tab === "RECEIPTS"
              ? "bg-brand-600 text-white"
              : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
          }`}
        >
          קבלות PDF ({receipts.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("REPORTS")}
          className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
            tab === "REPORTS"
              ? "bg-brand-600 text-white"
              : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
          }`}
        >
          דיווחי &quot;שילמתי&quot; ({reports.length})
        </button>
      </div>

      {/* Tab Content */}
      {loading ? (
        <div className="card p-10 text-center text-sm text-slate-500">טוען נתונים פיננסיים...</div>
      ) : tab === "CHARGES" ? (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-3 px-4">דירה</th>
                  <th className="py-3 px-4">משלם משויך</th>
                  <th className="py-3 px-4">תיאור החיוב</th>
                  <th className="py-3 px-4">מועד תשלום</th>
                  <th className="py-3 px-4">סכום</th>
                  <th className="py-3 px-4">שולם</th>
                  <th className="py-3 px-4">סטטוס</th>
                  {user.role === "ADMIN" && <th className="py-3 px-4">פעולות</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {regularCharges.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-bold text-slate-900">
                      דירה {c.apartmentNumber}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-semibold text-slate-800">{c.payerName}</span>{" "}
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">
                        {c.payerRole === "TENANT" ? "שוכר" : "בעל נכס"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{c.title}</td>
                    <td className="py-3 px-4 text-slate-500">{formatDate(c.dueDate)}</td>
                    <td className="py-3 px-4 font-bold text-slate-900">
                      {formatCurrency(c.amount)}
                    </td>
                    <td className="py-3 px-4 text-emerald-700 font-semibold">
                      {formatCurrency(c.paidAmount)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          c.status === "PAID"
                            ? "bg-emerald-100 text-emerald-800"
                            : c.status === "PARTIAL"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {c.status === "PAID"
                          ? "שולם"
                          : c.status === "PARTIAL"
                          ? "חלקי"
                          : "פתוח"}
                      </span>
                    </td>
                    {user.role === "ADMIN" && (
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditCharge(c)}
                            className="text-brand-700 hover:underline font-semibold"
                          >
                            ערוך
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCancelCharge(c)}
                            className="text-rose-600 hover:underline font-semibold"
                          >
                            בטל
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === "CAPITAL" && user.role !== "TENANT" ? (
        <div className="space-y-4">
          {projects.map((p) => {
            const pct =
              p.totalAmount > 0
                ? Math.round((p.collectedAmount / p.totalAmount) * 100)
                : 0;
            return (
              <div key={p.id} className="card p-5 border-indigo-200/80 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="rounded-md bg-indigo-100 text-indigo-800 px-2 py-0.5 text-[10px] font-bold">
                      גבייה הונית — בעלי נכסים בלבד
                    </span>
                    <h3 className="text-base font-extrabold text-slate-900 mt-1">
                      {p.title}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">{p.description}</p>
                  </div>
                  <div className="text-left space-y-1.5">
                    <div className="text-lg font-extrabold text-indigo-700">
                      {formatCurrency(p.collectedAmount)} / {formatCurrency(p.totalAmount)}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {pct}% נגבה • חלוקה: {p.splitMode === "BY_SQM" ? "לפי מ״ר" : "שווה בין בעלי הנכסים"} • יעד: {formatDate(p.dueDate)}
                    </div>
                    {user.role === "ADMIN" && (
                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => openEditProject(p)}
                          className="inline-flex items-center gap-1 rounded-lg bg-white border border-indigo-200 px-2.5 py-1 text-xs font-bold text-indigo-700 hover:bg-indigo-50 transition"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          עדכן פרויקט
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCancelProject(p)}
                          className="inline-flex items-center gap-1 rounded-lg bg-white border border-rose-200 px-2.5 py-1 text-xs font-bold text-rose-600 hover:bg-rose-50 transition"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          בטל גבייה הונית
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                <div className="h-2 rounded-full bg-indigo-100 overflow-hidden">
                  <div
                    className="h-full bg-indigo-600 rounded-full"
                    style={{ width: `${Math.min(100, pct)}%` }}
                  />
                </div>
              </div>
            );
          })}

          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right">
                <thead className="bg-indigo-50/70 border-b border-indigo-100 text-indigo-900">
                  <tr>
                    <th className="py-3 px-4">דירה</th>
                    <th className="py-3 px-4">בעל הנכס</th>
                    <th className="py-3 px-4">פרויקט</th>
                    <th className="py-3 px-4">חלק בעל הנכס</th>
                    <th className="py-3 px-4">שולם</th>
                    <th className="py-3 px-4">סטטוס</th>
                    {user.role === "ADMIN" && <th className="py-3 px-4">פעולות</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {capitalCharges.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-bold">דירה {c.apartmentNumber}</td>
                      <td className="py-3 px-4 font-semibold text-slate-800">{c.payerName}</td>
                      <td className="py-3 px-4 text-slate-600">{c.title}</td>
                      <td className="py-3 px-4 font-bold">{formatCurrency(c.amount)}</td>
                      <td className="py-3 px-4 text-emerald-700 font-semibold">
                        {formatCurrency(c.paidAmount)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            c.status === "PAID"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-indigo-100 text-indigo-800"
                          }`}
                        >
                          {c.status === "PAID" ? "שולם" : "פתוח לתשלום"}
                        </span>
                      </td>
                      {user.role === "ADMIN" && (
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditCharge(c)}
                              className="text-brand-700 hover:underline font-semibold"
                            >
                              ערוך
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCancelCharge(c)}
                              className="text-rose-600 hover:underline font-semibold"
                            >
                              בטל
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : tab === "RECEIPTS" ? (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-3 px-4">מס׳ קבלה</th>
                  <th className="py-3 px-4">דירה</th>
                  <th className="py-3 px-4">משלם בפועל</th>
                  <th className="py-3 px-4">פירוט</th>
                  <th className="py-3 px-4">אמצעי</th>
                  <th className="py-3 px-4">תאריך</th>
                  <th className="py-3 px-4">סכום</th>
                  <th className="py-3 px-4">קבלה PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {receipts.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-extrabold text-brand-700">
                      #{r.receiptNumber}
                    </td>
                    <td className="py-3 px-4 font-bold">דירה {r.apartmentNumber}</td>
                    <td className="py-3 px-4">
                      <span className="font-semibold">{r.payerName}</span>{" "}
                      <span className="text-[10px] rounded bg-slate-100 px-1.5 py-0.5 text-slate-500">
                        {r.payerRole === "TENANT" ? "שוכר" : "בעל נכס"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{r.description}</td>
                    <td className="py-3 px-4 text-slate-500">
                      {PAYMENT_METHOD_LABELS[r.paymentMethod]}
                    </td>
                    <td className="py-3 px-4 text-slate-500">
                      {formatDate(r.paymentDate)}
                    </td>
                    <td className="py-3 px-4 font-bold text-emerald-700">
                      {formatCurrency(r.amount)}
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => setSelectedReceiptId(r.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-brand-50 text-brand-700 border border-brand-200 px-2.5 py-1 text-[11px] font-bold hover:bg-brand-100 transition"
                      >
                        <Receipt className="h-3.5 w-3.5" />
                        צפה / PDF
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-3 px-4">דירה</th>
                  <th className="py-3 px-4">מדווח</th>
                  <th className="py-3 px-4">סכום</th>
                  <th className="py-3 px-4">אמצעי ותאריך</th>
                  <th className="py-3 px-4">אסמכתא</th>
                  <th className="py-3 px-4">סטטוס</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reports.map((pr) => (
                  <tr key={pr.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-bold">דירה {pr.apartmentNumber}</td>
                    <td className="py-3 px-4 font-semibold">{pr.payerName}</td>
                    <td className="py-3 px-4 font-bold">{formatCurrency(pr.amount)}</td>
                    <td className="py-3 px-4 text-slate-500">
                      {PAYMENT_METHOD_LABELS[pr.paymentMethod]} •{" "}
                      {formatDate(pr.paymentDate)}
                    </td>
                    <td className="py-3 px-4">
                      {pr.proofFileUrl ? (
                        <a
                          href={pr.proofFileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-brand-600 font-semibold hover:underline"
                        >
                          צפה בקובץ
                        </a>
                      ) : (
                        pr.referenceNumber || "—"
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          pr.status === "APPROVED"
                            ? "bg-emerald-100 text-emerald-800"
                            : pr.status === "REJECTED"
                            ? "bg-rose-100 text-rose-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {pr.status === "APPROVED"
                          ? "אושר והופקה קבלה"
                          : pr.status === "REJECTED"
                          ? `נדחה (${pr.rejectionReason || ""})`
                          : "ממתין לאישור ועד"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal 1: Resident "שילמתי" Report */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden my-auto">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 bg-slate-50">
              <div className="font-bold text-slate-900">
                דיווח תשלום עצמאי (&quot;שילמתי&quot;)
              </div>
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleReportSubmit} className="p-5 space-y-3.5">
              {myUnpaidCharges.length > 0 && (
                <div>
                  <label className="label-text">שיוך לחיוב פתוח (אופציונלי)</label>
                  <select
                    className="input-field"
                    value={reportForm.chargeId}
                    onChange={(e) => {
                      const ch = myUnpaidCharges.find(
                        (x) => String(x.id) === e.target.value
                      );
                      setReportForm({
                        ...reportForm,
                        chargeId: e.target.value,
                        amount: ch ? String(ch.amount - ch.paidAmount) : reportForm.amount,
                        monthsCovered: ch?.billingMonth || ch?.title || reportForm.monthsCovered,
                      });
                    }}
                  >
                    <option value="">תשלום כללי / מספר חודשים</option>
                    {myUnpaidCharges.map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        {ch.title} — {formatCurrency(ch.amount - ch.paidAmount)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-text">סכום ששולם (₪) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    className="input-field"
                    value={reportForm.amount}
                    onChange={(e) =>
                      setReportForm({ ...reportForm, amount: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="label-text">אמצעי תשלום</label>
                  <select
                    className="input-field"
                    value={reportForm.paymentMethod}
                    onChange={(e) =>
                      setReportForm({ ...reportForm, paymentMethod: e.target.value })
                    }
                  >
                    <option value="BIT">ביט (Bit)</option>
                    <option value="PAYBOX">פייבוקס (PayBox)</option>
                    <option value="BANK_TRANSFER">העברה בנקאית</option>
                    <option value="CHECK">צ׳ק</option>
                    <option value="CASH">מזומן</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-text">תאריך התשלום</label>
                  <input
                    type="date"
                    className="input-field"
                    value={reportForm.paymentDate}
                    onChange={(e) =>
                      setReportForm({ ...reportForm, paymentDate: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="label-text">מס׳ אסמכתא</label>
                  <input
                    className="input-field"
                    placeholder="למשל BIT-12345"
                    value={reportForm.referenceNumber}
                    onChange={(e) =>
                      setReportForm({ ...reportForm, referenceNumber: e.target.value })
                    }
                  />
                </div>
              </div>

              <div>
                <label className="label-text">העלאת צילום מסך / אישור העברה</label>
                <label className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 px-4 py-3 text-xs font-medium text-slate-600 cursor-pointer hover:border-brand-400">
                  <Upload className="h-4 w-4 text-brand-600" />
                  {proofFile ? proofFile.name : "בחר תמונה או PDF של אישור התשלום"}
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
              </div>

              <div>
                <label className="label-text">הערה למנהל הוועד</label>
                <input
                  className="input-field"
                  placeholder="למשל: שולם עבור חודש דצמבר"
                  value={reportForm.notes}
                  onChange={(e) =>
                    setReportForm({ ...reportForm, notes: e.target.value })
                  }
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowReportModal(false)}
                  className="btn-secondary"
                >
                  ביטול
                </button>
                <button type="submit" className="btn-primary">
                  שלח דיווח לאישור הוועד
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Admin Direct Payment or Annual Prepayment */}
      {showAdminPayModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl overflow-hidden my-auto">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 bg-slate-50">
              <div className="font-bold text-slate-900">
                רישום תשלום / תשלום שנתי מראש + הפקת קבלה
              </div>
              <button
                type="button"
                onClick={() => setShowAdminPayModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAdminPaySubmit} className="p-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-text">בחר דירה</label>
                  <select
                    className="input-field"
                    value={adminPayForm.apartmentId}
                    onChange={(e) => {
                      const apt = apartments.find(
                        (a) => String(a.id) === e.target.value
                      );
                      setAdminPayForm({
                        ...adminPayForm,
                        apartmentId: e.target.value,
                        payerRole: apt?.activeTenant ? "TENANT" : "OWNER",
                        amount: apt
                          ? String(
                              adminPayForm.isPrepayment
                                ? apt.computedMonthlyFee * adminPayForm.prepaymentMonths
                                : apt.computedMonthlyFee
                            )
                          : adminPayForm.amount,
                      });
                    }}
                  >
                    {apartments.map((a) => (
                      <option key={a.id} value={a.id}>
                        דירה {a.number} ({a.activeTenant ? a.activeTenant.fullName : a.owner.fullName})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label-text">משלם בפועל (על הקבלה)</label>
                  <select
                    className="input-field"
                    value={adminPayForm.payerRole}
                    onChange={(e) =>
                      setAdminPayForm({
                        ...adminPayForm,
                        payerRole: e.target.value as "TENANT" | "OWNER",
                      })
                    }
                  >
                    <option value="TENANT">שוכר</option>
                    <option value="OWNER">בעל נכס</option>
                  </select>
                </div>
              </div>

              {/* Annual Prepayment Toggle */}
              <div className="rounded-xl bg-sky-50 border border-sky-200 p-3 flex items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs font-bold text-sky-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={adminPayForm.isPrepayment}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      const apt = apartments.find(
                        (a) => String(a.id) === adminPayForm.apartmentId
                      );
                      const fee = apt?.computedMonthlyFee || building.baseMonthlyFee;
                      setAdminPayForm({
                        ...adminPayForm,
                        isPrepayment: checked,
                        amount: String(checked ? fee * 12 : fee),
                        description: checked
                          ? "תשלום דמי ועד מראש ל-12 חודשים (יתרת זכות לחודשים עתידיים)"
                          : `דמי ועד שוטפים — ${formatMonthHebrew(getCurrentYearMonth())}`,
                        monthsCovered: checked ? "12 חודשים מראש" : getCurrentYearMonth(),
                      });
                    }}
                    className="rounded border-sky-400"
                  />
                  תשלום מראש (למשל 12 צ׳קים דחויים / העברה שנתית)
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-text">סכום (₪)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    className="input-field"
                    value={adminPayForm.amount}
                    onChange={(e) =>
                      setAdminPayForm({ ...adminPayForm, amount: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="label-text">אמצעי תשלום</label>
                  <select
                    className="input-field"
                    value={adminPayForm.paymentMethod}
                    onChange={(e) =>
                      setAdminPayForm({
                        ...adminPayForm,
                        paymentMethod: e.target.value,
                      })
                    }
                  >
                    <option value="BANK_TRANSFER">העברה בנקאית</option>
                    <option value="BIT">ביט (Bit)</option>
                    <option value="PAYBOX">פייבוקס (PayBox)</option>
                    <option value="CHECK">צ׳ק / צ׳קים דחויים</option>
                    <option value="CASH">מזומן</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="label-text">פירוט הקבלה</label>
                <input
                  required
                  className="input-field"
                  value={adminPayForm.description}
                  onChange={(e) =>
                    setAdminPayForm({ ...adminPayForm, description: e.target.value })
                  }
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdminPayModal(false)}
                  className="btn-secondary"
                >
                  ביטול
                </button>
                <button type="submit" className="btn-primary">
                  רשום תשלום והפק קבלה PDF
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 3: Create Capital Project (Owners Only) */}
      {showProjectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 bg-indigo-50">
              <div className="font-bold text-indigo-950">
                פתיחת פרויקט גבייה מיוחדת (הונית — בעלי נכסים)
              </div>
              <button
                type="button"
                onClick={() => setShowProjectModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-indigo-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateProject} className="p-5 space-y-3.5">
              <div>
                <label className="label-text">שם הפרויקט *</label>
                <input
                  required
                  className="input-field"
                  placeholder="למשל: שיפוץ מעלית / זיפות גג"
                  value={projectForm.title}
                  onChange={(e) =>
                    setProjectForm({ ...projectForm, title: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="label-text">תיאור הפרויקט</label>
                <textarea
                  rows={2}
                  className="input-field"
                  value={projectForm.description}
                  onChange={(e) =>
                    setProjectForm({ ...projectForm, description: e.target.value })
                  }
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-text">עלות כוללת לגבייה (₪) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    className="input-field"
                    value={projectForm.totalAmount}
                    onChange={(e) =>
                      setProjectForm({ ...projectForm, totalAmount: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="label-text">אופן חלוקה בין הבעלים</label>
                  <select
                    className="input-field"
                    value={projectForm.splitMode}
                    onChange={(e) =>
                      setProjectForm({
                        ...projectForm,
                        splitMode: e.target.value as "EQUAL" | "BY_SQM",
                      })
                    }
                  >
                    <option value="EQUAL">חלוקה שווה בין כל בעלי הנכסים</option>
                    <option value="BY_SQM">חלוקה יחסית לפי שטח (מ״ר)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="label-text">מועד אחרון לתשלום</label>
                <input
                  type="date"
                  className="input-field"
                  value={projectForm.dueDate}
                  onChange={(e) =>
                    setProjectForm({ ...projectForm, dueDate: e.target.value })
                  }
                />
              </div>
              <p className="text-[11px] text-indigo-700 bg-indigo-50 rounded-lg p-2.5">
                החיובים ישויכו אוטומטית ל<strong>בעלי הנכסים בלבד</strong> ולא יוצגו
                לשוכרים בבניין.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowProjectModal(false)}
                  className="btn-secondary"
                >
                  ביטול
                </button>
                <button
                  type="submit"
                  className="btn-primary bg-indigo-600 hover:bg-indigo-700"
                >
                  צור פרויקט וחלק לבעלים
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 4: Generate Monthly Regular Charges */}
      {showGenerateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 bg-slate-50">
              <div className="font-bold text-slate-900">הפקת חיובי ועד חודשיים</div>
              <button
                type="button"
                onClick={() => setShowGenerateModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleGenerateMonthly} className="p-5 space-y-4">
              <div>
                <label className="label-text">בחר חודש להפקה</label>
                <input
                  type="month"
                  required
                  className="input-field"
                  value={genMonth}
                  onChange={(e) => setGenMonth(e.target.value)}
                />
              </div>
              <p className="text-xs text-slate-500">
                המערכת תיצור חיוב חודשי לכל דירה לפי שיטת התעריף, תשייך אוטומטית
                לשוכר הפעיל (או לבעלים), ותקזז אוטומטית יתרות זכות מתשלומים מראש!
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowGenerateModal(false)}
                  className="btn-secondary"
                >
                  ביטול
                </button>
                <button type="submit" className="btn-primary">
                  הפק חיובים
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 5: Opening Past Debt */}
      {showOpeningDebtModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 bg-slate-50">
              <div className="font-bold text-slate-900">הזנת יתרת פתיחה / חוב עבר</div>
              <button
                type="button"
                onClick={() => setShowOpeningDebtModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAddOpeningDebt} className="p-5 space-y-3.5">
              <div>
                <label className="label-text">בחר דירה</label>
                <select
                  className="input-field"
                  value={openingDebtForm.apartmentId}
                  onChange={(e) =>
                    setOpeningDebtForm({ ...openingDebtForm, apartmentId: e.target.value })
                  }
                >
                  {apartments.map((a) => (
                    <option key={a.id} value={a.id}>
                      דירה {a.number} ({a.owner.fullName})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-text">חוב על שם</label>
                  <select
                    className="input-field"
                    value={openingDebtForm.payerRole}
                    onChange={(e) =>
                      setOpeningDebtForm({
                        ...openingDebtForm,
                        payerRole: e.target.value as "OWNER" | "TENANT",
                      })
                    }
                  >
                    <option value="OWNER">בעל נכס</option>
                    <option value="TENANT">שוכר נוכחי</option>
                  </select>
                </div>
                <div>
                  <label className="label-text">סכום החוב (₪)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    className="input-field"
                    value={openingDebtForm.amount}
                    onChange={(e) =>
                      setOpeningDebtForm({ ...openingDebtForm, amount: e.target.value })
                    }
                  />
                </div>
              </div>
              <div>
                <label className="label-text">תיאור חוב העבר</label>
                <input
                  required
                  className="input-field"
                  value={openingDebtForm.title}
                  onChange={(e) =>
                    setOpeningDebtForm({ ...openingDebtForm, title: e.target.value })
                  }
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowOpeningDebtModal(false)}
                  className="btn-secondary"
                >
                  ביטול
                </button>
                <button type="submit" className="btn-primary">
                  שמור יתרת חוב
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 6: Quick Edit Bank / Bit / PayBox / Credit Card Details */}
      {showBankModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl overflow-hidden my-auto">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 bg-brand-50/70">
              <div className="font-bold text-[#1f3b47] flex items-center gap-2">
                <Landmark className="h-5 w-5 text-brand-600" />
                עדכון פרטי חשבון בנק, ביט ואמצעי תשלום
              </div>
              <button
                type="button"
                onClick={() => setShowBankModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveBankDetails} className="p-5 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="label-text">שם הבנק</label>
                  <input
                    className="input-field"
                    value={bankForm.bankName}
                    onChange={(e) =>
                      setBankForm({ ...bankForm, bankName: e.target.value })
                    }
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="label-text">סניף</label>
                    <input
                      className="input-field"
                      value={bankForm.bankBranch}
                      onChange={(e) =>
                        setBankForm({ ...bankForm, bankBranch: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className="label-text">מס׳ חשבון</label>
                    <input
                      className="input-field"
                      value={bankForm.bankAccount}
                      onChange={(e) =>
                        setBankForm({ ...bankForm, bankAccount: e.target.value })
                      }
                    />
                  </div>
                </div>
              </div>
              <div>
                <label className="label-text">שם המוטב</label>
                <input
                  className="input-field"
                  value={bankForm.bankBeneficiary}
                  onChange={(e) =>
                    setBankForm({ ...bankForm, bankBeneficiary: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="label-text">קישור לתשלום ב-Bit</label>
                <input
                  dir="ltr"
                  className="input-field text-left"
                  placeholder="https://www.bitpay.co.il/..."
                  value={bankForm.bitLink}
                  onChange={(e) =>
                    setBankForm({ ...bankForm, bitLink: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="label-text">קישור לתשלום ב-PayBox (אופציונלי)</label>
                <input
                  dir="ltr"
                  className="input-field text-left"
                  value={bankForm.payboxLink}
                  onChange={(e) =>
                    setBankForm({ ...bankForm, payboxLink: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="label-text">קישור לתשלום באשראי (אופציונלי)</label>
                <input
                  dir="ltr"
                  className="input-field text-left"
                  value={bankForm.creditCardPaymentLink}
                  onChange={(e) =>
                    setBankForm({
                      ...bankForm,
                      creditCardPaymentLink: e.target.value,
                    })
                  }
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBankModal(false)}
                  className="btn-secondary"
                >
                  ביטול
                </button>
                <button type="submit" disabled={savingBank} className="btn-primary">
                  {savingBank ? "שומר..." : "שמור פרטי בנק ותשלום"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 7: Edit Capital Project */}
      {editingProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 bg-indigo-50">
              <div className="font-bold text-indigo-950">
                עדכון פרויקט גבייה הונית
              </div>
              <button
                type="button"
                onClick={() => setEditingProject(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-indigo-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleUpdateProject} className="p-5 space-y-3.5">
              <div>
                <label className="label-text">שם הפרויקט *</label>
                <input
                  required
                  className="input-field"
                  value={editProjectForm.title}
                  onChange={(e) =>
                    setEditProjectForm({ ...editProjectForm, title: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="label-text">תיאור</label>
                <textarea
                  rows={2}
                  className="input-field"
                  value={editProjectForm.description}
                  onChange={(e) =>
                    setEditProjectForm({
                      ...editProjectForm,
                      description: e.target.value,
                    })
                  }
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-text">סכום כולל (₪) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    className="input-field"
                    value={editProjectForm.totalAmount}
                    onChange={(e) =>
                      setEditProjectForm({
                        ...editProjectForm,
                        totalAmount: e.target.value,
                      })
                    }
                  />
                </div>
                <div>
                  <label className="label-text">חלוקה</label>
                  <select
                    className="input-field"
                    value={editProjectForm.splitMode}
                    onChange={(e) =>
                      setEditProjectForm({
                        ...editProjectForm,
                        splitMode: e.target.value as "EQUAL" | "BY_SQM",
                      })
                    }
                  >
                    <option value="EQUAL">שווה בין הבעלים</option>
                    <option value="BY_SQM">יחסית לפי מ״ר</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="label-text">מועד אחרון לתשלום</label>
                <input
                  type="date"
                  className="input-field"
                  value={editProjectForm.dueDate}
                  onChange={(e) =>
                    setEditProjectForm({
                      ...editProjectForm,
                      dueDate: e.target.value,
                    })
                  }
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingProject(null)}
                  className="btn-secondary"
                >
                  ביטול
                </button>
                <button
                  type="submit"
                  className="btn-primary bg-indigo-600 hover:bg-indigo-700"
                >
                  שמור עדכון פרויקט
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 8: Edit Single Charge */}
      {editingCharge && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 bg-slate-50">
              <div className="font-bold text-slate-900">
                עריכת חיוב — דירה {editingCharge.apartmentNumber}
              </div>
              <button
                type="button"
                onClick={() => setEditingCharge(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleUpdateCharge} className="p-5 space-y-3">
              <div>
                <label className="label-text">תיאור החיוב *</label>
                <input
                  required
                  className="input-field"
                  value={editChargeForm.title}
                  onChange={(e) =>
                    setEditChargeForm({ ...editChargeForm, title: e.target.value })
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
                    className="input-field"
                    value={editChargeForm.amount}
                    onChange={(e) =>
                      setEditChargeForm({ ...editChargeForm, amount: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="label-text">מועד תשלום</label>
                  <input
                    type="date"
                    className="input-field"
                    value={editChargeForm.dueDate}
                    onChange={(e) =>
                      setEditChargeForm({ ...editChargeForm, dueDate: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingCharge(null)}
                  className="btn-secondary"
                >
                  ביטול
                </button>
                <button type="submit" className="btn-primary">
                  שמור חיוב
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

export default function FinancesPage() {
  return (
    <AuthenticatedPage>
      {({ user, building, refreshAuth }) => (
        <FinancesContent user={user} building={building} refreshAuth={refreshAuth} />
      )}
    </AuthenticatedPage>
  );
}
