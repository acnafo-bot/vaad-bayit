"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  LayoutDashboard,
  Users,
  Wallet,
  BookOpenCheck,
  Wrench,
  FileText,
  Megaphone,
  MessageCircle,
  Vote,
  Settings,
  LogOut,
  Menu,
  X,
  Pencil,
  UserPlus,
  KeyRound,
  Smartphone,
} from "lucide-react";
import { BuildingProfile, SessionUser, UserRole } from "@/lib/types";
import { ROLE_LABELS } from "@/lib/format";

interface AppShellProps {
  children: React.ReactNode;
  user: SessionUser;
  building: Pick<BuildingProfile, "name" | "street" | "streetNumber" | "city" | "logoDataUrl">;
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "מסך ראשי", icon: LayoutDashboard, roles: ["ADMIN", "OWNER", "TENANT"] },
  { href: "/apartments", label: "דירות, בעלים ושוכרים", icon: Users, roles: ["ADMIN", "OWNER", "TENANT"] },
  { href: "/finances", label: "גבייה, תשלומים וקבלות", icon: Wallet, roles: ["ADMIN", "OWNER", "TENANT"] },
  { href: "/ledger", label: "ספר תנועות והתאמת בנק", icon: BookOpenCheck, roles: ["ADMIN", "OWNER", "TENANT"] },
  { href: "/maintenance", label: "תחזוקה, ספקים ותקלות", icon: Wrench, roles: ["ADMIN", "OWNER", "TENANT"] },
  { href: "/documents", label: "ארכיון מסמכים", icon: FileText, roles: ["ADMIN", "OWNER", "TENANT"] },
  { href: "/notices", label: "לוח מודעות", icon: Megaphone, roles: ["ADMIN", "OWNER", "TENANT"] },
  { href: "/whatsapp", label: "וואטסאפ אישי וקבוצתי", icon: MessageCircle, roles: ["ADMIN"] },
  { href: "/polls", label: "הצבעות בעלי נכסים", icon: Vote, roles: ["ADMIN", "OWNER"] },
  { href: "/users", label: "הזמנות, הרשמות ומשתמשים", icon: UserPlus, roles: ["ADMIN"] },
  { href: "/settings", label: "הגדרות ורוטציית ועד", icon: Settings, roles: ["ADMIN"] },
];

