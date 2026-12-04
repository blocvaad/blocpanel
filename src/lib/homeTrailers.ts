// src/lib/homeTrailers.ts — bloc HOME-14 (החלטה 980; SQL 280): הטריילרים של המדף "סרטים מומלצים" במסך הבית של bloc.
// bloc מוצא לבד את הטריילר הרשמי (הפיד הציבורי של הערוץ הרשמי ביוטיוב, ועם מפתח של YouTube גם סרטים ישנים) ובודק כל יום שהוא
// עוד קיים. כאן הצוות רואה מה נמצא לכל סרט ברשימה של bloc, מדביק טריילר לסרט שאין לו (או מתקן טריילר לא נכון), או מוריד אותו.
// הכל דרך bloc (/api/internal/home-movies, חתום: trailers / set_trailer / clear_trailer). אין כאן מסד ואין תמונות.
// panel 49 (bloc HOME-15, החלטה 998; הבעלים 04/12 03:17: "למה אני לא רואה את הטריילרים באפליקציה עצמה"): find_trailers — "חיפוש
// עכשיו": bloc מריץ מיד את החיפוש של הקרון היומי (עד 45 שניות; עם מפתח YouTube — הסרטים שחסרים, עד 40 בפעם: כל חיפוש עולה ממכסת היום של YouTube) ומחזיר כמה נמצאו.
import { z } from "zod";
import { YT_ID_RE, youtubeIdOf } from "@/lib/homeMovies";

const KEY_RE = /^[a-z0-9-]{2,60}$/;
const LENGTH_RE = /^[0-5]?\d:[0-5]\d$/;

export const trailerActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("set_trailer"), key: z.string().regex(KEY_RE), youtube: z.string().trim().min(11).max(200),
    length: z.union([z.string().regex(LENGTH_RE), z.null()]),
  }).strict(),
  z.object({ action: z.literal("clear_trailer"), key: z.string().regex(KEY_RE) }).strict(),
  z.object({ action: z.literal("find_trailers") }).strict(),
]);
export type TrailerAction = z.infer<typeof trailerActionSchema>;

export type TrailerGroup = "new" | "hit" | "family" | "classic" | "israeli";
export type TrailerSource = "rss" | "api" | "panel";
export interface TrailerInfo { youtube_id: string; source: TrailerSource; length: string | null; state: "ok" | "gone"; found_at: string; checked_at: string | null }
export interface TrailerMovie { key: string; title: string; year: number; group: TrailerGroup; release: string | null; official: boolean; trailer: TrailerInfo | null }

const GROUPS: readonly TrailerGroup[] = ["new", "hit", "family", "classic", "israeli"];
const SOURCES: readonly TrailerSource[] = ["rss", "api", "panel"];

export function isTrailerInfo(x: unknown): x is TrailerInfo {
  const t = x as TrailerInfo | null;
  return !!t && typeof t === "object" && typeof t.youtube_id === "string" && YT_ID_RE.test(t.youtube_id) && SOURCES.includes(t.source)
    && (t.state === "ok" || t.state === "gone") && (t.length === null || (typeof t.length === "string" && LENGTH_RE.test(t.length)));
}

export function isTrailerMovie(x: unknown): x is TrailerMovie {
  const m = x as TrailerMovie | null;
  return !!m && typeof m === "object" && typeof m.key === "string" && KEY_RE.test(m.key) && typeof m.title === "string" && m.title.length > 0
    && typeof m.year === "number" && GROUPS.includes(m.group) && typeof m.official === "boolean" && (m.trailer === null || isTrailerInfo(m.trailer));
}

/** "חיפוש עכשיו": מה bloc מצא בריצה (בערוץ הרשמי, ב-YouTube API, כמה נבדקו וכמה ירדו), והאם יש לו מפתח של YouTube. */
export interface FoundStats { rss: number; api: number; gone: number; checked: number }
const count = (x: unknown) => typeof x === "number" && Number.isInteger(x) && x >= 0 && x <= 10_000;
export function isFoundStats(x: unknown): x is FoundStats {
  const f = x as FoundStats | null;
  return !!f && typeof f === "object" && count(f.rss) && count(f.api) && count(f.gone) && count(f.checked);
}
/** כמה מחכים ל-bloc בחיפוש (הוא עוצר אחרי 45 שניות; הנתיב כאן רץ עד 60). */
export const FIND_TIMEOUT_MS = 55_000;

