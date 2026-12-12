// src/lib/notifications.ts, panel 66 (הבעלים 12/12 21:46: "את כפתור ההתראות הראשי תשדרג אותו משמעותית ... התראות לכל מה שחשוב
// לקבל עליהם מכל הפלטפורמות, ושייפתח במסך מלא עם סגירה"). הלוגיקה של מרכז ההתראות, בלי React (נבדקת לבד):
//   • ההתראות השמורות (panel_notifications): לכל סוג פלטפורמה, אייקון ושם;
//   • התורים שמחכים לטיפול בכל הפלטפורמות: מהמונים של המסך החי (bloc) ומהמונים של התפריט; מונה שלא נטען — null, לא 0;
//   • ימים בשעון ישראל (היום, אתמול, השבוע, קודם), לא "עכשיו פחות 24 שעות".

export type Platform = "tenants" | "companies" | "suppliers" | "money" | "system";

export const PLATFORM_LABEL: Record<Platform, string> = {
  tenants: "דיירים וועד", companies: "חברות ניהול", suppliers: "ספקים", money: "כסף", system: "מערכת",
};

export type NotifKind = { platform: Platform; icon: string; label: string; urgent?: boolean };

/** כל סוג של התראה שמורה: לאיזו פלטפורמה, איזה אייקון (שם ב-components/icons) ומה הוא. */
export const NOTIF_KIND: Record<string, NotifKind> = {
  payment: { platform: "money", icon: "CreditCard", label: "תשלום" },
  ticket: { platform: "tenants", icon: "Wrench", label: "תקלה" },
  announcement: { platform: "tenants", icon: "Megaphone", label: "הודעה" },
  maintenance: { platform: "tenants", icon: "Settings", label: "תחזוקה" },
  dm_report: { platform: "tenants", icon: "ChatLock", label: "דיווח על הודעה פרטית", urgent: true },
  story_report: { platform: "tenants", icon: "Story", label: "דיווח על סטורי" },
  content_report: { platform: "tenants", icon: "Flag", label: "דיווח על תוכן" },
  review_report: { platform: "suppliers", icon: "StarReview", label: "דיווח על ביקורת לספק" },
  committee_succession_requested: { platform: "tenants", icon: "UserCheck", label: "בקשה להחליף ועד" },
  committee_succession_disputed: { platform: "tenants", icon: "UserCheck", label: "מחלוקת על החלפת ועד", urgent: true },
  committee_recurring_not_stopped: { platform: "money", icon: "ShieldShekel", label: "הוראת קבע שלא נעצרה", urgent: true },
  committee_recurring_unknown: { platform: "money", icon: "ShieldAlert", label: "הוראת קבע במצב לא ידוע" },
};
const OTHER: NotifKind = { platform: "system", icon: "Bell", label: "התראה" };
const own = <T,>(o: Record<string, T>, k: string | null | undefined): T | undefined =>
  (k && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);

/** הסוג של התראה שמורה. סוג לא מוכר (או שם כמו "constructor") — "התראה" של מערכת. */
export function kindOf(type: string | null | undefined): NotifKind {
  return own(NOTIF_KIND, type) ?? OTHER;
}

/** אירוע מהמסך החי (lib/liveEvents): פלטפורמה ואייקון. */
export const EVENT_KIND: Record<string, NotifKind> = {
  new_tenant: { platform: "tenants", icon: "Users", label: "דייר חדש" },
  urgent_ticket: { platform: "tenants", icon: "Wrench", label: "תקלה דחופה", urgent: true },
  new_ticket: { platform: "tenants", icon: "Wrench", label: "תקלה חדשה" },
  declined_payment: { platform: "money", icon: "CreditCard", label: "סליקה נדחתה" },
  webhook_error: { platform: "money", icon: "Plug", label: "webhook תשלומים" },
};

/** הסוג של אירוע מהמסך החי; לא מוכר — undefined. */
export function eventKind(type: string | null | undefined): NotifKind | undefined {
  return own(EVENT_KIND, type);
}

/** קישור של התראה נפתח רק בתוך הפאנל: נתיב שמתחיל ב-"/" (לא "//" ולא "/\\"). כל דבר אחר — לא נפתח. */
export function internalHref(link: string | null | undefined): string | null {
  return typeof link === "string" && /^\/(?![/\\])/.test(link) && !/[\u0000-\u001f]/.test(link) ? link : null;
}

export type QueueKey = "tenants" | "tickets" | "reports" | "suppliers" | "companies" | "links" | "leads" | "feedback" | "money";
export type Queue = { key: QueueKey; label: string; count: number | null; href: string; platform: Platform; icon: string };

/** המונים שהמרכז קורא: המסך החי (bloc) והתפריט. undefined — המונה לא חלק מהקריאה; null — לא נטען. */
export type QueueInput = {
  live?: { pending_approvals: number | null; open_tickets: number | null; pending_reports: number | null; supplier_queue: number | null } | null;
  nav?: { companies?: number | null; links?: number | null; leads?: number | null; feedback?: number | null } | null;
  /** בדיקות בקרת הכסף שיש בהן משהו (null — לא נקרא; undefined — אין הרשאה, לא מוצג). */
  money?: number | null;
};