export function AppShell({ children, user, building }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showPwdModal, setShowPwdModal] = useState(false);
  const [showPwaGuide, setShowPwaGuide] = useState(false);
  const [pwdForm, setPwdForm] = useState({ currentPassword: "", newPassword: "" });
  const [pwdMsg, setPwdMsg] = useState("");

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(user.role));

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdMsg("");
    const res = await fetch("/api/auth/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(pwdForm),
    });
    const data = await res.json();
    if (res.ok) {
      setPwdMsg("הסיסמה עודכנה בהצלחה!");
      setPwdForm({ currentPassword: "", newPassword: "" });
      setTimeout(() => {
        setShowPwdModal(false);
        setPwdMsg("");
      }, 1200);
    } else {
      setPwdMsg(data.error || "שגיאה בעדכון הסיסמה");
    }
  };

  const roleBadgeClass =
    user.role === "ADMIN"
      ? "bg-brand-100 text-brand-800 border-brand-200"
      : user.role === "OWNER"
      ? "bg-indigo-100 text-indigo-800 border-indigo-200"
      : "bg-emerald-100 text-emerald-800 border-emerald-200";

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-l border-slate-200/80">
      {/* Brand / Building header */}
      <div className="flex items-center justify-between gap-2 px-5 py-5 border-b border-slate-100">
        <div className="flex items-center gap-3 min-w-0">
          {building.logoDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={building.logoDataUrl}
              alt={building.name}
              className="h-11 w-11 rounded-xl object-cover shadow-sm shrink-0"
            />
          ) : (
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-600 text-white shrink-0">
              <Building2 className="h-6 w-6" />
            </div>
          )}
          <div className="min-w-0">
            <div className="truncate font-bold text-slate-900 text-base leading-tight">
              {building.name}
            </div>
            <div className="truncate text-xs text-slate-500 mt-0.5">
              {building.street} {building.streetNumber}, {building.city}
            </div>
          </div>
        </div>
        {user.role === "ADMIN" && (
          <button
            type="button"
            onClick={() => {
              if (pathname === "/settings") {
                const el = document.getElementById("building-name-input");
                if (el) {
                  el.scrollIntoView({ behavior: "smooth", block: "center" });
                  el.focus();
                }
              } else {
                router.push("/settings#building-details");
              }
            }}
            title="עדכון כתובת ופרטי הבית המשותף"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-600 transition shrink-0"
          >
            <Pencil className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                active
                  ? "bg-brand-50 text-brand-700 font-semibold shadow-sm ring-1 ring-brand-200/70"
                  : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active ? "text-brand-600" : "text-slate-400"
                }`}
              />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Mobile App Install (PWA) Helper */}
      <div className="mx-3 mb-3">
        <button
          type="button"
          onClick={() => setShowPwaGuide(true)}
          className="w-full rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-brand-50 hover:text-brand-700 hover:border-brand-200 transition flex items-center justify-center gap-1.5"
        >
          <Smartphone className="h-3.5 w-3.5" />
          התקנה כאפליקציה בנייד (PWA)
        </button>
      </div>

      {/* User Footer */}
      <div className="border-t border-slate-100 p-4 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-bold text-slate-800">
            {user.fullName}
          </div>
          <div className="flex items-center gap-1.5 mt-1">
            <span
              className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${roleBadgeClass}`}
            >
              {ROLE_LABELS[user.role]}
            </span>
            {user.apartmentNumber && (
              <span className="text-[11px] text-slate-500">
                דירה {user.apartmentNumber}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowPwdModal(true)}
            title="החלף סיסמה אישית"
            className="rounded-xl p-2 text-slate-400 hover:bg-brand-50 hover:text-brand-600 transition"
          >
            <KeyRound className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleLogout}
            title="התנתק"
            className="rounded-xl p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Desktop Sidebar (RTL right side) */}
      <aside className="hidden lg:block w-72 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[82vw] h-full shadow-2xl">
            {sidebarContent}
          </div>
          <div
            className="flex-1 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Top Bar */}
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between bg-white/95 backdrop-blur border-b border-slate-200 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100"
              aria-label="תפריט"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <div>
              <div className="font-bold text-slate-900 text-sm leading-tight">
                {building.name}
              </div>
              <div className="text-[11px] text-slate-500">
                {user.fullName} • {ROLE_LABELS[user.role]}
              </div>
            </div>
          </div>
          <span
            className={`rounded-lg border px-2 py-1 text-[11px] font-semibold ${roleBadgeClass}`}
          >
            {user.apartmentNumber ? `דירה ${user.apartmentNumber}` : ROLE_LABELS[user.role]}
          </span>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto pb-24 lg:pb-10">
          {children}
        </main>

        {/* Mobile Bottom Quick Bar */}
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 grid grid-cols-5 px-1 py-1.5 shadow-lg">
          {visibleNav.slice(0, 5).map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-0.5 py-1 rounded-lg text-[10px] font-medium ${
                  active ? "text-brand-600 font-bold" : "text-slate-500"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="truncate max-w-[64px]">
                  {item.label.split(",")[0].split(" ")[0]}
                </span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Change Password Modal */}
      {showPwdModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 bg-slate-50">
              <div className="font-bold text-slate-900 text-sm">החלפת סיסמה אישית</div>
              <button
                type="button"
                onClick={() => setShowPwdModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleChangePassword} className="p-5 space-y-3">
              <div>
                <label className="label-text">סיסמה נוכחית</label>
                <input
                  type="password"
                  required
                  className="input-field"
                  value={pwdForm.currentPassword}
                  onChange={(e) =>
                    setPwdForm({ ...pwdForm, currentPassword: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="label-text">סיסמה חדשה (לפחות 6 תווים)</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  className="input-field"
                  value={pwdForm.newPassword}
                  onChange={(e) =>
                    setPwdForm({ ...pwdForm, newPassword: e.target.value })
                  }
                />
              </div>
              {pwdMsg && (
                <div className="text-xs font-semibold text-brand-700">{pwdMsg}</div>
              )}
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowPwdModal(false)}
                  className="btn-secondary text-xs"
                >
                  ביטול
                </button>
                <button type="submit" className="btn-primary text-xs">
                  עדכן סיסמה
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PWA Install Guide Modal */}
      {showPwaGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 bg-brand-50">
              <div className="font-bold text-brand-950 text-sm flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-brand-600" />
                הוספת האפליקציה למסך הבית בטלפון
              </div>
              <button
                type="button"
                onClick={() => setShowPwaGuide(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-brand-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs text-slate-600 leading-relaxed">
              <div className="rounded-xl bg-slate-50 p-3 border border-slate-200/70">
                <div className="font-bold text-slate-900 mb-1">באייפון (Safari):</div>
                לחצו על כפתור השיתוף בתחתית המסך (ריבוע עם חץ למעלה) → בחרו{" "}
                <strong>&quot;הוסף למסך הבית&quot; (Add to Home Screen)</strong> → לחצו הוסף.
              </div>
              <div className="rounded-xl bg-slate-50 p-3 border border-slate-200/70">
                <div className="font-bold text-slate-900 mb-1">באנדרואיד (Chrome):</div>
                לחצו על תפריט 3 הנקודות בפינה העליונה → בחרו{" "}
                <strong>&quot;התקן אפליקציה&quot; / &quot;הוסף למסך הבית&quot;</strong>.
              </div>
              <p className="text-[11px] text-slate-400">
                לאחר ההוספה תופיע אייקון אפליקציה מלא על מסך הטלפון שלכם עם פתיחה מהירה במסך מלא.
              </p>
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setShowPwaGuide(false)}
                  className="btn-primary text-xs"
                >
                  הבנתי, תודה
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
