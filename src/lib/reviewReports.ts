// src/lib/reviewReports.ts — bloc SUPPLIER-3 (SQL 275; החלטות 903–904): בקשות של ספקים לבדוק ביקורת שנכתבה עליהם — הצורות, הבדיקה של
// מה ש-bloc מחזיר, הסינון, הבקשות והמילים. אין כאן קריאה למסד: הכול דרך bloc החתום (/api/internal/review-reports), ורק admin
// וסופר-אדמין (content_reports.read / content_reports.manage — נבדק כאן וגם ב-bloc). הביקורת נשארת מוצגת עד ההחלטה (הבעלים 02/12);
// hide — מוסתרת ולא נספרת בדירוג, והספק ומי שכתב מקבלים הודעה; keep — נשארת, והספק מקבל הודעה. מי כתב — רק שם הבניין / החברה,
// בלי אנשים; מי ביקש — תמיד הספק עצמו.
import { z } from "zod";
import { CONNECTION_CODES } from "@/lib/moneyActions";
import { adsOutcome } from "@/lib/adsActions";

export const RR_REASONS = ["offensive", "false", "not_my_work", "private", "other"] as const;
export type RrReason = typeof RR_REASONS[number];
/** בקול של הצוות (ב-bloc הספק רואה "לא עבדתי עם מי שכתב"). */
export const RR_REASON_LABEL: Record<RrReason, string> = {
  offensive: "פוגענית או גסה", false: "לא נכונה עובדתית", not_my_work: "הספק לא עבד עם מי שכתב", private: "חושפת פרטים אישיים", other: "סיבה אחרת",
};
export type RrStatus = "open" | "kept" | "hidden";
export const RR_STATUS_LABEL: Record<RrStatus, string> = { open: "פתוחה", kept: "נבדקה, נשארת", hidden: "הוסתרה" };
export type RrStatusFilter = "open" | "closed" | "all";
export const RR_NOTE_MAX = 300;

export type RrReview = {
  id: string; rating: number; comment: string | null; updated_at: string | null; hidden: boolean;
  by: { kind: "building" | "company"; name: string };
};
export type RrItem = {
  id: string; status: RrStatus; reason: RrReason; note: string | null; snapshot: string;
  created_at: string; decided_at: string | null; decided_by: string | null; decision_note: string | null;
  supplier: { id: string; name: string };
  /** null — הביקורת נמחקה מאז (הוועד / החברה מחקו אותה); העותק מרגע הבקשה נשאר. */
  review: RrReview | null;
};
export type RrFilter = { status: RrStatusFilter };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Row = Record<string, unknown>;
const obj = (v: unknown): Row | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Row) : null);
const str = (v: unknown): string | null => (typeof v === "string" ? v : null);
const isUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);
const isReason = (v: unknown): v is RrReason => typeof v === "string" && (RR_REASONS as readonly string[]).includes(v);
const STATUSES = new Set(["open", "kept", "hidden"]);

// ── מה ש-bloc מחזיר → רק הצורה הנכונה ─────────────────────────────────────────
function review(v: unknown): RrReview | null {
  const o = obj(v);
  if (!o || !isUuid(o.id)) return null;
  const by = obj(o.by);
  const rating = typeof o.rating === "number" && Number.isFinite(o.rating) ? Math.max(1, Math.min(5, Math.round(o.rating))) : 0;
  if (!rating) return null;
  return {
    id: o.id.toLowerCase(), rating, comment: (str(o.comment) ?? "").slice(0, 1200) || null, updated_at: str(o.updated_at), hidden: o.hidden === true,
    by: { kind: by?.kind === "company" ? "company" : "building", name: (str(by?.name) ?? "").trim().slice(0, 120) || (by?.kind === "company" ? "חברת ניהול" : "בניין") },
  };
}
function item(v: unknown): RrItem | null {
  const o = obj(v);
  if (!o || !isUuid(o.id) || !STATUSES.has(String(o.status))) return null;
  const s = obj(o.supplier);
  if (!s || !isUuid(s.id)) return null;
  return {
    id: o.id.toLowerCase(), status: o.status as RrStatus, reason: isReason(o.reason) ? o.reason : "other",
    note: (str(o.note) ?? "").trim().slice(0, 500) || null, snapshot: (str(o.snapshot) ?? "").slice(0, 1200),
    created_at: str(o.created_at) ?? "", decided_at: str(o.decided_at), decided_by: (str(o.decided_by) ?? "").slice(0, 200) || null,
    decision_note: (str(o.decision_note) ?? "").trim().slice(0, 300) || null,
    supplier: { id: s.id.toLowerCase(), name: (str(s.name) ?? "").trim().slice(0, 120) || "ספק" },
    review: review(o.review),
  };
}

/** תשובת list. null — הצורה לא מוכרת (גרסה אחרת של bloc): "נכשל", לא "אין בקשות". */
export function parseRrList(data: unknown): { items: RrItem[]; openTotal: number | null; truncated: boolean } | null {
  const o = obj(data);
  if (!o || o.ok !== true || !Array.isArray(o.items)) return null;
  return {
    items: o.items.map(item).filter((x): x is RrItem => x !== null),
    openTotal: typeof o.open_total === "number" && Number.isFinite(o.open_total) ? o.open_total : null,
    truncated: o.truncated === true,
  };
}