/** התוצאה של "חיפוש עכשיו", במשפט אחד או שניים. */
export function foundText(f: FoundStats, key: boolean): string {
  const added = f.rss + f.api;
  const where = f.rss && f.api ? ` (${f.rss} בערוץ הרשמי, ${f.api} ב-YouTube API)` : "";
  const head = added === 0 ? "לא נמצאו טריילרים חדשים הפעם."
    : added === 1 ? "נמצא טריילר חדש אחד."
    : `נמצאו ${added} טריילרים חדשים${where}.`;
  const gone = f.gone > 0 ? ` ${f.gone === 1 ? "סרטון אחד ירד" : `${f.gone} סרטונים ירדו`} מיוטיוב ולא יוצגו.` : "";
  const noKey = key ? "" : " בלי מפתח YouTube ב-bloc (YOUTUBE_API_KEY ב-Vercel) נמצאים רק סרטים חדשים מהערוץ הרשמי; עם המפתח נמצא גם הטריילר של סרט ישן.";
  return `${head}${gone}${noKey}`;
}

/** הקבוצות במסך, לפי הסדר של המדף. */
export const TRAILER_GROUP_LABEL: Record<TrailerGroup, string> = {
  new: "חדשים בקולנוע ובקרוב", hit: "להיטי השנה", israeli: "קולנוע ישראלי", classic: "קלאסיקות", family: "לכל המשפחה",
};
export const TRAILER_GROUP_ORDER: readonly TrailerGroup[] = ["new", "hit", "israeli", "classic", "family"];

/** מה מצב הטריילר של סרט, במילים (לתג) ובצבע. */
export function trailerStateOf(m: Pick<TrailerMovie, "trailer" | "official">): { tone: "ok" | "warn" | "muted"; text: string } {
  const t = m.trailer;
  if (!t) return m.official
    ? { tone: "muted", text: "עוד לא נמצא" }
    : { tone: "warn", text: "אין ערוץ רשמי: להדביק כאן" };
  if (t.state === "gone") return { tone: "warn", text: "הסרטון ירד מיוטיוב" };
  if (t.source === "panel") return { tone: "ok", text: "טריילר של הצוות" };
  if (t.source === "api") return { tone: "ok", text: "נמצא ב-YouTube API" };
  return { tone: "ok", text: "נמצא בערוץ הרשמי" };
}

/** ההסבר בראש המסך. */
export const TRAILERS_TEXT = "bloc מוצא לבד את הטריילר הרשמי של כל סרט ברשימה: סרט חדש מהערוץ הרשמי ביוטיוב, וסרט ישן רק כשיש ב-bloc מפתח של YouTube (YOUTUBE_API_KEY). כל יום נבדק שהסרטון עוד קיים, ו\"חיפוש עכשיו\" מריץ את החיפוש מיד. סרט שאין לו ערוץ רשמי, או טריילר שנמצא לא נכון: מדביקים כאן קישור, והקרון לא מחליף אותו.";
export const TRAILERS_SQL_MISSING_TEXT = "SQL 280 עוד לא רץ ב-bloc. אחרי שהוא רץ, הטריילרים של המדף יופיעו כאן.";

/** כשל מ-bloc → מה שהמסך אומר (עברית), סטטוס וקוד. */
export function trailerFailure(r: { status: number; error: string; code?: string }): { status: number; code: string; error: string } {
  const code = r.code ?? "";
  if (r.status === 503 && code === "sql_missing") return { status: 503, code, error: TRAILERS_SQL_MISSING_TEXT };
  if (r.status === 400 && code === "youtube_invalid") return { status: 400, code, error: "הקישור ליוטיוב לא מזוהה. הדביקו קישור לסרטון (youtube.com/watch או youtu.be)." };
  if (r.status === 404) return { status: 404, code: code || "not_found", error: "הסרט או הטריילר כבר לא קיימים ב-bloc. רעננו את הדף." };
  if (r.status === 403) return { status: 403, code: code || "forbidden", error: "bloc סירב: שינוי טריילר מותר למנהל ולסופר-אדמין בלבד." };
  if (r.status === 400) return { status: 400, code: code || "invalid", error: "bloc דחה את הבקשה כלא תקינה. בדקו את הקישור ואת האורך." };
  if (/[֐-׿]/.test(r.error)) return { status: r.status >= 400 ? r.status : 502, code: code || "failed", error: r.error };
  return { status: r.status >= 400 ? r.status : 502, code: code || "failed", error: "הפעולה נכשלה ב-bloc. רעננו את הדף ובדקו." };
}

/** הטופס → הבקשה, או המשפט של השדה שלא תקין (bloc בודק שוב). */
export function trailerBodyOf(key: string, youtube: string, length: string): { ok: true; body: Extract<TrailerAction, { action: "set_trailer" }> } | { ok: false; field: "youtube" | "length"; text: string } {
  const yt = youtubeIdOf(youtube);
  if (!yt) return { ok: false, field: "youtube", text: "הקישור ליוטיוב לא מזוהה. הדביקו קישור לטריילר (youtube.com/watch או youtu.be)." };
  const l = length.trim();
  if (l && !LENGTH_RE.test(l)) return { ok: false, field: "length", text: "אורך הטריילר בדקות ושניות, למשל 2:31." };
  return { ok: true, body: { action: "set_trailer", key, youtube: yt, length: l || null } };
}
