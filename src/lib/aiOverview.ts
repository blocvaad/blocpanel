// src/lib/aiOverview.ts (blocpanel) — "שימוש ב-AI" באנליטיקה (bloc AI-WEEK, SQL 265: ai_usage_overview; החלטה 790). pure.
//
// מה עולה לנו ה-AI ואיפה: השבוע (קרדיטים, עלות בדולר ובשקלים, קריאות, בניינים), 8 השבועות האחרונים, לכל מסלול — החציון והאחוזון
// ה-90 של השימוש לבניין (כדי לכוון את המכסות לפי שימוש אמיתי), בניינים שקרובים לתקרה (80% ומעלה), לאן הולכים הקרדיטים, ועלות
// לפי מודל. בלי משתמשים ובלי תוכן — רק סכומים (bloc מחזיר רק אותם).
//
// המסלול של בניין לפי המכסה שנשמרה בשורה (pool_size): Core 50 בשבוע (עד 150 עם העברה וכפל), Plus 500 (עד 1,500), Pro / חברה
// 3,000 — טווחים שלא נוגעים זה בזה, כך שאין צורך לקרוא את המסלול של כל בניין. בין SQL 265 ל-push הקוד הקודם שולח עוד את
// המכסות החודשיות (200 / 2,000 / 6,000) — גם הן נופלות במסלול הנכון (Plus עד 2,000 כולל; הסקירה של AI-WEEK).

/** דולר לשקל — הערכה שמרנית לתצוגה בלבד (העלות האמיתית בדולר; OpenAI גובה בדולר). */
export const USD_ILS = 3.7;
/** קרדיט = 1,000 מיקרו-דולר — כמו AI_CREDIT_MICROS ב-bloc. */
export const CREDIT_MICROS = 1000;

export type AIOverview = {
  week: string;
  weeks: { week: string; credits: number; cost_micros: number; calls: number; buildings: number }[];
  buildings: { building_id: string; credits: number; pool_used: number; pool: number; cost_micros: number; calls: number }[];
  features: Record<string, number>;
  models: Record<string, number>;
};

export type AIOverviewView = {
  thisWeek: { credits: string; cost: string; calls: string; buildings: string };
  trend: { week: string; label: string; credits: string; cost: string; width: number; current: boolean }[];
  /** שמות הבניינים לא נטענו (bloc: failed 'names') — הרשימה של הקרובים לתקרה אומרת את זה, ולא מציגה "בניין" כאילו זה שם. */
  namesFailed: boolean;
  tiers: { tier: "Core" | "Plus" | "Pro"; buildings: number; p50: string; p90: string; atCeiling: number }[];
  near: { id: string; name: string; line: string; tone: "yellow" | "red" }[];
  features: { label: string; credits: string }[];
  models: { model: string; cost: string }[];
};

const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const fmt = (v: number) => Math.max(0, Math.round(v)).toLocaleString("he-IL");

/** "$12.40 (₪46)" ממיקרו-דולר. */
export function costText(micros: number): string {
  const usd = Math.max(0, n(micros)) / 1_000_000;
  return `$${usd.toFixed(2)} (₪${fmt(usd * USD_ILS)})`;
}

/** המסלול לפי המכסה של השבוע. 0 — לא ידוע (שורות בלי מכסה). */
export function tierOf(pool: number): "Core" | "Plus" | "Pro" | null {
  if (!(pool > 0)) return null;
  if (pool < 300) return "Core";
  if (pool <= 2000) return "Plus";
  return "Pro";
}

/** אחוזון (nearest-rank) של רשימה ממוינת. */
export function percentile(sorted: number[], p: number): number {
  if (!sorted.length) return 0;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[i];
}

const shortWeek = (key: string) => {
  const d = Number(key.slice(8, 10)), m = Number(key.slice(5, 7));
  return d && m ? `${d}.${m}` : key;
};

