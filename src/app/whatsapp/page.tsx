"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  History,
  Home,
  MessageCircle,
  Send,
  Settings2,
  ShieldAlert,
  User,
  Users,
  X,
} from "lucide-react";
import { AuthenticatedPage } from "@/components/AuthenticatedPage";
import {
  ApartmentSummary,
  BuildingProfile,
  SessionUser,
  WhatsAppLogRecord,
} from "@/lib/types";
import {
  buildWhatsAppLink,
  formatCurrency,
  formatDate,
  formatMonthHebrew,
} from "@/lib/format";

interface PersonalRecipient {
  key: string;
  apartmentId: number;
  apartmentNumber: string;
  name: string;
  phone: string;
  role: "OWNER" | "TENANT";
  livesInBuilding: boolean;
  regularDebt: number;
  capitalDebt: number;
  openMonths: string[];
  leaseDaysRemaining: number | null;
  leaseEnd: string | null;
}

function WhatsAppCenterContent({
  user,
  refreshAuth,
}: {
  user: SessionUser;
  refreshAuth: () => void;
}) {
  const [tab, setTab] = useState<"GROUP" | "PERSONAL" | "HISTORY">("GROUP");
  const [building, setBuilding] = useState<BuildingProfile | null>(null);
  const [apartments, setApartments] = useState<ApartmentSummary[]>([]);
  const [logs, setLogs] = useState<WhatsAppLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");

  // Group Messaging State
  const [selectedGroup, setSelectedGroup] = useState<
    "GROUP_RESIDENTS" | "GROUP_OWNERS"
  >("GROUP_RESIDENTS");
  const [groupMessage, setGroupMessage] = useState("");
  const [alsoPostNotice, setAlsoPostNotice] = useState(false);
  const [noticeTitle, setNoticeTitle] = useState("");
  const [copiedGroupMsg, setCopiedGroupMsg] = useState(false);

  // Quick edit group links modal
  const [showEditGroups, setShowEditGroups] = useState(false);
  const [groupForm, setGroupForm] = useState({
    whatsappResidentsGroupName: "",
    whatsappResidentsGroupLink: "",
    whatsappOwnersGroupName: "",
    whatsappOwnersGroupLink: "",
  });

  // Personal Messaging State
  const [recipientFilter, setRecipientFilter] = useState<
    "RESIDENTS" | "TENANTS" | "OWNERS" | "REGULAR_DEBT" | "CAPITAL_DEBT" | "EXPIRING_LEASE"
  >("RESIDENTS");
  const [personalTemplate, setPersonalTemplate] = useState(
    "שלום {שם},\nפנייה מוועד הבית {בניין} בנוגע לדירה {דירה}:\n"
  );
  const [sentKeys, setSentKeys] = useState<Record<string, boolean>>({});
  const [selectedRecipientKey, setSelectedRecipientKey] = useState<string>("");

  const load = () => {
    if (user.role !== "ADMIN") {
      setLoading(false);
      return;
    }
    setLoading(true);
    fetch("/api/whatsapp")
      .then((r) => r.json())
      .then((data) => {
        if (data.building) {
          setBuilding(data.building);
          setGroupForm({
            whatsappResidentsGroupName: data.building.whatsappResidentsGroupName,
            whatsappResidentsGroupLink: data.building.whatsappResidentsGroupLink,
            whatsappOwnersGroupName: data.building.whatsappOwnersGroupName,
            whatsappOwnersGroupLink: data.building.whatsappOwnersGroupLink,
          });
        }
        setApartments(data.apartments || []);
        setLogs(data.logs || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.role]);

  const paymentDetailsBlock = useMemo(() => {
    if (!building) return "";
    const lines = [
      `פרטי חשבון הבנק: ${building.bankName}, סניף ${building.bankBranch}, חשבון ${building.bankAccount} (${building.bankBeneficiary})`,
    ];
    if (building.bitLink) lines.push(`תשלום ב-Bit: ${building.bitLink}`);
    if (building.payboxLink) lines.push(`תשלום ב-PayBox: ${building.payboxLink}`);
    if (building.creditCardPaymentLink)
      lines.push(`תשלום באשראי: ${building.creditCardPaymentLink}`);
    return lines.join("\n");
  }, [building]);

  // Build unified list of personal recipients (every owner + every active tenant)
  const allRecipients: PersonalRecipient[] = useMemo(() => {
    const list: PersonalRecipient[] = [];
    for (const apt of apartments) {
      // Property Owner
      list.push({
        key: `owner-${apt.id}`,
        apartmentId: apt.id,
        apartmentNumber: apt.number,
        name: apt.owner.fullName,
        phone: apt.owner.phone,
        role: "OWNER",
        livesInBuilding: apt.owner.livesInBuilding,
        regularDebt: apt.activeTenant ? 0 : apt.regularDebt || 0,
        capitalDebt: apt.capitalDebt || 0,
        openMonths: apt.activeTenant ? [] : apt.openMonths || [],
        leaseDaysRemaining: apt.leaseDaysRemaining ?? null,
        leaseEnd: apt.activeTenant?.leaseEnd ?? null,
      });
      // Active Tenant (if exists)
      if (apt.activeTenant) {
        list.push({
          key: `tenant-${apt.id}`,
          apartmentId: apt.id,
          apartmentNumber: apt.number,
          name: apt.activeTenant.fullName,
          phone: apt.activeTenant.phone,
          role: "TENANT",
          livesInBuilding: true,
          regularDebt: apt.regularDebt || 0,
          capitalDebt: 0,
          openMonths: apt.openMonths || [],
          leaseDaysRemaining: apt.leaseDaysRemaining ?? null,
          leaseEnd: apt.activeTenant.leaseEnd,
        });
      }
    }
    return list;
  }, [apartments]);

  const filteredRecipients = useMemo(() => {
    return allRecipients.filter((r) => {
      switch (recipientFilter) {
        case "RESIDENTS":
          return r.livesInBuilding;
        case "TENANTS":
          return r.role === "TENANT";
        case "OWNERS":
          return r.role === "OWNER";
        case "REGULAR_DEBT":
          return r.regularDebt > 0;
        case "CAPITAL_DEBT":
          return r.role === "OWNER" && r.capitalDebt > 0;
        case "EXPIRING_LEASE":
          return (
            r.leaseDaysRemaining !== null && r.leaseDaysRemaining <= 35
          );
        default:
          return true;
      }
    });
  }, [allRecipients, recipientFilter]);

  if (user.role !== "ADMIN") {
    return (
      <div className="card p-10 text-center space-y-2">
        <ShieldAlert className="h-10 w-10 text-amber-500 mx-auto" />
        <h2 className="text-lg font-bold text-slate-900">
          גישה למנהל הוועד בלבד
        </h2>
        <p className="text-sm text-slate-500">
          מרכז שליחת הודעות הוואטסאפ זמין למנהל ועד הבית בלבד.
        </p>
      </div>
    );
  }

  if (loading || !building) {
    return (
      <div className="card p-10 text-center text-sm text-slate-500">
        טוען את מרכז הוואטסאפ...
      </div>
    );
  }

  const formatPersonalMessage = (r: PersonalRecipient) => {
    const debtAmount =
      recipientFilter === "CAPITAL_DEBT"
        ? r.capitalDebt
        : r.regularDebt || r.capitalDebt;
    const monthsText =
      r.openMonths.length > 0
        ? r.openMonths.map(formatMonthHebrew).join(", ")
        : "החודש הנוכחי";

    return personalTemplate
      .replaceAll("{שם}", r.name)
      .replaceAll("{דירה}", r.apartmentNumber)
      .replaceAll("{בניין}", building.name)
      .replaceAll("{יתרה}", formatCurrency(debtAmount))
      .replaceAll("{חודשים}", monthsText)
      .replaceAll("{סיום_חוזה}", r.leaseEnd ? formatDate(r.leaseEnd) : "—")
      .replaceAll("{פרטי_תשלום}", paymentDetailsBlock);
  };

  const applyGroupTemplate = (tpl: string) => {
    if (tpl === "MAINTENANCE") {
      setGroupMessage(
        `שלום לכולם (${building.name}),\nעדכון חשוב בנוגע לתחזוקת הבניין:\nביום _____ בין השעות _____ יבוצעו עבודות תחזוקה ב_____. מתנצלים מראש על אי הנוחות הזמנית.\nבברכה, ועד הבית.`
      );
      setNoticeTitle("עדכון עבודות תחזוקה בבניין");
    } else if (tpl === "COLLECTION") {
      setGroupMessage(
        `שלום לכולם,\nתזכורת ידידותית להסדרת דמי ועד הבית לחודש הנוכחי.\n\n${paymentDetailsBlock}\n\nלאחר התשלום ניתן ללחוץ "שילמתי" באפליקציה ולקבל קבלה מסודרת.\nתודה רבה, ועד הבית ${building.name}.`
      );
      setNoticeTitle("תזכורת הסדרת דמי ועד הבית");
    } else if (tpl === "OWNERS_ASSEMBLY") {
      setGroupMessage(
        `שלום לבעלי הנכסים ב-${building.name},\nאנו מזמינים אתכם לאסיפת בעלי דירות שתתקיים בתאריך _____ בשעה _____.\nעל סדר היום:\n1. דוח כספי ומצב הקופה\n2. פרויקטים מיוחדים ותחזוקה\n3. הצבעה פתוחה באפליקציה.\nנשמח לנוכחותכם, ועד הבית.`
      );
      setNoticeTitle("זימון לאסיפת בעלי דירות");
    } else if (tpl === "OWNERS_TENANT_REPORT") {
      setGroupMessage(
        `שלום לבעלי הדירות ב-${building.name},\nתזכורת חשובה: בכל מקרה של סיום חוזה שכירות, הארכה או כניסת שוכר חדש, אנא עדכנו מראש את ועד הבית (או ישירות דרך כרטיס הדירה באפליקציה) כדי להבטיח שיוך תקין של דמי הוועד והפרדת חובות עבר.\nתודה, נציגות ועד הבית.`
      );
      setNoticeTitle("תזכורת חובת דיווח על חילופי שוכרים");
    }
  };

  const applyPersonalTemplate = (tpl: string) => {
    if (tpl === "DEBT") {
      setPersonalTemplate(
        `שלום {שם},\nתזכורת ידידותית מוועד הבית {בניין} (דירה {דירה}):\nקיימת יתרה פתוחה בסך {יתרה} עבור {חודשים}.\n\n{פרטי_תשלום}\n\nתודה רבה!`
      );
    } else if (tpl === "LEASE") {
      setPersonalTemplate(
        `שלום {שם},\nעל פי רישומי ועד הבית ({בניין}, דירה {דירה}), חוזה השכירות צפוי להסתיים בתאריך {סיום_חוזה}.\nנשמח לדעת האם החוזה מתחדש או שיש חילופי דיירים כדי לעדכן את הגבייה בהתאם.\nתודה, ועד הבית.`
      );
    } else if (tpl === "CUSTOM") {
      setPersonalTemplate(
        `שלום {שם},\nפנייה אישית מוועד הבית {בניין} בנוגע לדירה {דירה}:\n`
      );
    }
  };

  const logMessage = async (payload: {
    targetType: "PERSONAL" | "GROUP_RESIDENTS" | "GROUP_OWNERS";
    recipientName: string;
    recipientPhone?: string;
    apartmentNumber?: string;
    message: string;
    alsoPostNotice?: boolean;
    noticeTitle?: string;
  }) => {
    await fetch("/api/whatsapp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    // Refresh logs silently
    fetch("/api/whatsapp")
      .then((r) => r.json())
      .then((d) => {
        if (d.logs) setLogs(d.logs);
      });
  };

  const activeGroupName =
    selectedGroup === "GROUP_RESIDENTS"
      ? building.whatsappResidentsGroupName
      : building.whatsappOwnersGroupName;
  const activeGroupLink =
    selectedGroup === "GROUP_RESIDENTS"
      ? building.whatsappResidentsGroupLink
      : building.whatsappOwnersGroupLink;

  // Option A: Share directly via WhatsApp picker (opens WhatsApp with text prefilled -> user selects the existing group!)
  const handleSendGroupViaWhatsAppPicker = async () => {
    if (!groupMessage.trim()) {
      alert("יש לכתוב תוכן להודעה לפני השליחה");
      return;
    }
    await logMessage({
      targetType: selectedGroup,
      recipientName: activeGroupName,
      message: groupMessage,
      alsoPostNotice,
      noticeTitle,
    });
    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(
      groupMessage
    )}`;
    window.open(url, "_blank", "noopener,noreferrer");
    setToast(
      alsoPostNotice
        ? `וואטסאפ נפתח עם ההודעה מוכנה לבחירת "${activeGroupName}", וההודעה פורסמה גם בלוח המודעות!`
        : `וואטסאפ נפתח עם ההודעה מוכנה — בחרו את הקבוצה "${activeGroupName}" ושלחו!`
    );
  };

  // Option B: Copy text + open configured group link directly
  const handleCopyAndOpenGroup = async () => {
    if (!groupMessage.trim()) {
      alert("יש לכתוב תוכן להודעה לפני השליחה");
      return;
    }
    await navigator.clipboard.writeText(groupMessage);
    setCopiedGroupMsg(true);
    setTimeout(() => setCopiedGroupMsg(false), 3000);

    await logMessage({
      targetType: selectedGroup,
      recipientName: activeGroupName,
      message: groupMessage,
      alsoPostNotice,
      noticeTitle,
    });

    const targetUrl = activeGroupLink || "https://web.whatsapp.com";
    window.open(targetUrl, "_blank", "noopener,noreferrer");
    setToast(
      `ההודעה הועתקה ללוח ונפתחה הקבוצה "${activeGroupName}" — הדביקו (Ctrl+V) ושלחו!`
    );
  };

  const handleSendPersonal = async (r: PersonalRecipient) => {
    if (!r.phone) {
      alert(`ל-${r.name} לא הוזן מספר טלפון בכרטיס הדירה`);
      return;
    }
    const text = formatPersonalMessage(r);
    const link = buildWhatsAppLink(r.phone, text);
    window.open(link, "_blank", "noopener,noreferrer");
    setSentKeys((prev) => ({ ...prev, [r.key]: true }));
    await logMessage({
      targetType: "PERSONAL",
      recipientName: r.name,
      recipientPhone: r.phone,
      apartmentNumber: r.apartmentNumber,
      message: text,
    });
  };

  const handleSaveGroups = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/whatsapp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "UPDATE_GROUPS", ...groupForm }),
    });
    const data = await res.json();
    if (res.ok) {
      setBuilding(data.building);
      setShowEditGroups(false);
      setToast(data.message);
      refreshAuth();
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2.5">
            <MessageCircle className="h-7 w-7 text-emerald-600" />
            מרכז הודעות וואטסאפ — אישי וקבוצתי
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            שליחה מהירה לקבוצת הדיירים/שוכרים, לקבוצת בעלי הדירות או בהודעה אישית מותאמת לכל דייר
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowEditGroups(true)}
          className="btn-secondary text-xs"
        >
          <Settings2 className="h-4 w-4 text-emerald-600" />
          הגדרת שמות וקישורי קבוצות וואטסאפ
        </button>
      </div>

      {toast && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-medium text-emerald-800 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            {toast}
          </span>
          <button type="button" onClick={() => setToast("")}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setTab("GROUP")}
          className={`rounded-xl px-4 py-2 text-xs font-bold transition inline-flex items-center gap-1.5 ${
            tab === "GROUP"
              ? "bg-emerald-600 text-white"
              : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
          }`}
        >
          <Users className="h-4 w-4" />
          שליחה לקבוצות קיימות (2 קבוצות)
        </button>
        <button
          type="button"
          onClick={() => setTab("PERSONAL")}
          className={`rounded-xl px-4 py-2 text-xs font-bold transition inline-flex items-center gap-1.5 ${
            tab === "PERSONAL"
              ? "bg-emerald-600 text-white"
              : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
          }`}
        >
          <User className="h-4 w-4" />
          שליחת הודעות אישיות לדיירים
        </button>
        <button
          type="button"
          onClick={() => setTab("HISTORY")}
          className={`rounded-xl px-4 py-2 text-xs font-bold transition inline-flex items-center gap-1.5 ${
            tab === "HISTORY"
              ? "bg-brand-600 text-white"
              : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
          }`}
        >
          <History className="h-4 w-4" />
          היסטוריית שליחות ({logs.length})
        </button>
      </div>

      {/* TAB 1: GROUP MESSAGING */}
      {tab === "GROUP" && (
        <div className="space-y-5">
          {/* Select Existing WhatsApp Group */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setSelectedGroup("GROUP_RESIDENTS")}
              className={`card p-5 text-right transition ${
                selectedGroup === "GROUP_RESIDENTS"
                  ? "border-emerald-500 ring-2 ring-emerald-500/25 bg-emerald-50/40"
                  : "hover:border-slate-300"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white shrink-0">
                    <Users className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-[11px] font-bold text-emerald-700">
                      קבוצת וואטסאפ #1
                    </div>
                    <div className="text-base font-extrabold text-slate-900">
                      {building.whatsappResidentsGroupName}
                    </div>
                  </div>
                </div>
                {selectedGroup === "GROUP_RESIDENTS" && (
                  <span className="rounded-full bg-emerald-600 text-white px-2.5 py-0.5 text-[10px] font-bold">
                    נבחרה לשליחה
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-2.5">
                מיועדת לעדכונים שוטפים, ניקיון, תקלות, הפסקות מים/חשמל ותזכורות דמי ועד.
              </p>
              <div className="text-[11px] mt-2 font-medium text-emerald-700 truncate">
                {building.whatsappResidentsGroupLink
                  ? `קישור קבוצה מוגדר ✓`
                  : "ללא קישור ישיר — תיפתח בחירת קבוצה בוואטסאפ"}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSelectedGroup("GROUP_OWNERS")}
              className={`card p-5 text-right transition ${
                selectedGroup === "GROUP_OWNERS"
                  ? "border-indigo-500 ring-2 ring-indigo-500/25 bg-indigo-50/40"
                  : "hover:border-slate-300"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white shrink-0">
                    <Home className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-[11px] font-bold text-indigo-700">
                      קבוצת וואטסאפ #2
                    </div>
                    <div className="text-base font-extrabold text-slate-900">
                      {building.whatsappOwnersGroupName}
                    </div>
                  </div>
                </div>
                {selectedGroup === "GROUP_OWNERS" && (
                  <span className="rounded-full bg-indigo-600 text-white px-2.5 py-0.5 text-[10px] font-bold">
                    נבחרה לשליחה
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-2.5">
                מיועדת לבעלי הנכסים בלבד: אסיפות דיירים, הצבעות, גבייה הונית (פרויקטים) ודיווח חילופי שוכרים.
              </p>
              <div className="text-[11px] mt-2 font-medium text-indigo-700 truncate">
                {building.whatsappOwnersGroupLink
                  ? `קישור קבוצה מוגדר ✓`
                  : "ללא קישור ישיר — תיפתח בחירת קבוצה בוואטסאפ"}
              </div>
            </button>
          </div>

          {/* Group Composer */}
          <div className="card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-bold text-slate-900">
                ניסוח הודעה אל: <span className="text-emerald-700">{activeGroupName}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <span className="text-[11px] text-slate-400 self-center ml-1">
                  תבניות מהירות:
                </span>
                <button
                  type="button"
                  onClick={() => applyGroupTemplate("MAINTENANCE")}
                  className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
                >
                  עדכון תחזוקה
                </button>
                <button
                  type="button"
                  onClick={() => applyGroupTemplate("COLLECTION")}
                  className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
                >
                  תזכורת דמי ועד + פרטי תשלום
                </button>
                <button
                  type="button"
                  onClick={() => applyGroupTemplate("OWNERS_ASSEMBLY")}
                  className="rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  זימון אסיפת בעלים
                </button>
                <button
                  type="button"
                  onClick={() => applyGroupTemplate("OWNERS_TENANT_REPORT")}
                  className="rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                >
                  תזכורת דיווח שוכרים
                </button>
              </div>
            </div>

            <textarea
              rows={6}
              className="input-field leading-relaxed"
              placeholder={`כתוב כאן את ההודעה לשליחה אל "${activeGroupName}"...`}
              value={groupMessage}
              onChange={(e) => setGroupMessage(e.target.value)}
            />

            {/* Optional: Also publish on the App Noticeboard */}
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-2.5">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={alsoPostNotice}
                  onChange={(e) => setAlsoPostNotice(e.target.checked)}
                />
                פרסם את ההודעה במקביל גם בלוח המודעות של האפליקציה (
                {selectedGroup === "GROUP_OWNERS"
                  ? "לבעלי נכסים בלבד"
                  : "לכלל הדיירים"}
                )
              </label>
              {alsoPostNotice && (
                <input
                  className="input-field"
                  placeholder="כותרת ההודעה בלוח המודעות..."
                  value={noticeTitle}
                  onChange={(e) => setNoticeTitle(e.target.value)}
                />
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleSendGroupViaWhatsAppPicker}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 transition"
              >
                <Send className="h-4 w-4" />
                שלח בוואטסאפ (בחר קבוצה ושלח)
                <ExternalLink className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={handleCopyAndOpenGroup}
                className="btn-secondary"
              >
                {copiedGroupMsg ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-600" />
                    הועתק ונפתח!
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    העתק הודעה ופתח את קישור הקבוצה
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PERSONAL WHATSAPP MESSAGING */}
      {tab === "PERSONAL" && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
          {/* Composer column */}
          <div className="lg:col-span-2 card p-5 space-y-4 h-fit">
            <div className="font-bold text-slate-900 text-sm">
              1. ניסוח הודעה אישית מותאמת
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => applyPersonalTemplate("DEBT")}
                className="rounded-lg bg-rose-50 text-rose-700 px-2.5 py-1 text-[11px] font-semibold hover:bg-rose-100"
              >
                תבנית תזכורת חוב + תשלום
              </button>
              <button
                type="button"
                onClick={() => applyPersonalTemplate("LEASE")}
                className="rounded-lg bg-amber-50 text-amber-800 px-2.5 py-1 text-[11px] font-semibold hover:bg-amber-100"
              >
                תבנית סיום חוזה
              </button>
              <button
                type="button"
                onClick={() => applyPersonalTemplate("CUSTOM")}
                className="rounded-lg bg-slate-100 text-slate-700 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-200"
              >
                הודעה אישית חופשית
              </button>
            </div>

            <textarea
              rows={7}
              className="input-field leading-relaxed"
              value={personalTemplate}
              onChange={(e) => setPersonalTemplate(e.target.value)}
            />

            <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3 text-[11px] text-slate-500 space-y-1">
              <div className="font-bold text-slate-700">
                שדות דינמיים שמתחלפים אוטומטית לכל נמען:
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {["{שם}", "{דירה}", "{יתרה}", "{חודשים}", "{סיום_חוזה}", "{פרטי_תשלום}"].map(
                  (token) => (
                    <button
                      key={token}
                      type="button"
                      onClick={() =>
                        setPersonalTemplate((prev) => `${prev}${token} `)
                      }
                      className="rounded-md bg-white border border-slate-200 px-2 py-0.5 font-mono text-[11px] text-brand-700 hover:bg-brand-50"
                    >
                      {token}
                    </button>
                  )
                )}
              </div>
            </div>
          </div>

          {/* Recipients list column */}
          <div className="lg:col-span-3 card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-slate-900 text-sm">
                2. בחר נמענים ושלח בלחיצה ({filteredRecipients.length})
              </div>
              <select
                className="input-field w-auto py-1.5 text-xs"
                value={recipientFilter}
                onChange={(e) =>
                  setRecipientFilter(e.target.value as typeof recipientFilter)
                }
              >
                <option value="RESIDENTS">דיירים גרים (שוכרים + בעלים גרים)</option>
                <option value="TENANTS">שוכרים בלבד</option>
                <option value="OWNERS">כל בעלי הדירות</option>
                <option value="REGULAR_DEBT">בעלי חוב דמי ועד שוטפים בלבד</option>
                <option value="CAPITAL_DEBT">בעלי דירות עם חוב הוני פתוח</option>
                <option value="EXPIRING_LEASE">חוזי שכירות המסתיימים בקרוב</option>
              </select>
            </div>

            {filteredRecipients.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                אין נמענים התואמים לסינון שנבחר.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[540px] overflow-y-auto pl-1">
                {filteredRecipients.map((r) => {
                  const preview = formatPersonalMessage(r);
                  const isExpanded = selectedRecipientKey === r.key;
                  const alreadySent = sentKeys[r.key];

                  return (
                    <div
                      key={r.key}
                      className={`rounded-xl border p-3.5 transition ${
                        alreadySent
                          ? "border-emerald-200 bg-emerald-50/40"
                          : "border-slate-200 bg-white"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 text-sm">
                              דירה {r.apartmentNumber} — {r.name}
                            </span>
                            <span
                              className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                r.role === "TENANT"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-indigo-100 text-indigo-800"
                              }`}
                            >
                              {r.role === "TENANT" ? "שוכר" : "בעל נכס"}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap gap-3">
                            <span>טלפון: {r.phone || "לא הוזן"}</span>
                            {r.regularDebt > 0 && (
                              <span className="text-rose-600 font-semibold">
                                חוב שוטף: {formatCurrency(r.regularDebt)}
                              </span>
                            )}
                            {r.capitalDebt > 0 && (
                              <span className="text-indigo-700 font-semibold">
                                חוב הוני: {formatCurrency(r.capitalDebt)}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedRecipientKey(isExpanded ? "" : r.key)
                            }
                            className="text-xs text-slate-500 hover:text-brand-600 font-medium"
                          >
                            {isExpanded ? "הסתר תצוגה" : "תצוגה מקדימה"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSendPersonal(r)}
                            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white transition ${
                              alreadySent
                                ? "bg-emerald-700 hover:bg-emerald-800"
                                : "bg-emerald-600 hover:bg-emerald-700"
                            }`}
                          >
                            {alreadySent ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                נשלח (שלח שוב)
                              </>
                            ) : (
                              <>
                                <MessageCircle className="h-3.5 w-3.5" />
                                שלח בוואטסאפ
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="mt-3 rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700 whitespace-pre-line">
                          {preview}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: HISTORY */}
      {tab === "HISTORY" && (
        <div className="card overflow-hidden">
          {logs.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              טרם נרשמו שליחות וואטסאפ מתוך המערכת.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {logs.map((l) => (
                <div key={l.id} className="p-4 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          l.targetType === "GROUP_RESIDENTS"
                            ? "bg-emerald-100 text-emerald-800"
                            : l.targetType === "GROUP_OWNERS"
                            ? "bg-indigo-100 text-indigo-800"
                            : "bg-sky-100 text-sky-800"
                        }`}
                      >
                        {l.targetType === "GROUP_RESIDENTS"
                          ? "קבוצת דיירים/שוכרים"
                          : l.targetType === "GROUP_OWNERS"
                          ? "קבוצת בעלי דירות"
                          : "הודעה אישית"}
                      </span>
                      <span className="font-bold text-slate-900">
                        {l.recipientName}
                        {l.apartmentNumber ? ` (דירה ${l.apartmentNumber})` : ""}
                      </span>
                    </div>
                    <span className="text-slate-400">
                      נשלח ע״י {l.sentByName} • {formatDate(l.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 whitespace-pre-line bg-slate-50 rounded-lg p-2.5">
                    {l.message}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modal: Quick Edit Existing WhatsApp Groups */}
      {showEditGroups && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 bg-emerald-50">
              <div className="font-bold text-emerald-950 flex items-center gap-2">
                <MessageCircle className="h-5 w-5 text-emerald-600" />
                הגדרת קבוצות הוואטסאפ הקיימות
              </div>
              <button
                type="button"
                onClick={() => setShowEditGroups(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-emerald-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveGroups} className="p-5 space-y-4">
              <div className="space-y-2.5">
                <div className="text-xs font-extrabold text-emerald-800">
                  קבוצת דיירים גרים / שוכרים
                </div>
                <input
                  className="input-field"
                  placeholder="שם הקבוצה בוואטסאפ"
                  value={groupForm.whatsappResidentsGroupName}
                  onChange={(e) =>
                    setGroupForm({
                      ...groupForm,
                      whatsappResidentsGroupName: e.target.value,
                    })
                  }
                />
                <input
                  className="input-field text-left"
                  dir="ltr"
                  placeholder="https://chat.whatsapp.com/..."
                  value={groupForm.whatsappResidentsGroupLink}
                  onChange={(e) =>
                    setGroupForm({
                      ...groupForm,
                      whatsappResidentsGroupLink: e.target.value,
                    })
                  }
                />
              </div>

              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <div className="text-xs font-extrabold text-indigo-800">
                  קבוצת בעלי דירות
                </div>
                <input
                  className="input-field"
                  placeholder="שם הקבוצה בוואטסאפ"
                  value={groupForm.whatsappOwnersGroupName}
                  onChange={(e) =>
                    setGroupForm({
                      ...groupForm,
                      whatsappOwnersGroupName: e.target.value,
                    })
                  }
                />
                <input
                  className="input-field text-left"
                  dir="ltr"
                  placeholder="https://chat.whatsapp.com/..."
                  value={groupForm.whatsappOwnersGroupLink}
                  onChange={(e) =>
                    setGroupForm({
                      ...groupForm,
                      whatsappOwnersGroupLink: e.target.value,
                    })
                  }
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEditGroups(false)}
                  className="btn-secondary"
                >
                  ביטול
                </button>
                <button type="submit" className="btn-primary bg-emerald-600 hover:bg-emerald-700">
                  שמור קבוצות
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function WhatsAppPage() {
  return (
    <AuthenticatedPage>
      {({ user, refreshAuth }) => (
        <WhatsAppCenterContent user={user} refreshAuth={refreshAuth} />
      )}
    </AuthenticatedPage>
  );
}
