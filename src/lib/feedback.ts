// src/lib/feedback.ts — bloc LAUNCH-2 (שלב 11, החלטה 775): תיבת המשוב בפאנל — הטיפוסים, התוויות והסכמה של הפעולות.
//
// המשוב נכתב באפליקציה ("משוב על bloc" בהגדרות של דייר, ועד, חברת ניהול וספק — bloc api/feedback) ונקרא כאן דרך panel-db, בלי
// מי שלח: התפקיד, הבניין, הדירוג, המילים והגרסה (bloc 263; user_id לא ברשימת העמודות של הפאנל). לצוות — סטטוס (חדש / נקרא /
// טופל) והערה; כל שינוי ביומן הפעולות של הפאנל. חשבון שנמחק — המשוב נשאר בלי קישור אליו.
import { z } from "zod";

export type FeedbackStatus = "new" | "read" | "done";
export type FeedbackRole = "tenant" | "admin" | "management" | "supplier" | "other";

export type FeedbackRow = {
  id: string;
  building_id: string | null;
  role: FeedbackRole;
  rating: number | null;
  message: string | null;
  app_version: string | null;
  status: FeedbackStatus;
  staff_note: string | null;
  handled_at: string | null;
  handled_by_email: string | null;
  created_at: string;
};

/** העמודות שהפאנל קורא (זהה לרשימה של bloc lib/panelDb/policy — בלי user_id). */
export const FEEDBACK_COLS = "id, building_id, role, rating, message, app_version, status, staff_note, handled_at, handled_by_email, created_at";
/** כמה נטענים בכל פעם ("הצגת עוד" מוסיף עוד כמות כזו), ועד כמה. */
export const FEEDBACK_LIST_LIMIT = 300;
export const FEEDBACK_LIST_MAX = 900;
export const FEEDBACK_SUMMARY_DAYS = 30;
export const STAFF_NOTE_MAX = 500;

export type FeedbackBuilding = { id: string; name: string | null; city: string | null };
/** 30 ימי לוח בישראל (כולל היום), מספירות במסד — מדויק, לא מתוך מה שנטען (review #4). */
export type FeedbackSummary = { days: number; count: number; avg: number | null; dist: [number, number, number, number, number]; words: number };

/** התצוגות של התיבה — כל אחת מסוננת במסד (applyFilter), עם ספירה מדויקת משלה. */
export type FeedbackFilter = "open" | "new" | "low" | "words" | "done" | "all";
export const FEEDBACK_FILTERS: Array<{ key: FeedbackFilter; label: string }> = [
  { key: "open", label: "פתוחים" },
  { key: "new", label: "חדשים" },
  { key: "low", label: "דירוג נמוך" },
  { key: "words", label: "עם מילים" },
  { key: "done", label: "טופלו" },
  { key: "all", label: "הכל" },
];

export type FeedbackResponse = {
  /** התצוגה שהרשימה שייכת לה. */
  view: FeedbackFilter;
  /** כמה ביקשו (300 / 600 / 900). */
  size: number;
  /** האחרונים בתצוגה, מהחדש לישן. null — לא נטען. */
  rows: FeedbackRow[] | null;
  /** שמות הבניינים של השורות. null — השמות לא נטענו ("שם הבניין לא נטען", לא "בניין"). */
  buildings: Record<string, FeedbackBuilding> | null;
  /** כמה בכל תצוגה — ספירה במסד. null — לא נטען. */
  counts: Record<FeedbackFilter, number | null>;
  summary: FeedbackSummary | null;
  canManage: boolean;
  error: string | null;
};

export const ROLE_LABEL: Record<FeedbackRole, string> = {
  tenant: "דייר/ת", admin: "ועד הבית", management: "חברת ניהול", supplier: "ספק", other: "משתמש/ת",
};
export const STATUS_LABEL: Record<FeedbackStatus, string> = { new: "חדש", read: "נקרא", done: "טופל" };
export const STATUS_BADGE: Record<FeedbackStatus, string> = { new: "badge-blue", read: "badge-muted", done: "badge-green" };

/** אותם חמישה פרצופים כמו באפליקציה (bloc lib/feedback RATING_FACES). */
export const FACES: Record<1 | 2 | 3 | 4 | 5, { emoji: string; label: string }> = {
  1: { emoji: "😣", label: "גרוע" },
  2: { emoji: "🙁", label: "לא טוב" },
  3: { emoji: "😐", label: "בסדר" },
  4: { emoji: "🙂", label: "טוב" },
  5: { emoji: "😄", label: "מעולה" },
};
export function face(rating: number | null | undefined): { emoji: string; label: string } | null {
  return rating && rating >= 1 && rating <= 5 ? FACES[rating as 1 | 2 | 3 | 4 | 5] : null;
}

/** התצוגה מהכתובת (?view=); כל דבר אחר — "פתוחים". */
export function parseFilter(v: string | null | undefined): FeedbackFilter {
  return FEEDBACK_FILTERS.some((f) => f.key === v) ? (v as FeedbackFilter) : "open";
}

/** כמה לטעון (?size=): כפולה של 300, בין 300 ל-900. */
export function parseSize(v: string | null | undefined): number {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= FEEDBACK_LIST_LIMIT) return FEEDBACK_LIST_LIMIT;
  return Math.min(FEEDBACK_LIST_MAX, Math.ceil(n / FEEDBACK_LIST_LIMIT) * FEEDBACK_LIST_LIMIT);
}

/** המשמעות של כל תצוגה על שורה אחת — אותה משמעות כמו applyFilter במסד (הבדיקות מצמידות את שתיהן). */
export function matchesFilter(r: FeedbackRow, f: FeedbackFilter): boolean {
  switch (f) {
    case "open": return r.status !== "done";
    case "new": return r.status === "new";
    case "done": return r.status === "done";
    case "low": return r.rating !== null && r.rating <= 2;
    case "words": return !!r.message;
    default: return true;
  }
}

type Filterable<Q> = {
  eq(col: string, val: unknown): Q;
  neq(col: string, val: unknown): Q;
  lte(col: string, val: unknown): Q;
  not(col: string, op: string, val: unknown): Q;
};
/** הסינון של תצוגה בשאילתה (panel-db): הרשימה והספירה של כל תצוגה — במסד, לא מתוך מה שנטען (review #4). */
export function applyFilter<Q extends Filterable<Q>>(q: Q, f: FeedbackFilter): Q {
  switch (f) {
    case "open": return q.neq("status", "done");
    case "new": return q.eq("status", "new");
    case "done": return q.eq("status", "done");
    case "low": return q.lte("rating", 2);
    case "words": return q.not("message", "is", null);
    default: return q;
  }
}

/** הסיכום מהספירות: כמה, ממוצע (עשירית, רק מי שדירג), ההתפלגות לפי פרצוף, וכמה עם מילים. */
export function summaryFromCounts(days: number, count: number, dist: [number, number, number, number, number], words: number): FeedbackSummary {
  const rated = dist.reduce((a, n) => a + n, 0);
  const sum = dist.reduce((a, n, i) => a + n * (i + 1), 0);
  return { days, count, avg: rated ? Math.round((sum / rated) * 10) / 10 : null, dist, words };
}

const Id = z.string().uuid("מזהה לא תקין");
export const feedbackActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("status"), id: Id, status: z.enum(["new", "read", "done"]) }),
  z.object({ action: z.literal("note"), id: Id, note: z.string().trim().max(STAFF_NOTE_MAX, `עד ${STAFF_NOTE_MAX} תווים`) }),
]);
export type FeedbackAction = z.infer<typeof feedbackActionSchema>;
