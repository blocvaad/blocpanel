// src/lib/ads.ts — פרסומות ממומנות (bloc ADS-1, SQL 175; החלטות 74–75): מה הפאנל מציג ומחשב.
//
// ההגשה עצמה (תדירות, תזמון, מיקוד, תקרות, פריסה) — ב-DB של bloc (ad_next). כאן: השמות בעברית, המצב של
// קמפיין כמו שהמנהל צריך לראות אותו (פעיל / מתוזמן / הסתיים / היעד הושג / החוזה לא פעיל), הקצב מול היעד
// (אותה נוסחה כמו ב-SQL), השווי לפי החוזה, ה-CTR, והדוח למפרסם — מספרים מצטברים בלבד (החלטה 75).
import { ilTodayKey, addDaysKey, isDateKey } from "./broadcasts";
import { toCsv, type CsvValue } from "./csv";
import { FORMAT_INFO, FORMAT_SLOT, isFormat, type AdFormat, type AdSlot } from "./adsFormats";

export type Pricing = "cpm" | "cpc" | "flat";
export type ContractStatus = "draft" | "active" | "cancelled";
export type CampaignStatus = "draft" | "active" | "paused" | "ended";
// ADS-2ג1 (bloc החלטה 400, SQL 233): + דואר נכנס והודעות הוועד — רק במקומות של SCREEN_SLOTS
export type AdScreen = "home" | "market" | "events" | "inbox" | "announcements";
export type AdPlan = "free" | "building" | "large" | "tower" | "company";
export type AdRole = "tenant" | "committee";

export const PRICINGS: Pricing[] = ["cpm", "cpc", "flat"];
export const SCREENS: AdScreen[] = ["home", "market", "events", "inbox", "announcements"];
export const AD_PLANS: AdPlan[] = ["free", "building", "large", "tower", "company"];
export const AD_ROLES: AdRole[] = ["tenant", "committee"];
export const DEFAULT_PLANS: AdPlan[] = ["free", "building"];

export const PRICING_LABEL: Record<Pricing, string> = { cpm: "לאלף חשיפות", cpc: "להקלקה", flat: "סכום קבוע" };
export const PRICING_HINT: Record<Pricing, string> = {
  cpm: "המחיר לכל 1,000 הצגות שנראו",
  cpc: "המחיר לכל לחיצה על הכפתור",
  flat: "סכום אחד לכל התקופה",
};
export const CONTRACT_STATUS_LABEL: Record<ContractStatus, string> = { draft: "טיוטה", active: "פעיל", cancelled: "בוטל" };
export const SCREEN_LABEL: Record<AdScreen, string> = {
  home: "מסך הבית", market: "bloc Market", events: "לוח האירועים", inbox: "דואר נכנס", announcements: "הודעות הוועד",
};
/** "ב…" — עם ה' הידיעה שנבלעת ("בלוח", לא "בהלוח"). */
export const SCREEN_IN: Record<AdScreen, string> = {
  home: "במסך הבית", market: "ב-bloc Market", events: "בלוח האירועים", inbox: "בדואר הנכנס", announcements: "בהודעות הוועד",
};
/**
 * ADS-2ג1 (bloc החלטה 400): אילו מקומות בכל מסך — אותו כלל כמו AD_SCREEN_SLOTS ב-bloc ו-_ad_next (SQL 233). דואר נכנס — פס וכרטיס
 * ברשימה (לא מעל המסך); הודעות הוועד — רק כרטיס ברשימה, ולא ליד הודעה דחופה.
 */
