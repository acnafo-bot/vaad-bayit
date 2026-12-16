import { PaymentMethod, TicketStatus, TicketUrgency, UserRole } from "./types";

export const HEBREW_MONTHS = [
  "ינואר",
  "פברואר",
  "מרץ",
  "אפריל",
  "מאי",
  "יוני",
  "יולי",
  "אוגוסט",
  "ספטמבר",
  "אוקטובר",
  "נובמבר",
  "דצמבר",
];

export function formatCurrency(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  return new Intl.NumberFormat("he-IL", {
    style: "currency",
    currency: "ILS",
    maximumFractionDigits: rounded % 1 === 0 ? 0 : 2,
  }).format(rounded);
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

export function formatMonthHebrew(ym: string | null | undefined): string {
  if (!ym) return "";
  const [y, m] = ym.split("-");
  const idx = Number(m) - 1;
  if (idx >= 0 && idx < 12) {
    return `${HEBREW_MONTHS[idx]} ${y}`;
  }
  return ym;
}

export function getCurrentYearMonth(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function addMonths(ym: string, offset: number): string {
  const [y, m] = ym.split("-").map(Number);
  const date = new Date(y, m - 1 + offset, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function daysUntil(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null;
  const target = new Date(dateStr);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  return Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export function buildWhatsAppLink(phone: string, message: string): string {
  let clean = phone.replace(/[^\d]/g, "");
  if (clean.startsWith("0")) {
    clean = "972" + clean.slice(1);
  }
  return `https://wa.me/${clean}?text=${encodeURIComponent(message)}`;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: "מנהל ועד",
  OWNER: "בעל נכס",
  TENANT: "שוכר",
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  BANK_TRANSFER: "העברה בנקאית",
  BIT: "ביט (Bit)",
  PAYBOX: "פייבוקס (PayBox)",
  CHECK: "צ'ק",
  CASH: "מזומן",
  CREDIT_CARD: "אשראי",
};

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  OPEN: "פתוח",
  IN_PROGRESS: "בטיפול",
  RESOLVED: "טופל",
};

export const TICKET_URGENCY_LABELS: Record<TicketUrgency, string> = {
  LOW: "נמוכה",
  MEDIUM: "רגילה",
  HIGH: "גבוהה",
  URGENT: "דחוף",
};

export const OCCUPANCY_LABELS: Record<string, string> = {
  TENANT: "מושכרת לשוכר",
  OWNER_OCCUPIED: "מגורי בעלים",
  VACANT: "דירה ריקה",
};

export const DOCUMENT_CATEGORIES = [
  "פרוטוקולים של אסיפות דיירים",
  "תקנון הבית המשותף",
  "פוליסות ביטוח",
  "אישורי תקינות (מעליות וכיבוי אש)",
  "חוזי ספקים",
  "דוחות כספיים שנתיים",
  "מסמכים כלליים",
];

export const DEFAULT_EXPENSE_CATEGORIES = [
  "ניקיון חדר מדרגות",
  "גינון ופיתוח סביבתי",
  "חשמל ומים ציבוריים",
  "תחזוקת מעלית",
  "ביטוח מבנה וצד ג'",
  "תיקונים, אינסטלציה ושונות",
];
