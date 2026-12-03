// src/lib/homeMovies.ts — bloc HOME-12 (החלטה 947): "סרט הערב" במסך הבית של bloc — הסרט לכל יום, שצוות bloc בוחר.
// הכל דרך bloc (/api/internal/home-movies, חתום). כאן: הסכמה של הטופס, מה שחוזר מ-bloc, והטקסט לכל כשל.
// הכללים של bloc (lib/home12/movie): המזהה של יוטיוב — 11 תווים, מקישור או ישיר; בלי תמונות (הכרטיס מצויר ב-bloc).
import { z } from "zod";

export const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const nullable = (max: number) => z.union([z.string().max(max), z.null()]);

export const movieActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("save"), id: z.string().uuid().optional(),
    show_on: z.string().regex(DATE_RE), title: z.string().trim().min(1).max(80), year: z.union([z.number().int().min(1900).max(2100), z.null()]),
    genre: nullable(30), ages: nullable(30), blurb: nullable(240), youtube: z.string().trim().min(11).max(200),
    preview_start: z.number().int().min(0).max(3600), trailer_length: z.union([z.string().regex(/^[0-5]?\d:[0-5]\d$/), z.null()]),
  }).strict(),
  z.object({ action: z.literal("delete"), id: z.string().uuid() }).strict(),
]);
export type MovieAction = z.infer<typeof movieActionSchema>;

export interface MovieRecord {
  id: string; show_on: string; title: string; year: number | null; genre: string | null; ages: string | null; blurb: string | null;
  youtube_id: string; preview_start: number; trailer_length: string | null; updated_at?: string | null;
  /** bloc HOME-13 (SQL 279): 'auto' — הקרון בחר מהרשימה של bloc; 'panel' / חסר — הצוות. */
  source?: "panel" | "auto" | null;
}

export function isMovieRecord(x: unknown): x is MovieRecord {
  const m = x as MovieRecord | null;
  return !!m && typeof m === "object" && typeof m.id === "string" && typeof m.show_on === "string" && DATE_RE.test(m.show_on)
    && typeof m.title === "string" && typeof m.youtube_id === "string" && YT_ID_RE.test(m.youtube_id) && typeof m.preview_start === "number";
}

export const MOVIES_SQL_MISSING_TEXT = "SQL 278 או 279 עוד לא רץ ב-bloc. אחרי שהם רצים, סרט הערב יעבוד מכאן.";
/** bloc HOME-13 (965): ההסבר בראש המסך — מה קורה לבד, ומה הצוות עושה. */
export const MOVIES_AUTO_TEXT = "כל 3 ימים bloc בוחר לבד סרט מהרשימה שלו, עם הטריילר מהערוץ הרשמי ביוטיוב. סרט שתשמרו כאן ליום מסוים מחליף את הבחירה האוטומטית של אותו יום.";

/** כשל מ-bloc → מה שהמסך אומר (עברית), סטטוס וקוד. */
export function movieFailure(r: { status: number; error: string; code?: string }): { status: number; code: string; error: string } {
  const code = r.code ?? "";
  if (r.status === 503 && code === "sql_missing") return { status: 503, code, error: MOVIES_SQL_MISSING_TEXT };
  if (r.status === 409 && code === "day_taken") return { status: 409, code, error: "כבר יש סרט ביום הזה. בחרו יום אחר, או ערכו את הסרט של אותו יום." };
  if (r.status === 400 && code === "youtube_invalid") return { status: 400, code, error: "הקישור ליוטיוב לא מזוהה. הדביקו קישור לסרטון (youtube.com/watch או youtu.be)." };
  if (r.status === 404) return { status: 404, code: code || "not_found", error: "הסרט כבר לא קיים. רעננו את הדף." };
  if (r.status === 403) return { status: 403, code: code || "forbidden", error: "bloc סירב: שמירה ומחיקה מותרות למנהל ולסופר-אדמין בלבד." };
  if (r.status === 400) return { status: 400, code: code || "invalid", error: "bloc דחה את הבקשה כלא תקינה. בדקו את השדות ונסו שוב." };
  if (/[֐-׿]/.test(r.error)) return { status: r.status >= 400 ? r.status : 502, code: code || "failed", error: r.error };
  return { status: r.status >= 400 ? r.status : 502, code: code || "failed", error: "הפעולה נכשלה ב-bloc. רעננו את הדף ובדקו." };
}