export const SCREEN_SLOTS: Record<AdScreen, readonly AdSlot[]> = {
  home: ["full", "banner", "inline"], market: ["full", "banner", "inline"], events: ["full", "banner", "inline"],
  inbox: ["banner", "inline"], announcements: ["inline"],
};
export const screenHasSlot = (screen: AdScreen, slot: AdSlot): boolean => (SCREEN_SLOTS[screen] ?? []).includes(slot);
/** מתחת לבורר המסכים: איפה מופיע כל פורמט. */
export const SCREENS_HINT = "במסך הבית, ב-bloc Market ובלוח האירועים — כל הפורמטים. בדואר הנכנס — פס, או כרטיס בין ההתראות. בהודעות הוועד — רק כרטיס בין ההודעות, ולא ליד הודעה דחופה.";
/** מה מוצג במסך שיש בו רק חלק מהמקומות (בבורר המסכים ובבדיקת משתמש). */
export const SCREEN_NOTE: Partial<Record<AdScreen, string>> = {
  inbox: "בדואר הנכנס: פס, או כרטיס בין ההתראות (לא על כל המסך, ולא ליד התראת חירום).",
  announcements: "בהודעות הוועד: רק כרטיס בין ההודעות (כרטיס ברשימה או קרוסלה), ולא ליד הודעה דחופה.",
};
export const PLAN_LABEL: Record<AdPlan, string> = { free: "התנסות", building: "Core", large: "Plus", tower: "Pro", company: "חברת ניהול" };
export const ROLE_LABEL: Record<AdRole, string> = { tenant: "דיירים", committee: "ועד הבית" };
/** 0 = ראשון (כמו extract(dow) ב-Postgres). */
export const DAY_LABEL = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"] as const;
export const DAY_NAME = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"] as const;

/** גודל התמונה המומלץ (מסך מלא בטלפון): 1080×1350 (4:5). עד 2MB, JPEG / PNG / WebP. */
export const AD_IMAGE_MAX_BYTES = 2 * 1024 * 1024;
export const AD_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export { ilTodayKey, addDaysKey, isDateKey };

// ── שגיאות של DB שעוד לא קיבל את SQL 175 ──────────────────────────────────
export type DbError = { code?: string; message?: string } | null | undefined;
/** הטבלה / הפונקציה עוד לא קיימות (SQL 175 לא רץ). */
export function adsSqlMissing(e: DbError): boolean {
  if (!e) return false;
  return ["42P01", "PGRST205", "PGRST202", "42883"].includes(e.code ?? "")
    || /relation .* does not exist|could not find the (table|function)|function .* does not exist/i.test(e.message ?? "");
}
export const ADS_SQL_MISSING = "צריך להריץ קודם את SQL 175 של bloc (פרסומות).";

/** מה שכבר הוצג נשמר ב-DB (הטריגרים של SQL 175). PANEL-PAY א2ב: גם התשובות של bloc (409 locked + which) — lib/adsActions. */
export const AD_LOCKED_TEXT = {
  contract: "בחוזה הזה כבר הוצגו פרסומות: המפרסם, מודל התמחור והמחיר קבועים. לשינוי — חוזה חדש.",
  campaign: "הקמפיין כבר הוצג, ולכן הוא נשאר בחוזה שלו.",
  // ADS-2א v2: גם הפורמט, הסגנון, הצבע ונקודת המיקוד קבועים אחרי ההצגה הראשונה (ad_creative_guard, אותו AD_CREATIVE_LOCKED).
  creative: "הפרסומת הזו כבר הוצגה, ולכן הפורמט והתוכן שלה קבועים. מוסיפים פרסומת חדשה (אפשר לשכפל אותה) ומשביתים את הישנה.",
} as const;
/** 23503 במחיקה — יש היסטוריה או פריטים תלויים (bloc: 409 in_use). */
export const AD_IN_USE_TEXT = "יש לזה היסטוריה או פריטים תלויים, ולכן אי אפשר למחוק. אפשר לעצור, לסיים או להעביר לארכיון.";
/** 23514 — CHECK של ה-DB (bloc: 400 check_failed). */
export const AD_CHECK_FAILED_TEXT = "אחד הערכים לא תקין (טווח, תאריכים או כתובת).";

