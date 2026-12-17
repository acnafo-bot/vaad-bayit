"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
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

  const logoSrc =
    building.logoDataUrl && !building.logoDataUrl.startsWith("data:image/svg+xml")
      ? building.logoDataUrl
      : "/building-logo.jpg";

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
      ? "bg-gold-500/20 text-gold-200 border-gold-400/40"
      : user.role === "OWNER"
      ? "bg-sky-500/20 text-sky-200 border-sky-400/35"
      : "bg-emerald-500/20 text-emerald-200 border-emerald-400/35";

  const sidebarContent = (
    <div className="sidebar-3d flex h-full flex-col lg:rounded-[26px] overflow-hidden text-white">
      {/* Brand / Building header */}
      <div className="flex items-center justify-between gap-2 px-5 py-5 border-b border-gold-400/20">
        <div className="flex items-center gap-3 min-w-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={logoSrc}
            alt={building.name}
            className="h-12 w-12 rounded-full object-cover shadow-lg ring-2 ring-gold-400/80 shrink-0"
          />
          <div className="min-w-0">
            <div className="truncate font-extrabold text-white text-base leading-tight">
              {building.name}
            </div>
            <div className="truncate text-[11px] text-gold-200/90 mt-0.5 font-medium">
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
            className="rounded-xl p-1.5 text-gold-200/75 hover:bg-white/10 hover:text-gold-200 transition shrink-0"
          >
            <Pencil className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5">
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
              className={`flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-sm transition ${
                active
                  ? "text-white font-bold shadow-lg"
                  : "text-[#c5d7d4] font-medium hover:bg-white/8 hover:text-white"
              }`}
              style={
                active
                  ? {
                      background:
                        "linear-gradient(180deg, #70973b 0%, #4b6d22 100%)",
                      boxShadow:
                        "0 8px 18px -4px rgba(10, 22, 10, 0.45), inset 0 1.5px 1.5px rgba(217, 242, 173, 0.5), inset 0 -2px 2px rgba(28, 46, 10, 0.45)",
                    }
                  : undefined
              }
            >
              <div className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? "text-gold-200" : "text-[#88a8a3]"
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </div>
              {active && (
                <span className="h-2 w-2 rounded-full bg-gold-300 shrink-0 shadow-sm" />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Mobile App Install (PWA) Helper */}
      <div className="mx-3 mb-3">
        <button
          type="button"
          onClick={() => setShowPwaGuide(true)}
          className="w-full rounded-2xl bg-white/8 border border-gold-400/25 px-3 py-2 text-xs font-semibold text-gold-200 hover:bg-white/14 transition flex items-center justify-center gap-1.5"
        >
          <Smartphone className="h-3.5 w-3.5" />
          התקנה כאפליקציה בנייד (PWA)
        </button>
      </div>

      {/* User Footer */}
      <div className="mx-3 mb-3 rounded-2xl bg-white/8 border border-gold-400/20 p-3.5 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-bold text-white">
            {user.fullName}
          </div>
          <div className="flex items-center gap-1.5 mt-1">
            <span
              className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-[10px] font-bold ${roleBadgeClass}`}
            >
              {ROLE_LABELS[user.role]}
            </span>
            {user.apartmentNumber && (
              <span className="text-[11px] text-[#b4cbc7]">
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
            className="rounded-xl p-2 text-[#b4cbc7] hover:bg-white/12 hover:text-gold-200 transition"
          >
            <KeyRound className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleLogout}
            title="התנתק"
            className="rounded-xl p-2 text-[#b4cbc7] hover:bg-rose-500/20 hover:text-rose-200 transition"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f3eee2]">
      {/* Desktop Floating 3D Obsidian Sidebar (RTL right side) */}
      <aside className="hidden lg:block w-[296px] shrink-0 sticky top-0 h-screen p-4 pl-2">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[84vw] h-full shadow-2xl">
            {sidebarContent}
          </div>
          <div
            className="flex-1 bg-obsidian-950/55 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Luxury Obsidian Top Header */}
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 text-white shadow-lg border-b border-gold-400/25"
          style={{
            background: "linear-gradient(135deg, #162c36 0%, #1d3942 65%, #2b4524 100%)",
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="rounded-xl p-2 text-gold-200 hover:bg-white/10 transition shrink-0"
              aria-label="תפריט"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={logoSrc}
              alt={building.name}
              className="h-9 w-9 rounded-full object-cover ring-2 ring-gold-400/80 shrink-0"
            />
            <div className="min-w-0">
              <div className="truncate font-extrabold text-white text-sm leading-tight">
                {building.name}
              </div>
              <div className="truncate text-[11px] text-gold-200/85">
                {user.fullName} • {ROLE_LABELS[user.role]}
              </div>
            </div>
          </div>
          <span
            className={`rounded-full border px-2.5 py-1 text-[10px] font-bold shrink-0 ${roleBadgeClass}`}
          >
            {user.apartmentNumber ? `דירה ${user.apartmentNumber}` : ROLE_LABELS[user.role]}
          </span>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-7xl w-full mx-auto pb-28 lg:pb-10">
          {children}
        </main>

        {/* Mobile Floating 3D Obsidian Bottom Nav Dock */}
        <div className="lg:hidden fixed bottom-3 inset-x-3 z-30 pointer-events-none">
          <nav
            className="pointer-events-auto grid grid-cols-5 px-2 py-2 rounded-[26px] border border-gold-400/40 shadow-2xl"
            style={{
              background: "linear-gradient(135deg, rgba(22,44,54,0.97) 0%, rgba(28,53,55,0.97) 100%)",
              boxShadow: "0 18px 34px -6px rgba(10, 22, 28, 0.55), inset 0 1px 1px rgba(226, 201, 151, 0.3)",
            }}
          >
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
                  className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-2xl text-[10px] transition ${
                    active
                      ? "bg-brand-600 text-white font-bold shadow-md"
                      : "text-[#b6cbc8] font-medium hover:text-white"
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? "text-gold-200" : ""}`} />
                  <span className="truncate max-w-[60px]">
                    {item.label.split(",")[0].split(" ")[0]}
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Change Password Modal */}
      {showPwdModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian-950/60 backdrop-blur-sm p-4">
          <div className="card w-full max-w-sm overflow-hidden">
            <div className="flex items-center justify-between border-b border-cream-200 px-5 py-4 bg-cream-50">
              <div className="font-extrabold text-obsidian-900 text-sm">החלפת סיסמה אישית</div>
              <button
                type="button"
                onClick={() => setShowPwdModal(false)}
                className="rounded-xl p-1 text-slate-400 hover:bg-cream-200"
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
                <div className="text-xs font-bold text-brand-700">{pwdMsg}</div>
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian-950/60 backdrop-blur-sm p-4">
          <div className="card w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between border-b border-cream-200 px-5 py-4 bg-brand-50">
              <div className="font-extrabold text-brand-950 text-sm flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-brand-600" />
                הוספת האפליקציה למסך הבית בטלפון
              </div>
              <button
                type="button"
                onClick={() => setShowPwaGuide(false)}
                className="rounded-xl p-1 text-slate-500 hover:bg-brand-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs text-slate-600 leading-relaxed">
              <div className="rounded-2xl bg-cream-50 p-3.5 border border-cream-200">
                <div className="font-bold text-obsidian-900 mb-1">באייפון (Safari):</div>
                לחצו על כפתור השיתוף בתחתית המסך (ריבוע עם חץ למעלה) → בחרו{" "}
                <strong>&quot;הוסף למסך הבית&quot; (Add to Home Screen)</strong> → לחצו הוסף.
              </div>
              <div className="rounded-2xl bg-cream-50 p-3.5 border border-cream-200">
                <div className="font-bold text-obsidian-900 mb-1">באנדרואיד (Chrome):</div>
                לחצו על תפריט 3 הנקודות בפינה העליונה → בחרו{" "}
                <strong>&quot;התקן אפליקציה&quot; / &quot;הוסף למסך הבית&quot;</strong>.
              </div>
              <p className="text-[11px] text-slate-400">
                לאחר ההוספה יופיע אייקון אפליקציה מלא על מסך הטלפון שלכם עם פתיחה מהירה במסך מלא.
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