/** התורים שמחכים לטיפול, בכל הפלטפורמות. קריאה שנכשלה כולה (live / nav = null) — כל המונים שלה null. */
export function buildQueues(i: QueueInput): Queue[] {
  const live = i.live === undefined ? undefined : i.live;
  const nav = i.nav === undefined ? undefined : i.nav;
  const fromLive = (k: keyof NonNullable<QueueInput["live"]>) => (live === null ? null : live === undefined ? undefined : live[k] ?? null);
  const fromNav = (k: keyof NonNullable<QueueInput["nav"]>) => (nav === null ? null : nav === undefined ? undefined : nav[k] === undefined ? undefined : nav[k] ?? null);
  const all: Array<Omit<Queue, "count"> & { count: number | null | undefined }> = [
    { key: "tenants", label: "דיירים ממתינים לאישור", count: fromLive("pending_approvals"), href: "/tenants", platform: "tenants", icon: "Users" },
    { key: "tickets", label: "תקלות פתוחות", count: fromLive("open_tickets"), href: "/tickets", platform: "tenants", icon: "Wrench" },
    { key: "feedback", label: "משובים חדשים מהבניינים", count: fromNav("feedback"), href: "/feedback", platform: "tenants", icon: "Feedback" },
    { key: "companies", label: "חברות ניהול ממתינות לאישור", count: fromNav("companies"), href: "/management-companies", platform: "companies", icon: "Briefcase" },
    { key: "links", label: "בקשות לנהל בניין בלי ועד", count: fromNav("links"), href: "/management-companies#links", platform: "companies", icon: "Building2" },
    { key: "leads", label: "פניות חדשות של חברות ניהול", count: fromNav("leads"), href: "/management-companies", platform: "companies", icon: "Mail" },
    { key: "suppliers", label: "ספקים ממתינים לאימות", count: fromLive("supplier_queue"), href: "/suppliers", platform: "suppliers", icon: "BadgeCheck" },
    { key: "reports", label: "דיווחי תשלום ממתינים לוועד", count: fromLive("pending_reports"), href: "/debt", platform: "money", icon: "Receipt" },
    { key: "money", label: "בדיקות פתוחות בבקרת הכסף", count: i.money, href: "/money", platform: "money", icon: "ShieldShekel" },
  ];
  return all.filter((q): q is Queue => q.count !== undefined);
}

/** תורים שיש בהם משהו (קודם), ומה לא נטען (בשם). */
export function openQueues(qs: Queue[]): { open: Queue[]; missing: string[]; waiting: number } {
  const open = qs.filter((q) => (q.count ?? 0) > 0);
  return { open, missing: qs.filter((q) => q.count === null).map((q) => q.label), waiting: open.reduce((s, q) => s + (q.count ?? 0), 0) };
}

/** מפתח של יום בשעון ישראל: YYYY-MM-DD. */
export function ilDayKey(t: number): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(t));
}
const shiftDay = (key: string, days: number) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days, 12)).toISOString().slice(0, 10);
};

export type DayBucket = "today" | "yesterday" | "week" | "older";
export const BUCKET_LABEL: Record<DayBucket, string> = { today: "היום", yesterday: "אתמול", week: "השבוע", older: "קודם" };

/** לאיזה יום שייכת התראה, לפי הלוח בישראל. */
export function dayBucket(iso: string, now: number = Date.now()): DayBucket {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "older";
  const today = ilDayKey(now), day = ilDayKey(t);
  if (day >= today) return "today";
  if (day === shiftDay(today, -1)) return "yesterday";
  if (day >= shiftDay(today, -6)) return "week";
  return "older";
}

/** המשפט של הראש: כמה חדשות, וכמה מחכה לטיפול. "שום תור לא מחכה" נאמר רק כשכל התורים נטענו (כשל או טעינה — לא "אין"). */
export function centerHeadline(unread: number, queues: { open: number; missing: number; loaded: boolean }): { title: string; sub: string } {
  const title = unread === 0 ? "אין התראות חדשות" : unread === 1 ? "התראה חדשה אחת" : `${unread.toLocaleString("he-IL")} התראות חדשות`;
  const { open, missing, loaded } = queues;
  const sub = !loaded ? "בודק מה מחכה לטיפול…"
    : open > 0 ? `${open === 1 ? "תור אחד מחכה" : `${open} תורים מחכים`} לטיפול.${missing > 0 ? " חלק מהתורים לא נטענו." : ""}`
    : missing > 0 ? "התורים לא נטענו כרגע, ולכן לא ידוע אם משהו מחכה."
    : "שום תור לא מחכה לטיפול כרגע.";
  return { title, sub };
}