/** שגיאות ה-DB שיש להן משפט בעברית (הקריאות שנשארו בפאנל — הדוח). */
export function adsDbMessage(e: DbError, fallback: string): string {
  const m = e?.message ?? "";
  if (adsSqlMissing(e)) return ADS_SQL_MISSING;
  if (/AD_CONTRACT_LOCKED/.test(m)) return AD_LOCKED_TEXT.contract;
  if (/AD_CAMPAIGN_LOCKED/.test(m)) return AD_LOCKED_TEXT.campaign;
  if (/AD_CREATIVE_LOCKED/.test(m)) return AD_LOCKED_TEXT.creative;
  if (e?.code === "23503") return AD_IN_USE_TEXT;
  if (e?.code === "23514") return AD_CHECK_FAILED_TEXT;
  return fallback;
}

// ── מצב קמפיין, כמו שהמנהל צריך לראות אותו ────────────────────────────────
export type Tone = "ok" | "wait" | "danger" | "muted" | "info";
export type CampaignPhase = "draft" | "scheduled" | "running" | "paused" | "ended" | "goal" | "blocked";

export interface CampaignLike {
  status: CampaignStatus;
  starts_on: string;
  ends_on: string;
  goal_views: number | null;
}
export interface ContractLike {
  status: ContractStatus;
  starts_on: string;
  ends_on: string;
  impression_cap?: number | null;
}

export function campaignPhase(
  c: CampaignLike, k: ContractLike | null | undefined, views: number, today: string = ilTodayKey(),
): { phase: CampaignPhase; label: string; tone: Tone } {
  if (c.status === "draft") return { phase: "draft", label: "טיוטה", tone: "muted" };
  if (c.status === "ended") return { phase: "ended", label: "הסתיים", tone: "muted" };
  if (today > c.ends_on) return { phase: "ended", label: "הסתיים", tone: "muted" };
  if (c.goal_views != null && views >= c.goal_views) return { phase: "goal", label: "היעד הושג", tone: "ok" };
  if (c.status === "paused") return { phase: "paused", label: "מושהה", tone: "wait" };
  if (!k || k.status !== "active") return { phase: "blocked", label: "החוזה לא פעיל", tone: "danger" };
  if (today > k.ends_on) return { phase: "blocked", label: "החוזה הסתיים", tone: "danger" };
  if (today < c.starts_on || today < k.starts_on) return { phase: "scheduled", label: "מתוזמן", tone: "info" };
  return { phase: "running", label: "פעיל", tone: "ok" };
}

// ── קצב מול היעד (אותה נוסחה כמו ad_next) ──────────────────────────────────
const MS_DAY = 86_400_000;
/** חצות של יום (YYYY-MM-DD) לפי שעון ישראל, כ-ms. */
export function ilMidnightMs(key: string): number {
  const [y, m, d] = key.split("-").map(Number);
  const guess = Date.UTC(y, m - 1, d);
  // ההפרש בין ישראל ל-UTC באותו רגע (2 או 3 שעות) — לפי Intl, בלי ספרייה.
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Jerusalem", hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
    .formatToParts(new Date(guess));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asLocal = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"));
  return guess - (asLocal - guess);
}

export function pacing(c: CampaignLike, views: number, now: number = Date.now()): {
  expected: number; frac: number; state: "none" | "on_track" | "behind" | "ahead"; label: string;
} {
  if (c.goal_views == null || c.goal_views <= 0) return { expected: 0, frac: 0, state: "none", label: "" };
  const start = ilMidnightMs(c.starts_on);
  const end = ilMidnightMs(addDaysKey(c.ends_on, 1));
  const frac = Math.min(1, Math.max(0, (now - start) / Math.max(1, end - start)));
  const expected = Math.ceil(c.goal_views * frac);
  if (frac <= 0) return { expected: 0, frac, state: "on_track", label: "עוד לא התחיל" };
  if (views < expected * 0.9) return { expected, frac, state: "behind", label: "מפגר אחרי הקצב" };
  if (views > expected * 1.1 + Math.max(10, c.goal_views * 0.02)) return { expected, frac, state: "ahead", label: "מקדים את הקצב" };
  return { expected, frac, state: "on_track", label: "בקצב" };
}