// ── הסינון ─────────────────────────────────────────────────────────────────────
export function rrFilterOf(sp: Record<string, string | string[] | undefined>): RrFilter {
  const v = sp.status;
  const s = typeof v === "string" ? v : Array.isArray(v) ? v[0] ?? null : null;
  return { status: s === "closed" || s === "all" ? s : "open" };
}
export function rrListBody(f: RrFilter): Record<string, unknown> {
  return { action: "list", status: f.status };
}
export function rrApiUrl(f: RrFilter): string {
  return `/api/review-reports?status=${f.status}`;
}

// ── המילים ─────────────────────────────────────────────────────────────────────
export const RR_RULES_TEXT =
  "הביקורת מוצגת עד ההחלטה כאן. מסתירים רק ביקורת שמפרה את כללי התוכן: פוגענית, חושפת פרטים אישיים, של מי שלא עבד עם הספק, או טענה עובדתית שקרית מובהקת. ביקורת קשה שעומדת בכללים נשארת, והספק יכול להגיב עליה.";
export const RR_EMPTY_TEXT = "אין בקשות פתוחות.";
export const RR_EMPTY_FILTERED_TEXT = "אין בקשות שמתאימות לסינון.";
export const RR_FAILED_TEXT = "טעינת הבקשות נכשלה, וזה לא אומר שאין בקשות. נסו שוב.";
export const RR_SQL_MISSING_TEXT = "הבקשות לבדיקת ביקורת עוד לא הותקנו ב-bloc (SQL 275). אחרי ההתקנה רעננו.";
/** "בניין: השקד 4" (הכוכבים — RrStars במסך, לא כתו). */
export function reviewByText(r: RrReview): string {
  return `${r.by.kind === "company" ? "חברת ניהול" : "בניין"}: ${r.by.name}`;
}
/** הביקורת השתנתה מאז הבקשה (עודכנה / נמחקה) — העותק מרגע הבקשה הוא מה שהספק ראה. */
export function changedSince(i: Pick<RrItem, "review" | "created_at">): "deleted" | "edited" | null {
  if (!i.review) return "deleted";
  const u = i.review.updated_at ? Date.parse(i.review.updated_at) : NaN;
  const c = Date.parse(i.created_at);
  return Number.isFinite(u) && Number.isFinite(c) && u > c ? "edited" : null;
}

// ── הפעולות ───────────────────────────────────────────────────────────────────
const Uuid = z.string().regex(UUID, "מזהה לא תקין");
export const rrActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("hide"), id: Uuid, note: z.string().trim().max(RR_NOTE_MAX, `סיבה: עד ${RR_NOTE_MAX} תווים`).optional() }).strict(),
  z.object({ action: z.literal("keep"), id: Uuid, note: z.string().trim().max(RR_NOTE_MAX, `הערה: עד ${RR_NOTE_MAX} תווים`).optional() }).strict(),
]);
export type RrAction = z.infer<typeof rrActionSchema>;
export const RR_ACTION_AUDIT: Record<RrAction["action"], string> = { hide: "REVIEW_REPORT_HIDE", keep: "REVIEW_REPORT_KEEP" };
export function rrDoneText(action: RrAction["action"]): string {
  return action === "hide"
    ? "הביקורת הוסתרה ולא נספרת בדירוג. הספק ומי שכתב קיבלו הודעה."
    : "הביקורת נשארת. הספק קיבל הודעה שאפשר להגיב עליה.";
}

/** הצלחה רק עם ok === true ו-changed בוליאני. אחרת null = לא ברור. */
export function rrActionAnswer(data: unknown): { changed: boolean } | null {
  const o = obj(data);
  if (!o || o.ok !== true || typeof o.changed !== "boolean") return null;
  return { changed: o.changed };
}

/** כשל מ-bloc → מה שהצוות רואה. בעיות חיבור (כתובת, סוד, Cloudflare) — האבחנה של callBloc כמו שהיא. */
export function rrFailure(r: { status: number; error: string; code?: string }, kind: "read" | "action"): { status: number; code: string; error: string } {
  const code = r.code ?? "";
  if (code && CONNECTION_CODES.has(code) && code !== "TIMEOUT" && code !== "NETWORK") return { status: r.status, code, error: r.error };
  if (kind === "action" && adsOutcome(r) === "unknown") return { status: r.status >= 400 ? r.status : 502, code: code || "unknown", error: "לא ברור אם הפעולה בוצעה. רעננו את הדף." };
  if (r.status === 403) return { status: 403, code: code || "forbidden", error: "אין הרשאה לבקשות לבדיקת ביקורת." };
  if (r.status === 404) return { status: 404, code: code || "not_found", error: "הבקשה לא נמצאה. רעננו את הרשימה." };
  if (r.status === 409 && code === "decided") return { status: 409, code, error: "כבר הוחלט על הבקשה הזו (אולי בידי איש צוות אחר). רעננו את הרשימה." };
  if (r.status === 400) return { status: 400, code: code || "invalid", error: "הבקשה לא תקינה. רעננו ונסו שוב." };
  if (code === "sql_missing") return { status: 503, code, error: RR_SQL_MISSING_TEXT };
  return { status: r.status >= 400 ? r.status : 502, code: code || "failed", error: kind === "action" ? "הפעולה לא הצליחה. נסו שוב." : "הקריאה מ-bloc נכשלה. נסו שוב." };
}