const addWeek = (key: string) => new Date(Date.parse(`${key}T00:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10);

export function aiOverviewView(o: AIOverview, names: Record<string, string>, featureLabel: Record<string, string>,
  opts: { namesFailed?: boolean } = {}): AIOverviewView {
  const got = (o.weeks ?? []).slice().sort((a, b) => a.week.localeCompare(b.week));
  // שבוע שקט באמצע (בלי שימוש — bloc לא מחזיר לו שורה) מוצג כאפס, ולא נעלם מהמגמה; עד השבוע הזה, כולל
  const weeks: AIOverview["weeks"] = [];
  if (got.length && /^\d{4}-\d{2}-\d{2}$/.test(got[0].week) && /^\d{4}-\d{2}-\d{2}$/.test(o.week) && got[0].week <= o.week) {
    const byWeek = new Map(got.map((w) => [w.week, w]));
    for (let k = got[0].week, i = 0; k <= o.week && i < 60; k = addWeek(k), i++)
      weeks.push(byWeek.get(k) ?? { week: k, credits: 0, cost_micros: 0, calls: 0, buildings: 0 });
  } else weeks.push(...got);
  const cur = weeks.find((w) => w.week === o.week) ?? { week: o.week, credits: 0, cost_micros: 0, calls: 0, buildings: 0 };
  const max = weeks.reduce((m, w) => Math.max(m, n(w.cost_micros)), 0);
  const trend = weeks.map((w) => ({
    week: w.week, label: w.week === o.week ? "השבוע" : shortWeek(w.week),
    credits: fmt(n(w.credits)), cost: costText(n(w.cost_micros)), current: w.week === o.week,
    width: max > 0 ? Math.max(n(w.cost_micros) > 0 ? 3 : 0, Math.round((n(w.cost_micros) / max) * 100)) : 0,
  }));

  const by: Record<"Core" | "Plus" | "Pro", { used: number[]; at: number }> = { Core: { used: [], at: 0 }, Plus: { used: [], at: 0 }, Pro: { used: [], at: 0 } };
  const near: AIOverviewView["near"] = [];
  for (const b of o.buildings ?? []) {
    const t = tierOf(n(b.pool));
    if (!t || !b.building_id) continue;
    by[t].used.push(n(b.credits));
    const pct = n(b.pool) > 0 ? Math.round((n(b.pool_used) / n(b.pool)) * 100) : 0;
    if (pct >= 100) by[t].at += 1;
    if (pct >= 80) near.push({
      id: b.building_id, name: names[b.building_id] || "בניין",
      line: `${t} · ${fmt(n(b.pool_used))} מתוך ${fmt(n(b.pool))} (${Math.min(pct, 100)}%)`, tone: pct >= 100 ? "red" : "yellow",
    });
  }
  const tiers = (["Core", "Plus", "Pro"] as const).map((tier) => {
    const s = by[tier].used.slice().sort((a, b) => a - b);
    return { tier, buildings: s.length, p50: fmt(percentile(s, 50)), p90: fmt(percentile(s, 90)), atCeiling: by[tier].at };
  });
  near.sort((a, b) => (a.tone === b.tone ? a.name.localeCompare(b.name, "he") : a.tone === "red" ? -1 : 1));

  const features = Object.entries(o.features ?? {}).map(([k, v]) => [k, n(v)] as const).filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: featureLabel[k] ?? k, credits: fmt(v) }));
  const models = Object.entries(o.models ?? {}).map(([k, v]) => [k, n(v)] as const).filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ model: k, cost: costText(v) }));

  return {
    thisWeek: { credits: fmt(n(cur.credits)), cost: costText(n(cur.cost_micros)), calls: fmt(n(cur.calls)), buildings: fmt(n(cur.buildings)) },
    trend, tiers, near: near.slice(0, 20), features, models, namesFailed: !!opts.namesFailed && near.length > 0,
  };
}