// ── כסף ומדדים ──────────────────────────────────────────────────────────────
/** השווי לפי החוזה: לאלף חשיפות — הנראות; להקלקה — ההקלקות; סכום קבוע — הסכום. */
export function contractValue(pricing: Pricing, price: number, t: { views: number; clicks: number }): number {
  const v = pricing === "cpm" ? (t.views / 1000) * price : pricing === "cpc" ? t.clicks * price : price;
  return Math.round(v * 100) / 100;
}

export function ctrPct(views: number, clicks: number): number | null {
  if (!views) return null;
  return Math.round((clicks / views) * 1000) / 10;
}
export function fmtCtr(views: number, clicks: number): string {
  const p = ctrPct(views, clicks);
  return p === null ? "—" : `${p.toLocaleString("he-IL", { maximumFractionDigits: 1 })}%`;
}
export const fmtInt = (n: number | null | undefined) => (n ?? 0).toLocaleString("he-IL");
export const fmtIls = (n: number) => `₪${n.toLocaleString("he-IL", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

/** "13.10–31.10" — טווח תאריכים קצר. */
export function fmtRange(from: string, to: string): string {
  const d = (k: string) => { const [, m, day] = k.split("-"); return `${Number(day)}.${Number(m)}`; };
  const y = (k: string) => k.slice(0, 4);
  return y(from) === y(to) ? `${d(from)}–${d(to)}.${y(to)}` : `${d(from)}.${y(from)}–${d(to)}.${y(to)}`;
}

export function fmtDays(days: number[]): string {
  const s = [...new Set(days)].sort((a, b) => a - b);
  if (s.length === 7) return "כל הימים";
  if (s.join() === "0,1,2,3,4") return "ראשון עד חמישי";
  if (s.join() === "0,1,2,3,4,5") return "ראשון עד שישי";
  return s.map((d) => DAY_LABEL[d]).join(", ");
}
export function fmtHours(from: number, to: number): string {
  if (from === 0 && to === 24) return "כל השעות";
  const h = (n: number) => `${String(n % 24).padStart(2, "0")}:00`;
  return `${h(from)}–${to === 24 ? "24:00" : h(to)}`;
}

// ── ADS-1b: למי ומתי — במשפט אחד, ו"רץ עכשיו?" ────────────────────────────────
// הבאג (13.10): קמפיין "פעיל" שלא הוצג לאף אחד — הימים שנבחרו לא כללו את היום, והמסכים — רק לוח האירועים.
// בפאנל הכל נראה "פעיל". עכשיו: משפט שאומר בדיוק איפה ומתי, ואזהרה בלי מסך הבית; ועל כל קמפיין פעיל — האם
// הוא מוגש ברגע זה, ואם לא — למה.

/** היום בשבוע (0 = ראשון) והשעה — לפי שעון ישראל. */
export function ilNowParts(now: Date = new Date()): { dow: number; hour: number } {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Jerusalem", weekday: "short", hour: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const wd = parts.find((p) => p.type === "weekday")?.value ?? "Sun";
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0) % 24;
  return { dow: Math.max(0, ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(wd)), hour };
}

export interface AudienceLike { screens: AdScreen[]; days: number[]; hour_from: number; hour_to: number; plans: AdPlan[]; roles: AdRole[] }

function joinHe(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} ו${items[items.length - 1]}`;
}

/** איפה ומתי הקמפיין מוצג, ולמי — משפט אחד. */
export function audienceSummary(c: AudienceLike): string {
  const screens = SCREENS.filter((x) => c.screens.includes(x));
  const where = screens.length === SCREENS.length ? "בכל חמשת המסכים" : `רק ${joinHe(screens.map((x) => SCREEN_IN[x]))}`;
  const plans = AD_PLANS.filter((x) => c.plans.includes(x));
  const plansText = plans.length === AD_PLANS.length ? "כל המסלולים" : `מסלולים: ${plans.map((x) => PLAN_LABEL[x]).join(", ")}`;
  const roles = AD_ROLES.filter((x) => c.roles.includes(x));
  const rolesText = roles.length === AD_ROLES.length ? "דיירים וועד הבית" : roles.map((x) => ROLE_LABEL[x]).join(", ");
  return `יוצג ${where}, ${fmtDays(c.days)}, ${fmtHours(c.hour_from, c.hour_to)}. ${rolesText}, ${plansText}.`;
}