/** המזהה מקישור / מזהה (לתצוגה בטופס לפני השליחה; bloc בודק שוב). */
export function youtubeIdOf(input: string): string | null {
  const s = input.trim();
  if (YT_ID_RE.test(s)) return s;
  let u: URL;
  try { u = new URL(s.startsWith("http") ? s : `https://${s}`); } catch { return null; }
  const host = u.hostname.replace(/^www\.|^m\./, "");
  let id: string | null = null;
  if (host === "youtu.be") id = u.pathname.split("/")[1] ?? null;
  else if (host === "youtube.com" || host === "youtube-nocookie.com" || host === "music.youtube.com") {
    if (u.pathname === "/watch") id = u.searchParams.get("v");
    else { const m = u.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/?#]+)/); id = m ? m[1] : null; }
  }
  return id && YT_ID_RE.test(id) ? id : null;
}

// ── הטופס (המסך: components/homeStudio/HomeMoviesManager) ─────────────────────────────────────────────────────────────

export interface MovieForm {
  id?: string; show_on: string; title: string; year: string; genre: string; ages: string; blurb: string; youtube: string
  preview_start: string; trailer_length: string
}

/** סרט קיים → הטופס; בלי סרט — טופס ריק ליום שנבחר (התצוגה המקדימה מתחילה בשנייה 30, כמו ב-bloc). */
export function movieFormFrom(m: MovieRecord | null, day: string): MovieForm {
  if (!m) return { show_on: day, title: "", year: "", genre: "", ages: "", blurb: "", youtube: "", preview_start: "30", trailer_length: "" };
  return {
    id: m.id, show_on: m.show_on, title: m.title, year: m.year == null ? "" : String(m.year), genre: m.genre ?? "", ages: m.ages ?? "",
    blurb: m.blurb ?? "", youtube: m.youtube_id, preview_start: String(m.preview_start), trailer_length: m.trailer_length ?? "",
  };
}

export type MovieSave = Extract<MovieAction, { action: "save" }>;
const opt = (s: string) => { const t = s.replace(/\s+/g, " ").trim(); return t ? t : null; };

/** הטופס → הבקשה ל-bloc, או השדה הראשון שלא תקין והמשפט שלו (bloc בודק שוב). */
export function movieBodyOf(f: MovieForm): { ok: true; body: MovieSave } | { ok: false; field: keyof MovieForm; text: string } {
  if (!DATE_RE.test(f.show_on)) return { ok: false, field: "show_on", text: "בחרו יום." };
  const title = f.title.replace(/\s+/g, " ").trim();
  if (!title) return { ok: false, field: "title", text: "כתבו את שם הסרט." };
  if (title.length > 80) return { ok: false, field: "title", text: "השם ארוך מדי (עד 80 תווים)." };
  const y = f.year.trim();
  const year = y ? Number(y) : null;
  if (year !== null && (!Number.isInteger(year) || year < 1900 || year > 2100)) return { ok: false, field: "year", text: "השנה: ארבע ספרות, למשל 2024." };
  const genre = opt(f.genre), ages = opt(f.ages), blurb = opt(f.blurb);
  if (genre && genre.length > 30) return { ok: false, field: "genre", text: "הסוג ארוך מדי (עד 30 תווים)." };
  if (ages && ages.length > 30) return { ok: false, field: "ages", text: "\"למי מתאים\" ארוך מדי (עד 30 תווים)." };
  if (blurb && blurb.length > 240) return { ok: false, field: "blurb", text: "המשפט ארוך מדי (עד 240 תווים)." };
  const yt = youtubeIdOf(f.youtube);
  if (!yt) return { ok: false, field: "youtube", text: "הקישור ליוטיוב לא מזוהה. הדביקו קישור לטריילר (youtube.com/watch או youtu.be)." };
  const ps = f.preview_start.trim() === "" ? 30 : Number(f.preview_start.trim());
  if (!Number.isInteger(ps) || ps < 0 || ps > 3600) return { ok: false, field: "preview_start", text: "השנייה שממנה מתחילה התצוגה: מספר שלם בין 0 ל-3600." };
  const tl = f.trailer_length.trim();
  if (tl && !/^[0-5]?\d:[0-5]\d$/.test(tl)) return { ok: false, field: "trailer_length", text: "אורך הטריילר בדקות ושניות, למשל 2:31." };
  const body: MovieSave = {
    action: "save", show_on: f.show_on, title, year, genre, ages, blurb, youtube: yt, preview_start: ps, trailer_length: tl || null,
    ...(f.id ? { id: f.id } : {}),
  };
  return { ok: true, body };
}

export interface MovieDay { day: string; movie: MovieRecord | null }

/** הימים במסך: כל הסרטים שחזרו, ועוד כל יום בשבוע הקרוב (היום ועוד 6) שאין בו סרט — כדי לראות מה חסר. לפי התאריך. */
export function movieDays(movies: MovieRecord[], today: string, addDays: (key: string, n: number) => string): MovieDay[] {
  const byDay = new Map(movies.map((m) => [m.show_on, m] as const));
  const days = new Set<string>(byDay.keys());
  for (let i = 0; i < 7; i++) days.add(addDays(today, i));
  return [...days].sort().map((day) => ({ day, movie: byDay.get(day) ?? null }));
}

/** "היום" / "מחר" / "אתמול" / יום בשבוע ותאריך. */
export function movieDayLabel(day: string, today: string, addDays: (key: string, n: number) => string): string {
  if (day === today) return "היום";
  if (day === addDays(today, 1)) return "מחר";
  if (day === addDays(today, -1)) return "אתמול";
  const [y, m, d] = day.split("-").map(Number);
  const at = new Date(Date.UTC(y, m - 1, d, 12));
  const wd = new Intl.DateTimeFormat("he-IL", { weekday: "long", timeZone: "UTC" }).format(at);
  return `${wd} ${d}.${m}`;
}

/** בבית של bloc הסרט מתחלף כל ערב ב-19:00 בשעון ישראל (lib/home12/movie.movieEvening): לפני 19:00 מוצג עדיין של אתמול. */
export function movieCurrentDay(now: Date, todayKey: (d: Date) => string, addDays: (key: string, n: number) => string): string {
  const hm = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jerusalem", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);
  return hm >= "19:00" ? todayKey(now) : addDays(todayKey(now), -1);
}

/** אחרי שמירה: 'נשמר. "שם" עולה בבית ב-19:00, מחר.' */
export function movieSavedWords(m: Pick<MovieRecord, "title" | "show_on">, today: string, addDays: (key: string, n: number) => string): string {
  return `נשמר. "${m.title}" עולה בבית ב-19:00, ${movieDayLabel(m.show_on, today, addDays)}.`;
}
