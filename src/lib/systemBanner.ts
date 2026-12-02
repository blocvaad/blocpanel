// src/lib/systemBanner.ts — באנר המערכת (bloc PANEL-OPS-1, החלטה 924; ביקורת הפאנל #7).
//
// עד עכשיו הודעה מהפאנל הגיעה רק לבניינים (broadcast), ובתקלה ארוכה לא הייתה דרך להודיע לכולם — גם לספקים, לחברות ולמי
// שלא מצליח להיכנס. עכשיו: באנר אחד חי בכל רגע, עם חומרה (הודעה / שימו לב / תקלה), קהל ותוקף עד 7 ימים; bloc מציג אותו בראש
// האפליקציה, פורטל הספקים, מסך הכניסה ודף הבית הציבורי (system_banners, SQL 276; /api/internal/system-banner).
// צפייה — כולם (banner.read); פרסום וסיום — מנהל ומעלה (banner.manage). כאן: התוויות, משכי הזמן, והתרגום של כשלי bloc.
export type BannerSeverity = "info" | "warning" | "critical";
export type BannerAudience = "all" | "residents" | "committee" | "companies" | "suppliers";
export type BannerRecord = {
  id: string; message: string; severity: BannerSeverity; audience: BannerAudience; starts_at: string; ends_at: string;
  created_by_email?: string; created_at?: string; ended_at: string | null; ended_by_email?: string | null;
};

export const SEVERITY_LABEL: Record<BannerSeverity, string> = { info: "הודעה", warning: "שימו לב", critical: "תקלה" };
/** הכותרת שהמשתמשים רואים מעל הטקסט — כמו BANNER_TITLES של bloc. */
export const SEVERITY_TITLE: Record<BannerSeverity, string> = { info: "הודעה מצוות bloc", warning: "שימו לב", critical: "תקלה" };
export const SEVERITY_COLOR: Record<BannerSeverity, string> = { info: "#3b82f6", warning: "#f59e0b", critical: "#ef4444" };
export const AUDIENCE_LABEL: Record<BannerAudience, string> = {
  all: "כולם (גם מסך הכניסה)", residents: "דיירים והוועד", committee: "ועדים וחברות ניהול", companies: "חברות ניהול", suppliers: "ספקים",
};
export const BANNER_DURATIONS: ReadonlyArray<{ hours: number; label: string }> = [
  { hours: 1, label: "שעה" }, { hours: 3, label: "3 שעות" }, { hours: 6, label: "6 שעות" }, { hours: 12, label: "12 שעות" },
  { hours: 24, label: "יום" }, { hours: 48, label: "יומיים" }, { hours: 72, label: "3 ימים" }, { hours: 168, label: "שבוע" },
];
export const BANNER_MESSAGE_MAX = 200;

export function isLive(b: Pick<BannerRecord, "starts_at" | "ends_at" | "ended_at">, now: Date = new Date()): boolean {
  if (b.ended_at) return false;
  const s = Date.parse(b.starts_at), e = Date.parse(b.ends_at), t = now.getTime();
  return Number.isFinite(s) && Number.isFinite(e) && s <= t && t < e;
}

/** בלי המיילים של הצוות — למי שאין לו banner.manage. pure. */
export function withoutStaffEmails(b: BannerRecord): BannerRecord {
  const { created_by_email: _c, ended_by_email: _e, ...rest } = b;
  void _c; void _e;
  return { ...rest, ended_at: b.ended_at };
}

export const BANNER_SQL_MISSING_TEXT = "באנר המערכת יפעל אחרי ש-SQL 276 ירוץ ב-Supabase.";

/** כשל של bloc → משפט לצוות. pure. */
export function bannerFailure(r: { status: number; error: string; code?: string }): { status: number; code: string; error: string } {
  const code = r.code ?? "";
  if (r.status === 503 && code === "sql_missing") return { status: 503, code, error: BANNER_SQL_MISSING_TEXT };
  if (r.status === 409 && code === "already_ended") return { status: 409, code, error: "הבאנר כבר הסתיים. רעננו את הדף." };
  if (r.status === 403) return { status: 403, code: code || "forbidden", error: "bloc סירב: פרסום וסיום מותרים למנהל ולסופר-אדמין בלבד." };
  if (r.status === 400) return { status: 400, code: code || "invalid", error: "bloc דחה את הבקשה כלא תקינה. בדקו את הטקסט ונסו שוב." };
  if (/[֐-׿]/.test(r.error)) return { status: r.status >= 400 ? r.status : 502, code: code || "failed", error: r.error };
  return { status: r.status >= 400 ? r.status : 502, code: code || "failed", error: "הפעולה נכשלה ב-bloc. רעננו את הדף ובדקו לפני שמנסים שוב." };
}