/**
 * ADS-2ג1: מודעה מופיעה רק במקום של הפורמט שלה (FORMAT_SLOT), ורק במסך שיש בו המקום הזה (SCREEN_SLOTS). אף מודעה (formats — הפורמטים
 * של המודעות שמוגשות) לא מתאימה לאף מסך שנבחר — הקמפיין לא יוצג. null — יש התאמה, או שעוד אין מודעות / מסכים.
 */
export function placementIssue(screens: readonly AdScreen[], formats: readonly AdFormat[]): string | null {
  if (!formats.length || !screens.length) return null;
  if (screens.some((s) => formats.some((f) => screenHasSlot(s, FORMAT_SLOT[f])))) return null;
  const notes = screens.map((s) => SCREEN_NOTE[s]).filter((x): x is string => !!x);
  return `המודעות של הקמפיין לא יכולות להופיע במסכים שנבחרו, ולכן הוא לא מוצג לאף אחד. ${notes.join(" ")} מוסיפים מודעה בפורמט שמתאים, או בוחרים עוד מסך.`;
}

/** בלי מסך הבית — רוב הדיירים לא יראו (הבית נפתח בכל כניסה). null — אין מה להזהיר. */
export function screensWarning(screens: AdScreen[]): string | null {
  if (screens.includes("home")) return null;
  return "בלי מסך הבית: רוב הדיירים לא יראו את הקמפיין. מסך הבית הוא המסך שנפתח בכל כניסה לאפליקציה.";
}

/**
 * ADS-2א v2 (C5 v2): creatives_ready — מודעות פעילות שכל התמונות שלהן מהבאקט של bloc (ההתאמה לפורמט — בתוך המודעה). חסר — לא נבדק.
 * ADS-2ב1 (החלטה 388): creatives_ended — מודעות פעילות שהמבצע שלהן הסתיים (לא מוגשות; ready לא סופר אותן). חסר — 0.
 */
export interface LiveLike {
  days: number[]; hour_from: number; hour_to: number; creatives_active: number; creatives_ready?: number; creatives_ended?: number;
  /** ADS-2ג1: המסכים והפורמטים של המודעות שמוגשות — כדי לומר "לא מתאים לאף מסך" (placementIssue). */
  screens?: AdScreen[]; placements?: AdFormat[];
}
export const OFFER_ENDED_LIVE_TEXT = "המבצע הסתיים בכל המודעות הפעילות בו, ולכן הוא לא מוצג לאף אחד. מאריכים את סוף המבצע בלשונית \"מודעות\", או מוסיפים מודעה.";
/** קמפיין פעיל: האם הוא מוגש ברגע זה — יום, שעה ופרסומת פעילה (שאר הכללים — לפי המשתמש; "בדיקת משתמש" בהגדרות). */
export function liveNow(c: LiveLike, now: Date = new Date()): { live: boolean; reason: string | null } {
  if (c.creatives_active <= 0) return { live: false, reason: "אין בו פרסומת פעילה, ולכן הוא לא מוצג לאף אחד." };
  const ended = c.creatives_ended ?? 0;
  if (ended >= c.creatives_active) return { live: false, reason: OFFER_ENDED_LIVE_TEXT };
  if (c.creatives_ready !== undefined && c.creatives_ready <= 0) {
    return {
      live: false, reason: ended > 0
        ? "אין בו מודעה שאפשר להציג: בחלק מהמודעות הפעילות המבצע הסתיים, ובשאר יש תמונה מאתר אחר. מאריכים את המבצע או מעלים את התמונות בכפתור ההעלאה."
        : "בכל המודעות הפעילות בו יש תמונה מאתר אחר, ולכן הוא לא מוצג לאף אחד. העלו את התמונות בכפתור ההעלאה.",
    };
  }
  const placed = c.screens && c.placements ? placementIssue(c.screens, c.placements) : null;
  if (placed) return { live: false, reason: placed };
  const { dow, hour } = ilNowParts(now);
  if (!c.days.includes(dow)) return { live: false, reason: `היום (${DAY_NAME[dow]}) לא בימים שנבחרו: ${fmtDays(c.days)}.` };
  if (hour < c.hour_from || hour >= c.hour_to) return { live: false, reason: `השעה עכשיו מחוץ לשעות שנבחרו: ${fmtHours(c.hour_from, c.hour_to)}.` };
  return { live: true, reason: null };
}

