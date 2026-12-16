"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Lock,
  MessageCircle,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserX,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { AuthenticatedPage } from "@/components/AuthenticatedPage";
import { SessionUser } from "@/lib/types";
import { buildWhatsAppLink, formatDate, ROLE_LABELS } from "@/lib/format";

interface UserRow {
  id: number;
  email: string;
  fullName: string;
  phone: string;
  role: "ADMIN" | "OWNER" | "TENANT";
  apartmentId: number | null;
  apartmentNumber: string | null;
  isActive: boolean;
  createdAt: string;
}

interface RegistrationReqRow {
  id: number;
  apartmentId: number;
  apartmentNumber: string;
  role: "OWNER" | "TENANT";
  fullName: string;
  phone: string;
  email: string;
  leaseStart: string | null;
  leaseEnd: string | null;
  alternativeAddress: string;
  notes: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  reviewedByName: string | null;
  rejectionReason: string | null;
  createdAt: string;
}

function UsersManagementContent({ user }: { user: SessionUser }) {
  const [inviteCode, setInviteCode] = useState("VAAD-37");
  const [buildingName, setBuildingName] = useState("");
  const [users, setUsers] = useState<UserRow[]>([]);
  const [requests, setRequests] = useState<RegistrationReqRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);

  // Admin password change
  const [pwdForm, setPwdForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [savingPwd, setSavingPwd] = useState(false);

  const load = () => {
    if (user.role !== "ADMIN") {
      setLoading(false);
      return;
    }
    setLoading(true);
    fetch("/api/users")
      .then((r) => r.json())
      .then((data) => {
        if (data.building) {
          setInviteCode(data.building.inviteCode || "VAAD-37");
          setBuildingName(data.building.name || "ועד הבית");
        }
        setUsers(data.users || []);
        setRequests(data.requests || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.role]);

  if (user.role !== "ADMIN") {
    return (
      <div className="card p-10 text-center space-y-2">
        <ShieldAlert className="h-10 w-10 text-amber-500 mx-auto" />
        <h2 className="text-lg font-bold text-slate-900">
          ניהול משתמשים ואישורי הצטרפות — למנהל הוועד בלבד
        </h2>
      </div>
    );
  }

  const origin =
    typeof window !== "undefined" ? window.location.origin : "http://localhost:3005";
  const inviteUrl = `${origin}/register?code=${encodeURIComponent(inviteCode)}`;

  const inviteWhatsAppMessage = (audience: "RESIDENTS" | "OWNERS") =>
    audience === "RESIDENTS"
      ? `שלום לדיירים ולשוכרים ב-${buildingName}!\nעברנו לאפליקציה החדשה שלנו לניהול ועד הבית.\nבאפליקציה תוכלו להתעדכן בהודעות ובמצב הקופה, לשלם דמי ועד בביט או בהעברה בנקאית, לדווח "שילמתי", להוריד קבלות ולפתוח קריאות תקלה.\n\nלהרשמה מהירה ועדכון הפרטים שלכם:\n${inviteUrl}\nקוד הצטרפות לבניין: ${inviteCode}\n\nטיפ: לאחר הכניסה מהנייד בחרו בדפדפן "הוסף למסך הבית" כדי לקבל אייקון אפליקציה מלא!`
      : `שלום לבעלי הדירות ב-${buildingName}!\nהשקנו את האפליקציה החדשה לניהול ועד הבית.\nכבעלי נכסים תוכלו לצפות במצב הקופה ובדוחות, להצביע בסקרי הבניין, לעדכן פרטי שוכרים וחוזים ולהסדיר תשלומים.\n\nלהרשמה מהירה (בחרו בסטטוס "בעל דירה"):\n${inviteUrl}\nקוד הצטרפות לבניין: ${inviteCode}`;

  const handleCopyInvite = () => {
    navigator.clipboard.writeText(inviteUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleSaveInviteCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "UPDATE_INVITE_CODE", inviteCode }),
    });
    const data = await res.json();
    if (res.ok) {
      setToast(data.message);
      load();
    } else {
      alert(data.error);
    }
  };

  const handleReviewRequest = async (
    requestId: number,
    action: "APPROVE_REQUEST" | "REJECT_REQUEST"
  ) => {
    const rejectionReason =
      action === "REJECT_REQUEST"
        ? window.prompt("סיבת הדחייה (אופציונלי):", "הפרטים לא תואמים לדירה") || ""
        : "";
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, requestId, rejectionReason }),
    });
    const data = await res.json();
    if (res.ok) {
      setToast(data.message);
      load();
    } else {
      alert(data.error || "שגיאה בטיפול בבקשה");
    }
  };

  const handleResetPassword = async (u: UserRow) => {
    const newPassword = window.prompt(
      `הזן סיסמה זמנית חדשה עבור ${u.fullName} (לפחות 6 תווים):`,
      "vaad2026"
    );
    if (!newPassword) return;
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "RESET_PASSWORD",
        userId: u.id,
        newPassword,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setToast(`הסיסמה של ${u.fullName} אופסה ל-${newPassword}`);
    } else {
      alert(data.error);
    }
  };

  const handleToggleActive = async (u: UserRow) => {
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "TOGGLE_ACTIVE", userId: u.id }),
    });
    const data = await res.json();
    if (res.ok) {
      setToast(data.message);
      load();
    } else {
      alert(data.error);
    }
  };

  const handleChangeMyPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      alert("הסיסמאות החדשות אינן תואמות");
      return;
    }
    setSavingPwd(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: pwdForm.currentPassword,
          newPassword: pwdForm.newPassword,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setPwdForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
        setToast(data.message);
      } else {
        alert(data.error);
      }
    } finally {
      setSavingPwd(false);
    }
  };

  const pendingRequests = requests.filter((r) => r.status === "PENDING");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          הזמנת דיירים, אישורי הרשמה ואבטחת גישה
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          שליחת קישור הצטרפות לשוכרים ולבעלי הדירות, אישור מצטרפים חדשים ושמירה מלאה על הרשאות ניהול הכספים
        </p>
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

      {/* Invite Link & WhatsApp Sharing Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 card p-5 space-y-4 border-brand-200/80 bg-gradient-to-l from-brand-50/60 via-white to-white">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <ShieldCheck className="h-5 w-5 text-brand-600" />
            קישור הצטרפות וקוד בניין לשליחה לשוכרים ולבעלי הדירות
          </div>

          <div className="rounded-xl bg-white border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2">
            <code className="text-xs text-brand-700 font-semibold break-all" dir="ltr">
              {inviteUrl}
            </code>
            <button
              type="button"
              onClick={handleCopyInvite}
              className="btn-secondary py-1.5 px-3 text-xs shrink-0"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  הועתק!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  העתק קישור
                </>
              )}
            </button>
          </div>

          <form onSubmit={handleSaveInviteCode} className="flex flex-wrap items-end gap-2">
            <div>
              <label className="label-text">קוד הצטרפות לבניין</label>
              <input
                dir="ltr"
                className="input-field w-40 font-bold uppercase text-center"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
              />
            </div>
            <button type="submit" className="btn-secondary text-xs py-2.5">
              עדכן קוד בניין
            </button>
          </form>

          <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
            <a
              href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                inviteWhatsAppMessage("RESIDENTS")
              )}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition"
            >
              <MessageCircle className="h-4 w-4" />
              שלח הזמנה לקבוצת הדיירים / שוכרים בוואטסאפ
            </a>
            <a
              href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                inviteWhatsAppMessage("OWNERS")
              )}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 transition"
            >
              <MessageCircle className="h-4 w-4" />
              שלח הזמנה לקבוצת בעלי הדירות בוואטסאפ
            </a>
          </div>
        </div>

        {/* Change Admin Password Card */}
        <div className="card p-5 space-y-3 border-amber-200/80">
          <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
            <Lock className="h-4 w-4 text-amber-600" />
            החלפת סיסמת מנהל הוועד
          </div>
          <p className="text-[11px] text-slate-500">
            לפני שיתוף האפליקציה עם הדיירים, מומלץ להחליף את סיסמת מנהל הוועד מ-123456 לסיסמה אישית חזקה.
          </p>
          <form onSubmit={handleChangeMyPassword} className="space-y-2.5">
            <input
              type="password"
              required
              placeholder="סיסמה נוכחית"
              className="input-field py-2 text-xs"
              value={pwdForm.currentPassword}
              onChange={(e) =>
                setPwdForm({ ...pwdForm, currentPassword: e.target.value })
              }
            />
            <input
              type="password"
              required
              minLength={6}
              placeholder="סיסמה חדשה (6+ תווים)"
              className="input-field py-2 text-xs"
              value={pwdForm.newPassword}
              onChange={(e) =>
                setPwdForm({ ...pwdForm, newPassword: e.target.value })
              }
            />
            <input
              type="password"
              required
              minLength={6}
              placeholder="אימות סיסמה חדשה"
              className="input-field py-2 text-xs"
              value={pwdForm.confirmPassword}
              onChange={(e) =>
                setPwdForm({ ...pwdForm, confirmPassword: e.target.value })
              }
            />
            <button
              type="submit"
              disabled={savingPwd}
              className="btn-primary w-full py-2 text-xs"
            >
              {savingPwd ? "מעדכן..." : "עדכן סיסמת מנהל"}
            </button>
          </form>
        </div>
      </div>

      {/* Pending Registration Approvals */}
      <div className="card p-5 space-y-3 border-amber-200/90">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-amber-600" />
            בקשות הצטרפות ממתינות לאישור ({pendingRequests.length})
          </h2>
          <span className="text-xs text-slate-500">
            אף דייר לא מקבל גישה לפני אישור שלך
          </span>
        </div>

        {pendingRequests.length === 0 ? (
          <p className="text-xs text-slate-400 py-3">
            אין כרגע בקשות הצטרפות חדשות הממתינות לאישור. ברגע שדייר יירשם דרך קישור ההזמנה, בקשתו תופיע כאן.
          </p>
        ) : (
          <div className="space-y-2.5">
            {pendingRequests.map((r) => (
              <div
                key={r.id}
                className="rounded-xl bg-amber-50/60 border border-amber-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
              >
                <div className="space-y-1 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-slate-900 text-sm">
                      {r.fullName}
                    </span>
                    <span className="rounded-md bg-white border border-slate-200 px-2 py-0.5 font-bold">
                      דירה {r.apartmentNumber}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 font-bold ${
                        r.role === "OWNER"
                          ? "bg-indigo-100 text-indigo-800"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {ROLE_LABELS[r.role]}
                    </span>
                  </div>
                  <div className="text-slate-600">
                    טלפון: {r.phone} • אימייל: {r.email}
                    {r.leaseStart &&
                      ` • חוזה: ${formatDate(r.leaseStart)} – ${formatDate(r.leaseEnd)}`}
                    {r.alternativeAddress && ` • כתובת: ${r.alternativeAddress}`}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleReviewRequest(r.id, "APPROVE_REQUEST")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <Check className="h-4 w-4" />
                    אשר והפעל חשבון
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReviewRequest(r.id, "REJECT_REQUEST")}
                    className="inline-flex items-center gap-1 rounded-xl bg-white border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    <XCircle className="h-4 w-4" />
                    דחה
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* All Users Table */}
      <div className="card overflow-hidden">
        <div className="bg-slate-50 border-b border-slate-200 px-5 py-3.5 flex items-center justify-between">
          <div className="font-bold text-slate-900 text-sm flex items-center gap-2">
            <Users className="h-4 w-4 text-brand-600" />
            משתמשים רשומים והרשאות במערכת ({users.length})
          </div>
          <span className="text-[11px] text-slate-500">
            ניהול כספים: מנהל ועד בלבד
          </span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">טוען משתמשים...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead className="bg-slate-50/70 border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-3 px-4">שם מלא</th>
                  <th className="py-3 px-4">דירה</th>
                  <th className="py-3 px-4">הרשאה</th>
                  <th className="py-3 px-4">אימייל לכניסה</th>
                  <th className="py-3 px-4">טלפון</th>
                  <th className="py-3 px-4">סטטוס</th>
                  <th className="py-3 px-4">פעולות</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4 font-bold text-slate-900">
                      {u.fullName}
                    </td>
                    <td className="py-3 px-4">
                      {u.apartmentNumber ? `דירה ${u.apartmentNumber}` : "—"}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                          u.role === "ADMIN"
                            ? "bg-brand-100 text-brand-800"
                            : u.role === "OWNER"
                            ? "bg-indigo-100 text-indigo-800"
                            : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {ROLE_LABELS[u.role]}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600" dir="ltr">
                      {u.email}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{u.phone || "—"}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          u.isActive
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {u.isActive ? "פעיל" : "מושבת"}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleResetPassword(u)}
                          className="inline-flex items-center gap-1 text-brand-600 font-semibold hover:underline"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          אפס סיסמה
                        </button>
                        {u.phone && (
                          <a
                            href={buildWhatsAppLink(
                              u.phone,
                              `שלום ${u.fullName},\nפרטי ההתחברות שלך לאפליקציית ${buildingName}:\nכתובת: ${origin}/login\nאימייל: ${u.email}\n(במידה וטרם הגדרת סיסמה אישית, ניתן להירשם דרך ${inviteUrl})`
                            )}
                            target="_blank"
                            rel="noreferrer"
                            className="text-emerald-600 hover:underline font-semibold"
                          >
                            וואטסאפ
                          </a>
                        )}
                        {u.id !== user.id && (
                          <button
                            type="button"
                            onClick={() => handleToggleActive(u)}
                            className="text-slate-500 hover:text-rose-600"
                            title={u.isActive ? "השבת משתמש" : "הפעל משתמש"}
                          >
                            <UserX className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default function UsersPage() {
  return (
    <AuthenticatedPage>
      {({ user }) => <UsersManagementContent user={user} />}
    </AuthenticatedPage>
  );
}
