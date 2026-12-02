// src/lib/auditQuery.ts — יומן הפעולות של הפאנל: סינון, עמודים וייצוא (bloc PANEL-OPS-1, החלטה 923; ביקורת הפאנל #3).
//
// עד עכשיו: 100 הפעולות האחרונות, בלי סינון ובלי עמודים, לכל תפקיד. בבירור "מי שינה מסלול לפני שבועיים" אי אפשר היה לאתר.
// עכשיו: מנהל ומעלה (audit.read); סינון לפי איש צוות, פעולה, סוג ישות, מזהה ותאריכים (ימים בלוח השנה של ישראל); 50 בעמוד;
// ייצוא CSV של מה שמסונן (עד 5,000 שורות, נרשם ביומן). מה שמוסתר מתפקיד (דיווחים — lib/dmReports) מוסתר גם כאן.
/* eslint-disable @typescript-eslint/no-explicit-any */
export const LOG_PAGE = 50;
export const LOG_EXPORT_MAX = 5000;
export const LOG_MAX_PAGE = 1000;

export type LogFilters = { admin: string | null; action: string | null; entity: string | null; entityId: string | null; from: string | null; to: string | null; page: number };

type Params = { get: (k: string) => string | null };
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function validDate(v: string | null): string | null {
  if (!v || !DATE.test(v)) return null;
  const d = new Date(`${v}T12:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v ? null : v;
}

/** הפרמטרים מהכתובת, מנוקים: ערך שלא בצורה הצפויה — כאילו לא נשלח. pure. */
export function parseLogFilters(sp: Params): LogFilters {
  const admin = (sp.get("admin") ?? "").trim().toLowerCase();
  const action = (sp.get("action") ?? "").trim().toUpperCase();
  const entity = (sp.get("entity") ?? "").trim().toLowerCase();
  const entityId = (sp.get("entity_id") ?? "").trim();
  const page = Math.floor(Number(sp.get("page") ?? "1"));
  let from = validDate(sp.get("from")), to = validDate(sp.get("to"));
  if (from && to && from > to) [from, to] = [to, from];
  return {
    admin: /^[a-z0-9._%+@-]{3,200}$/.test(admin) ? admin : null,
    action: /^[A-Z][A-Z0-9_]{1,59}$/.test(action) ? action : null,
    entity: /^[a-z][a-z0-9_]{1,39}$/.test(entity) ? entity : null,
    entityId: /^[A-Za-z0-9:_-]{1,64}$/.test(entityId) ? entityId.toLowerCase() : null,
    from, to,
    page: Number.isFinite(page) && page >= 1 ? Math.min(page, LOG_MAX_PAGE) : 1,
  };
}

/** ההפרש בדקות בין ישראל ל-UTC ברגע נתון (120 / 180). pure. */
function ilOffsetMinutes(at: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jerusalem", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(at);
  const n = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? "0");
  return Math.round((Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute"), n("second")) - at.getTime()) / 60000);
}

/** תחילת היום בישראל (00:00 שעון ישראל) כ-ISO. pure. */
export function ilStartOfDay(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const guess = Date.UTC(y, m - 1, d, 0, 0, 0);
  let t = guess - ilOffsetMinutes(new Date(guess)) * 60000;
  const again = guess - ilOffsetMinutes(new Date(t)) * 60000;
  if (again !== t) t = again;
  return new Date(t).toISOString();
}

/** היום הבא (YYYY-MM-DD). pure. */
export function nextDay(dateKey: string): string {
  const d = new Date(`${dateKey}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** מחיל את הסינון על שאילתה של panel_audit_logs. pure (רק בונה). */
export function applyLogFilters<Q extends { eq: (c: string, v: unknown) => Q; gte: (c: string, v: unknown) => Q; lt: (c: string, v: unknown) => Q }>(q: Q, f: LogFilters): Q {
  let out = q;
  if (f.admin) out = out.eq("admin_email", f.admin);
  if (f.action) out = out.eq("action", f.action);
  if (f.entity) out = out.eq("entity_type", f.entity);
  if (f.entityId) out = out.eq("entity_id", f.entityId);
  if (f.from) out = out.gte("created_at", ilStartOfDay(f.from));
  if (f.to) out = out.lt("created_at", ilStartOfDay(nextDay(f.to)));
  return out;
}

/** הכתובת של עמוד / ייצוא עם אותו סינון. pure. */
export function logsQuery(f: LogFilters, over: Partial<LogFilters> = {}): string {
  const v = { ...f, ...over };
  const p = new URLSearchParams();
  if (v.admin) p.set("admin", v.admin);
  if (v.action) p.set("action", v.action);
  if (v.entity) p.set("entity", v.entity);
  if (v.entityId) p.set("entity_id", v.entityId);
  if (v.from) p.set("from", v.from);
  if (v.to) p.set("to", v.to);
  if (v.page && v.page > 1) p.set("page", String(v.page));
  const s = p.toString();
  return s ? `?${s}` : "";
}

export const hasFilters = (f: LogFilters) => !!(f.admin || f.action || f.entity || f.entityId || f.from || f.to);

export type LogRow = { id: string; action: string; admin_email: string | null; entity_type: string | null; entity_id: string | null; metadata: any; created_at: string };

/** מטא-דאטה לייצוא: JSON קצר (עד 500 תווים), בלי שדות שנראים כמו סוד. pure. */
export function metaText(m: unknown): string {
  if (!m || typeof m !== "object") return "";
  try {
    const s = JSON.stringify(m, (k, v) => (/(secret|token|password|hash|otp|key)/i.test(k) ? "[מוסתר]" : v));
    return s.length > 500 ? `${s.slice(0, 497)}...` : s;
  } catch { return ""; }
}