// ── הדוח ────────────────────────────────────────────────────────────────────
/** ADS-2ב1 (SQL 232): copies — כמה פעמים הועתק קוד הקופון (פעם אחת לכל הגשה, כמו הקלקה); לפני 232 — 0. */
export interface AdTotals { serves: number; views: number; clicks: number; closes: number; reach: number; copies: number }
/** ADS-2ב1 (SQL 232): הדיווחים על הקמפיין — מספרים בלבד (פתוחים, סה"כ) ומתי הושהה אוטומטית בגללם. */
export interface AdReportCounts { open: number; total: number; pausedByReportsAt: string | null }
export interface AdReport {
  totals: AdTotals;
  days: Array<AdTotals & { day: string }>;
  /** ADS-2א v2: format — כש-ad_report מחזיר אותו לכל מודעה (אחרי SQL 230); אחרת לפי המודעה עצמה (creativeFormats). */
  creatives: Array<{ creative_id: string; serves: number; views: number; clicks: number; closes: number; copies: number; format?: AdFormat }>;
  screens: Array<{ screen: AdScreen; views: number; clicks: number }>;
  cities: Array<{ city: string | null; views: number; clicks: number }>;
  /** החלטה 381 (MG-S1096): מתי נשמרו "אנשים שונים" והערים, לפני מחיקת ההגשות הישנות; אין — null (מחושבים מההגשות). */
  reachFrozenAt: string | null;
  /**
   * סקירה ADS-2א #7 (SQL 230): "אנשים שונים" הוא לכל היותר — הקמפיין חזר לרוץ אחרי שההגשות הישנות נמחקו, ומי שראה גם לפני וגם
   * אחרי נספר פעמיים (reach_upper_bound של ad_report). מוצג "עד N". החשיפות, ההקלקות, הימים והערים — מדויקים.
   */
  reachUpperBound: boolean;
  /** ADS-2ב1 (SQL 232): reports של ad_report; לפני 232 (או צורה לא תקינה) — null. */
  reports: AdReportCounts | null;
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0);
const arr = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") as Record<string, unknown>[] : []);
const isoOrNull = (v: unknown) => (typeof v === "string" && !Number.isNaN(Date.parse(v)) ? v : null);

/** reports של ad_report (SQL 232): {open, total, paused_by_reports_at} — מספרים שלמים לא שליליים; אחרת null. */
export function parseReportCounts(v: unknown): AdReportCounts | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const int = (x: unknown) => (typeof x === "number" && Number.isInteger(x) && x >= 0 ? x : null);
  const open = int(o.open), total = int(o.total);
  if (open === null || total === null) return null;
  return { open, total: Math.max(total, open), pausedByReportsAt: isoOrNull(o.paused_by_reports_at) };
}

