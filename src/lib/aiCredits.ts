// src/lib/aiCredits.ts (blocpanel) — הקרדיטים של ה-AI בבניין (bloc AI-1, SQL 173 + AI-WEEK, SQL 265), לתצוגה בדף הבניין.
//
// מראה של bloc/src/lib/ai/quota.ts: הקרדיטים לשבוע לפי המסלול האפקטיבי, ושמות השימושים. מקור האמת לספירה ולאכיפה הוא bloc
// (ai_quota_reserve / settle). כאן — קריאה (ai_quota_status) ומתנה (ai_topup_grant), ב-service role. כל שינוי מכסה חייב להיעשות
// בשני המקומות. AI-WEEK (החלטות 787–790): מתחדש בכל יום ראשון; Core / Plus — מכסה שבועית (העברה של שבוע, פי 2 לבניין חדש);
// Pro / חברה — ה-AI כלול, והמספר הוא תקרת שימוש הוגן.

export const AI_WEEKLY_CREDITS: Record<string, number> = {
  free: 0,
  building: 50,
  large: 500,
  tower: 3000,
  company: 3000,
};
/** ה-AI כלול (תקרה, לא מכסה) — כמו AI_INCLUDED ב-bloc. */
export const AI_INCLUDED_PLANS: ReadonlySet<string> = new Set(["tower", "company"]);

const LEGACY: Record<string, string> = { pro: "tower", business: "company" };
const norm = (plan: string | null | undefined) => (plan ? (LEGACY[plan] ?? plan) : "free");

/** הקרדיטים לשבוע למסלול (גם מזהים ישנים — כמו normalizePlanId של bloc). */
export function aiWeeklyFor(plan: string | null | undefined): number {
  return AI_WEEKLY_CREDITS[norm(plan)] ?? 0;
}
/** מכסה שבועית (p_weekly) — Core / Plus בלבד. */
export function aiIsWeekly(plan: string | null | undefined): boolean {
  return aiWeeklyFor(plan) > 0 && !AI_INCLUDED_PLANS.has(norm(plan));
}
export function aiIncluded(plan: string | null | undefined): boolean {
  return AI_INCLUDED_PLANS.has(norm(plan));
}

export const AI_FEATURE_LABEL: Record<string, string> = {
  assistant: "שאלות ובקשות לעוזר",
  photo: "ניתוח תמונות",
  smart_fill: "כתיבת מודעות והזמנות",
  rewrite: "ניסוח הודעות",
  chat_rewrite: "ניסוח בצ׳אט",
  insight: "תובנות יומיות (לא נספרות)",
  contract: "קריאת חוזים",
  handover: "סיכום לתיק חפיפה",
  invoice_read: "קריאת חשבוניות מצילום",
  // bloc AI-5d (SQL 277): כלי הוועד וסיכום ישיבה — אותם שמות כמו במסך השימוש ב-bloc
  copilot: "כלי הוועד: דוח, תרגום, הצעות ותחזית",
  meeting: "סיכום ישיבות",
  // bloc AI-6 (SQL 279): הקראה בקול טבעי
  speech: "הקראה בקול",
  // bloc AI-7 (החלטה 986, SQL 280): ציור לפי בקשה בתשובה של bloc AI
  image: "ציורים ב-bloc AI",
  // bloc DOCS-1 (08/12, החלטה 1141): bloc AI קורא מסמך שספק שלח או שמעלים לארכיון, ולוחית יצרן (SQL 289 מוסיף את הסוג)
  doc_read: "קריאת מסמכים לארכיון",
};

export const AI_GRANT_MAX_UNITS = 100000;
export const AI_GRANT_MAX_MONTHS = 24;

/** מה ש-ai_quota_status מחזיר (173 + 265 — השדות של 265 רשות: לפני 265 אין). */
export type AIQuotaStatus = {
  period: string;
  pool: number;
  pool_used: number;
  resident_limit: number;
  topup_total: number;
  topup_left: number;
  topups: { id: string; source: string; units: number; units_used: number; paid_at: string | null; expires_at: string | null }[];
  by_feature: Record<string, number>;
  staff_units: number;
  resident_units: number;
  system_calls: number;
  base?: number;
  rollover?: number;
  bonus?: boolean;
  week_units?: number;
};

export type AICreditsView = {
  /** השורה הראשית: של השבוע (מכסה), או "כלול" עם התקרה. */
  week: string;
  /** מה שעבר מהשבוע הקודם / הכפל לבניין חדש — כשיש. */
  extra: string | null;
  pct: number;
  tone: "green" | "yellow" | "red";
  topups: string;
  features: { label: string; credits: string }[];
  who: string;
  packs: { id: string; line: string }[];
  systemCalls: string | null;
};

const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const fmt = (v: number) => Math.max(0, Math.round(v)).toLocaleString("he-IL");
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("he-IL", { timeZone: "Asia/Jerusalem" }) : "");

export function aiCreditsView(s: AIQuotaStatus, opts: { included?: boolean } = {}): AICreditsView {
  const pool = n(s.pool);
  const used = n(s.pool_used);
  const pct = pool > 0 ? Math.min(100, Math.round((used / pool) * 100)) : used > 0 ? 100 : 0;
  const features = Object.entries(s.by_feature ?? {})
    .map(([k, v]) => [k, n(v)] as const)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => ({ label: AI_FEATURE_LABEL[k] ?? k, credits: fmt(v) }));
  const parts: string[] = [];
  if (s.bonus) parts.push("פי 2 — בניין חדש");
  if (n(s.rollover) > 0) parts.push(`${fmt(n(s.rollover))} עברו מהשבוע הקודם`);
  return {
    week: pool <= 0 ? "אין קרדיטים במסלול"
      : opts.included ? `כלול במסלול · נוצלו ${fmt(used)} מתוך תקרת שימוש הוגן של ${fmt(pool)} (${pct}%)`
      : `${fmt(used)} מתוך ${fmt(pool)} קרדיטים (${pct}%)`,
    extra: parts.length ? parts.join(" · ") : null,
    pct,
    tone: pct >= 100 ? "red" : pct >= 80 ? "yellow" : "green",
    topups: n(s.topup_left) > 0 ? `${fmt(n(s.topup_left))} מתוך ${fmt(n(s.topup_total))}` : "אין",
    features,
    who: `ועד וחברת הניהול ${fmt(n(s.staff_units))}, דיירים ${fmt(n(s.resident_units))}`,
    packs: (s.topups ?? []).map((t) => ({
      id: t.id,
      line: `${fmt(n(t.units))} קרדיטים ב${t.source === "grant" ? "מתנה" : "רכישה"}, נשארו ${fmt(n(t.units) - n(t.units_used))}${t.expires_at ? `, עד ${day(t.expires_at)}` : ""}`,
    })),
    systemCalls: n(s.system_calls) > 0 ? `${fmt(n(s.system_calls))} תובנות יומיות השבוע (לא נספרות)` : null,
  };
}
