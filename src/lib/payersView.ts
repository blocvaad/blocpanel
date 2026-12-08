// src/lib/payersView.ts — bloc PAY-HYP-2b (החלטות 1113–1114): התצוגה של "משלמים והחזרים". טהור (גם הטסטים מייבאים מכאן).
// המספרים מגיעים מ-bloc (lib/billing/proration): כאן רק מנסחים — מה נוצל, כמה מגיע, ומה קורה כשרושמים החזר.
import type { PayerDue, PayerOrder, PayerOwnerType, PayerRow } from "./blocRead";

/** ₪ מאגורות: "₪119", "₪47.60". */
export function ils(agorot: number): string {
  const v = agorot / 100;
  return `₪${Number.isInteger(v) ? v.toLocaleString("he-IL") : v.toLocaleString("he-IL", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export const OWNER_LABEL: Record<PayerOwnerType, string> = { building: "בניין", management_company: "חברת ניהול", supplier: "ספק", user: "משתמש (הקפצה)" };

export const fmtDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString("he-IL", { timeZone: "Asia/Jerusalem", day: "2-digit", month: "2-digit", year: "numeric" }) : "—";

/** מה נוצל, במילים. */
export function usageText(due: PayerDue): string {
  if (due.reason === "unknown") return "לא ידוע מה התשלום כיסה";
  if (due.reason === "not_applied") return "התשלום לא הוחל — לא נוצל ממנו כלום";
  if (due.reason === "refunded") return "הוחזר";
  if (due.reason === "expired") return "פג תוקף";
  if (due.used === null || due.total === null) return "—";
  const n = (x: number) => x.toLocaleString("he-IL");
  if (due.unit === "days") return `נוצלו ${n(due.used)} מתוך ${n(due.total)} ימים`;
  if (due.unit === "units") return `נוצלו ${n(due.used)} מתוך ${n(due.total)} יחידות`;
  if (due.reason === "ended") return "ההקפצה הסתיימה";
  return `נשארו ${n(Math.max(0, due.total - due.used))} מתוך ${n(due.total)} שעות`;
}

/** כמה מהתשלום נוצל — לפס (0–100). null — לא ידוע. */
export function usedPct(due: PayerDue): number | null {
  if (due.reason === "not_applied") return 0;
  if (due.used === null || due.total === null || due.total <= 0) return due.reason === "refunded" || due.reason === "expired" ? 100 : null;
  return Math.max(0, Math.min(100, Math.round((due.used / due.total) * 100)));
}

/** "מגיע עכשיו": סכום, "לא ידוע" (אי אפשר לחשב), או "—" (אין מה להחזיר). */
export function dueText(due: PayerDue): string {
  if (due.dueAgorot === null) return "לא ידוע";
  return due.dueAgorot > 0 ? ils(due.dueAgorot) : "—";
}

/** "מגיע עכשיו" של משלם: סכום; "לפחות" כשחלק לא ידוע (תשלום שלא ידוע מה כיסה, או חלק שלא נטען); "לא ידוע" כשאין אף סכום ידוע. */
export function payerDueText(p: Pick<PayerRow, "dueAgorot" | "dueUnknown">): string {
  if (p.dueUnknown) return p.dueAgorot > 0 ? `לפחות ${ils(p.dueAgorot)}` : "לא ידוע";
  return p.dueAgorot > 0 ? ils(p.dueAgorot) : "—";
}

/** הסכום של כל הרשימה (מה שמגיע אם מחזירים לכולם עכשיו) — באותם כללים: חלק לא ידוע → "לפחות". */
export function totalDueText(rows: Pick<PayerRow, "dueAgorot" | "dueUnknown">[]): string {
  return payerDueText({ dueAgorot: rows.reduce((s, r) => s + r.dueAgorot, 0), dueUnknown: rows.some((r) => r.dueUnknown) });
}

/** מה ההחזר מסיים, לפי סוג התשלום — הבחירה "end" בטופס. */
export function endLabel(kind: PayerOrder["kind"]): string {
  if (kind === "ai_topup") return "להוריד את היחידות שלא נוצלו";
  if (kind === "boost") return "לעצור את ההקפצה";
  return "לסיים את המנוי עכשיו";
}
export const KEEP_LABEL = "רק לרשום (החזר של רצון טוב, בלי לסיים)";

/** אפשר לסיים את מה שהוחזר? מנוי — רק תשלום שעוד מכסה את היום (כמו ב-bloc: not_current); AI / הקפצה — כשעוד יש מה לסיים.
 *  תשלום שלא הוחל — אף פעם (bloc: not_applied; לסיים היה מסיים את המנוי שהמשלם עדיין מחזיק). */
export function canEnd(o: PayerOrder, now: Date = new Date()): boolean {
  if (o.due.reason === "not_applied") return false;
  if (o.kind === "subscription" || o.kind === "renewal") return !!o.coversUntil && Date.parse(o.coversUntil) > now.getTime();
  return o.due.reason === null;
}

/** כמה עוד אפשר להחזיר על התשלום הזה (מה ששולם פחות מה שהוחזר). */
export const refundableAgorot = (o: PayerOrder) => Math.max(0, o.amountAgorot - o.refunds.reduce((s, r) => s + r.amountAgorot, 0));

/** סכום מהשדה ("47.6", "47.60", "₪47") → אגורות; null — לא תקין. */
export function parseAmount(v: string): number | null {
  const t = v.replace(/[₪,\s]/g, "");
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(t)) return null;
  const a = Math.round(Number(t) * 100);
  return a > 0 ? a : null;
}

/** הבדיקה של טופס ההחזר (לפני ששולחים ל-bloc, שבודק שוב): סכום תקין שלא עולה על מה שנשאר, מספר החזר, ותיעוד של 10 תווים. */
export function refundFormCheck(v: { amount: string; hypRef: string; note: string; maxAgorot: number; busy?: boolean }): {
  agorot: number | null; amountError: string | null; refError: string | null; ready: boolean;
} {
  const agorot = parseAmount(v.amount);
  const amountError = v.amount && agorot === null ? "סכום לא תקין"
    : agorot !== null && agorot > v.maxAgorot ? `לא יותר מ-${ils(v.maxAgorot)} (מה שנשאר להחזיר)` : null;
  const refError = v.hypRef && !/^[0-9A-Za-z-]{1,40}$/.test(v.hypRef.trim()) ? "ספרות ואותיות לועזיות בלבד" : null;
  const ready = agorot !== null && !amountError && !!v.hypRef.trim() && !refError && v.note.trim().length >= 10 && !v.busy;
  return { agorot, amountError, refError, ready };
}

/** הסכום שהטופס נפתח עליו: מה שמגיע (כשידוע וחיובי), אחרת ריק. */
export const defaultAmount = (o: PayerOrder) => (o.due.dueAgorot && o.due.dueAgorot > 0 ? (o.due.dueAgorot / 100).toFixed(2) : "");

/** השורה של המנוי החי. */
export function liveText(p: PayerRow): string | null {
  if (!p.live) return null;
  const st: Record<string, string> = { active: "פעיל", trialing: "ממתין לחיוב", past_due: "בפיגור", cancel_pending: "בוטל, עד סוף התקופה", comp: "ללא תשלום" };
  return `${p.live.plan} · ${st[p.live.status] ?? p.live.status}${p.live.until ? ` · עד ${fmtDate(p.live.until)}` : ""}`;
}

/** סינון הרשימה לפי שם (חלק מהשם, בלי רגישות לרווחים). */
export function filterPayers(rows: PayerRow[], q: string): PayerRow[] {
  const t = q.trim();
  if (!t) return rows;
  return rows.filter((r) => (r.name ?? "").includes(t) || r.ownerId.startsWith(t.toLowerCase()));
}

export const FAILED_TEXT: Record<string, string> = {
  refunds: "ההחזרים שנרשמו", subscriptions: "המנויים", ai_topups: "חבילות ה-AI", boosts: "ההקפצות", names: "השמות", live: "המנוי החי", card: "הכרטיס השמור",
};