/** מה ש-ad_report החזיר → דוח עם מספרים בלבד (שדה חסר = 0, לא NaN). השדות של SQL 230 / 232 — לא חובה. */
export function parseReport(raw: unknown): AdReport {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const t = (r.totals && typeof r.totals === "object" ? r.totals : {}) as Record<string, unknown>;
  const tot = (o: Record<string, unknown>): AdTotals => ({ serves: num(o.serves), views: num(o.views), clicks: num(o.clicks), closes: num(o.closes), reach: num(o.reach), copies: num(o.copies) });
  return {
    totals: tot(t),
    days: arr(r.days).filter((d) => isDateKey(d.day)).map((d) => ({ day: d.day as string, ...tot(d) })),
    creatives: arr(r.creatives).map((c) => ({
      creative_id: String(c.creative_id ?? ""), serves: num(c.serves), views: num(c.views), clicks: num(c.clicks), closes: num(c.closes), copies: num(c.copies),
      ...(isFormat(c.format) ? { format: c.format } : {}),
    })),
    screens: arr(r.screens).filter((s) => SCREENS.includes(s.screen as AdScreen)).map((s) => ({ screen: s.screen as AdScreen, views: num(s.views), clicks: num(s.clicks) })),
    cities: arr(r.cities).map((c) => ({ city: typeof c.city === "string" && c.city.trim() ? c.city : null, views: num(c.views), clicks: num(c.clicks) })),
    reachFrozenAt: isoOrNull(r.reach_frozen_at),
    // ליד reach_frozen_at בראש התשובה (נקרא גם מתוך totals — אותה משמעות); רק true מפורש
    reachUpperBound: r.reach_upper_bound === true || t.reach_upper_bound === true,
    reports: parseReportCounts(r.reports),
  };
}

/** ADS-2ב1: מראים "העתקות קוד" רק כשיש בקמפיין מודעה עם קוד, או שכבר הועתק — בלי קוד זה תמיד 0 ורק רעש. */
export const showCopies = (rep: Pick<AdReport, "totals">, hasCoupon: boolean) => hasCoupon || rep.totals.copies > 0;
export const COPIES_LABEL = "העתקות קוד";

/** "12.01.2027" — היום לפי שעון ישראל. */
export function ilDateText(iso: string): string {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jerusalem", day: "2-digit", month: "2-digit", year: "numeric" }).formatToParts(new Date(iso));
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return `${g("day")}.${g("month")}.${g("year")}`;
}
/** סקירה #7: "עד 3,100" כש-"אנשים שונים" הוא לכל היותר; אחרת המספר עצמו. */
export const reachValueText = (rep: Pick<AdReport, "totals" | "reachUpperBound">) =>
  rep.reachUpperBound ? `עד ${fmtInt(rep.totals.reach)}` : fmtInt(rep.totals.reach);
/** למה "עד" — משפט קצר (במסך, בדוח להדפסה וב-CSV). */
export const REACH_UPPER_BOUND_TEXT = "\"אנשים שונים\" — לכל היותר: הקמפיין חזר לרוץ אחרי שההגשות הישנות שלו נמחקו, ומי שראה אותו גם לפני וגם אחרי נספר פעמיים. החשיפות וההקלקות מדויקות.";
/** החלטה 381: "אנשים שונים" והערים קפואים מאז שההגשות הישנות נמחקו. */
export const reachFrozenText = (iso: string) =>
  `"אנשים שונים" והחלוקה לפי עיר — נכון ל-${ilDateText(iso)}. באותו יום נמחקו ההגשות הישנות של הקמפיין (מדיניות שמירת הנתונים), והמספרים נשמרו כמו שהיו. מאז הם לא מתעדכנים.`;

export interface ReportMeta {
  advertiser: string;
  campaign: string;
  starts_on: string;
  ends_on: string;
  creatives: Record<string, string>;
  /** ADS-2א v2: הפורמט של כל מודעה (מהמודעה עצמה; ad_report של 230 עדיף). */
  creativeFormats?: Record<string, AdFormat>;
  /** ADS-2ב1: יש בקמפיין מודעה עם קוד קופון — עמודת "העתקות קוד" (גם כשהועתק כבר, בלי קוד היום). */
  hasCoupon?: boolean;
}

/**
 * CSV למפרסם — מספרים מצטברים בלבד: סה"כ, לפי יום, לפי פרסומת, לפי מסך ולפי עיר. בלי משתמשים ובלי בניינים.
 * ADS-2ב1: כשיש קוד קופון (או שכבר הועתק) — עמודה שביעית "העתקות קוד" בסה"כ ובכל פרסומת. בלי דיווחים: אלה לא למפרסם.
 */
export function reportCsv(meta: ReportMeta, rep: AdReport): string {
  const rows: CsvValue[][] = [];
  const copies = showCopies(rep, meta.hasCoupon === true);
  rows.push(["מפרסם", meta.advertiser, "", "", "", ""]);
  rows.push(["קמפיין", meta.campaign, "", "", "", ""]);
  rows.push(["תקופה", `${meta.starts_on} עד ${meta.ends_on}`, "", "", "", ""]);
  rows.push([]);
  rows.push(["סה\"כ", "חשיפות", "אנשים שונים", "הקלקות", "CTR", "סגירות", ...(copies ? [COPIES_LABEL] : [])]);
  rows.push(["", rep.totals.views, rep.totals.reach, rep.totals.clicks, fmtCtr(rep.totals.views, rep.totals.clicks), rep.totals.closes, ...(copies ? [rep.totals.copies] : [])]);
  if (rep.reachFrozenAt) rows.push(["", reachFrozenText(rep.reachFrozenAt), "", "", "", ""]);
  if (rep.reachUpperBound) rows.push(["", REACH_UPPER_BOUND_TEXT, "", "", "", ""]);
  rows.push([]);
  rows.push(["יום", "חשיפות", "אנשים שונים", "הקלקות", "CTR", "סגירות"]);
  for (const d of rep.days) rows.push([d.day, d.views, d.reach, d.clicks, fmtCtr(d.views, d.clicks), d.closes]);
  rows.push([]);
  // ADS-2א v2: העמודה השלישית (ריקה עד עכשיו) — הפורמט של המודעה.
  rows.push(["פרסומת", "חשיפות", "פורמט", "הקלקות", "CTR", "סגירות", ...(copies ? [COPIES_LABEL] : [])]);
  for (const c of rep.creatives) {
    const f = c.format ?? meta.creativeFormats?.[c.creative_id];
    rows.push([meta.creatives[c.creative_id] ?? "פרסומת", c.views, f ? FORMAT_INFO[f].label : "", c.clicks, fmtCtr(c.views, c.clicks), c.closes, ...(copies ? [c.copies] : [])]);
  }
  rows.push([]);
  rows.push(["מסך", "חשיפות", "", "הקלקות", "CTR", ""]);
  for (const s of rep.screens) rows.push([SCREEN_LABEL[s.screen], s.views, "", s.clicks, fmtCtr(s.views, s.clicks), ""]);
  rows.push([]);
  rows.push(["עיר", "חשיפות", "", "הקלקות", "CTR", ""]);
  for (const c of rep.cities) rows.push([c.city ?? "לא ידוע", c.views, "", c.clicks, fmtCtr(c.views, c.clicks), ""]);
  return toCsv(["דוח פרסומת — bloc", "", "", "", "", ""], rows);
}

/** שם קובץ בטוח: אותיות, ספרות ומקפים. */
export function reportFileName(campaign: string, today: string = ilTodayKey()): string {
  const slug = campaign.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "campaign";
  return `bloc-ad-report-${slug}-${today}.csv`;
}

// ── תמונה שהועלתה: לפי הבייטים עצמם, לא לפי מה שהדפדפן אמר ─────────────────
export type AdImageKind = { ext: "jpg" | "png" | "webp"; type: "image/jpeg" | "image/png" | "image/webp" };
export function sniffImage(b: Uint8Array): AdImageKind | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", type: "image/jpeg" };
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a)
    return { ext: "png", type: "image/png" };
  if (b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50)
    return { ext: "webp", type: "image/webp" };
  return null;
}
