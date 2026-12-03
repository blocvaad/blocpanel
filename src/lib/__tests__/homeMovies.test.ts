// bloc HOME-12 (החלטה 947) — "סרט הערב" בפאנל: הסכמה, מה שחוזר מ-bloc, המזהה של יוטיוב (כמו bloc lib/home12/movie), הטופס,
// הימים במסך, המילים לכל כשל, והחלפה ב-19:00 בשעון ישראל.
import { describe, it, expect } from "vitest";
import {
  MOVIES_SQL_MISSING_TEXT, YT_ID_RE, isMovieRecord, movieActionSchema, movieBodyOf, movieCurrentDay, movieDayLabel, movieDays, movieFailure,
  movieFormFrom, movieSavedWords, youtubeIdOf, type MovieRecord,
} from "../homeMovies";
import { addDaysKey, ilTodayKey } from "../broadcasts";

const ID = "9f000000-0000-4000-8000-000000000001";
const movie = (o: Partial<MovieRecord> = {}): MovieRecord => ({
  id: ID, show_on: "2026-12-03", title: "הדרך הביתה", year: 2025, genre: "הרפתקה", ages: "לכל המשפחה", blurb: "משפט שלנו",
  youtube_id: "dQw4w9WgXcQ", preview_start: 30, trailer_length: "2:31", ...o,
});

describe("the YouTube id — the same rules as bloc (lib/home12/movie.youtubeId)", () => {
  it("watch / youtu.be / embed / shorts / live / music / the id itself; anything else → null", () => {
    for (const s of [
      "dQw4w9WgXcQ", "https://www.youtube.com/watch?v=dQw4w9WgXcQ", "youtube.com/watch?v=dQw4w9WgXcQ&t=30", "https://youtu.be/dQw4w9WgXcQ?si=x",
      "https://www.youtube.com/embed/dQw4w9WgXcQ", "https://youtube.com/shorts/dQw4w9WgXcQ", "https://www.youtube.com/live/dQw4w9WgXcQ",
      "https://m.youtube.com/watch?v=dQw4w9WgXcQ", "https://music.youtube.com/watch?v=dQw4w9WgXcQ", "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
      "  dQw4w9WgXcQ  ",
    ]) expect(youtubeIdOf(s), s).toBe("dQw4w9WgXcQ");
    for (const s of ["", "dQw4w9WgXc", "dQw4w9WgXcQQ", "https://vimeo.com/123456789", "https://evil.com/watch?v=dQw4w9WgXcQ", "https://youtube.com/watch?v=short",
      "https://youtube.com/channel/dQw4w9WgXcQ", "javascript:alert(1)", "https://youtu.be/"]) expect(youtubeIdOf(s), s).toBeNull();
    expect(YT_ID_RE.test("a_b-c_d-e_f")).toBe(true);
  });
});

describe("the schema and the record", () => {
  it("save: strict, every field in its range; delete: an id", () => {
    const ok = { action: "save", show_on: "2026-12-03", title: "x", year: 2025, genre: null, ages: null, blurb: null, youtube: "dQw4w9WgXcQ", preview_start: 30, trailer_length: null };
    expect(movieActionSchema.safeParse(ok).success).toBe(true);
    expect(movieActionSchema.safeParse({ ...ok, id: ID }).success).toBe(true);
    for (const bad of [{ title: "" }, { title: "x".repeat(81) }, { year: 1899 }, { year: 2101 }, { year: 2025.5 }, { genre: "x".repeat(31) }, { ages: "x".repeat(31) },
      { blurb: "x".repeat(241) }, { youtube: "short" }, { preview_start: -1 }, { preview_start: 3601 }, { trailer_length: "2:61" }, { trailer_length: "60:00" },
      { show_on: "3.12.2026" }, { id: "nope" }, { extra: 1 }]) expect(movieActionSchema.safeParse({ ...ok, ...bad }).success, JSON.stringify(bad)).toBe(false);
    expect(movieActionSchema.safeParse({ action: "delete", id: ID }).success).toBe(true);
    expect(movieActionSchema.safeParse({ action: "delete", id: ID, more: 1 }).success).toBe(false);
    expect(movieActionSchema.safeParse({ action: "list" }).success).toBe(false);
  });
  it("isMovieRecord: the shape bloc returns; a bad day, a bad id, a missing title → no", () => {
    expect(isMovieRecord(movie())).toBe(true);
    expect(isMovieRecord(movie({ year: null, genre: null, ages: null, blurb: null, trailer_length: null }))).toBe(true);
    for (const bad of [{ show_on: "2026-12-3" }, { youtube_id: "nope" }, { title: 5 as unknown as string }, { preview_start: "30" as unknown as number }, { id: 1 as unknown as string }])
      expect(isMovieRecord(movie(bad)), JSON.stringify(bad)).toBe(false);
    expect(isMovieRecord(null)).toBe(false);
  });
});

describe("the failure words", () => {
  it("SQL missing, a taken day, a bad link, gone, forbidden, invalid; Hebrew from bloc passes; English → a sentence", () => {
    expect(movieFailure({ status: 503, error: "x", code: "sql_missing" })).toEqual({ status: 503, code: "sql_missing", error: MOVIES_SQL_MISSING_TEXT });
    expect(movieFailure({ status: 409, error: "x", code: "day_taken" }).error).toContain("כבר יש סרט ביום הזה");
    expect(movieFailure({ status: 400, error: "x", code: "youtube_invalid" }).error).toContain("הקישור ליוטיוב לא מזוהה");
    expect(movieFailure({ status: 404, error: "x" })).toMatchObject({ status: 404, code: "not_found" });
    expect(movieFailure({ status: 403, error: "x" }).error).toContain("למנהל ולסופר-אדמין");
    expect(movieFailure({ status: 400, error: "x", code: "invalid" }).error).toContain("לא תקינה");
    expect(movieFailure({ status: 500, error: "תקלה ב-bloc" })).toEqual({ status: 500, code: "failed", error: "תקלה ב-bloc" });
    expect(movieFailure({ status: 0, error: "fetch failed" })).toEqual({ status: 502, code: "failed", error: "הפעולה נכשלה ב-bloc. רעננו את הדף ובדקו." });
  });
});

describe("the form", () => {
  it("a movie → the form → the same body back (with its id)", () => {
    const f = movieFormFrom(movie(), "2026-12-03");
    expect(f).toEqual({ id: ID, show_on: "2026-12-03", title: "הדרך הביתה", year: "2025", genre: "הרפתקה", ages: "לכל המשפחה", blurb: "משפט שלנו",
      youtube: "dQw4w9WgXcQ", preview_start: "30", trailer_length: "2:31" });
    const b = movieBodyOf(f);
    expect(b).toEqual({ ok: true, body: { action: "save", id: ID, show_on: "2026-12-03", title: "הדרך הביתה", year: 2025, genre: "הרפתקה", ages: "לכל המשפחה",
      blurb: "משפט שלנו", youtube: "dQw4w9WgXcQ", preview_start: 30, trailer_length: "2:31" } });
    expect(b.ok && movieActionSchema.safeParse(b.body).success).toBe(true);
  });
  it("an empty form for a day: no id, start at 30; empty optional fields → null; a link → the id; spaces folded", () => {
    const f = { ...movieFormFrom(null, "2026-12-09"), title: "  סרט   חדש ", youtube: "https://youtu.be/dQw4w9WgXcQ", genre: "  ", preview_start: "" };
    expect(movieFormFrom(null, "2026-12-09")).toEqual({ show_on: "2026-12-09", title: "", year: "", genre: "", ages: "", blurb: "", youtube: "", preview_start: "30", trailer_length: "" });
    const b = movieBodyOf(f);
    expect(b).toEqual({ ok: true, body: { action: "save", show_on: "2026-12-09", title: "סרט חדש", year: null, genre: null, ages: null, blurb: null,
      youtube: "dQw4w9WgXcQ", preview_start: 30, trailer_length: null } });
    expect(b.ok && "id" in b.body).toBe(false);
  });
  it("each bad field → that field and its sentence (the first one)", () => {
    const base = { ...movieFormFrom(null, "2026-12-09"), title: "x", youtube: "dQw4w9WgXcQ" };
    const cases: Array<[Record<string, string>, string]> = [
      [{ show_on: "" }, "show_on"], [{ title: "   " }, "title"], [{ title: "x".repeat(81) }, "title"], [{ year: "99" }, "year"], [{ year: "2025.5" }, "year"],
      [{ year: "abcd" }, "year"], [{ genre: "x".repeat(31) }, "genre"], [{ ages: "x".repeat(31) }, "ages"], [{ blurb: "x".repeat(241) }, "blurb"],
      [{ youtube: "https://vimeo.com/1" }, "youtube"], [{ preview_start: "-1" }, "preview_start"], [{ preview_start: "3601" }, "preview_start"],
      [{ preview_start: "1.5" }, "preview_start"], [{ trailer_length: "231" }, "trailer_length"], [{ trailer_length: "2:61" }, "trailer_length"],
    ];
    for (const [o, field] of cases) {
      const r = movieBodyOf({ ...base, ...o });
      expect(r.ok, JSON.stringify(o)).toBe(false);
      if (!r.ok) { expect(r.field, JSON.stringify(o)).toBe(field); expect(r.text).toMatch(/[א-ת]/); }
    }
    expect(movieBodyOf({ ...base, year: "1900", preview_start: "0", trailer_length: "59:59" }).ok).toBe(true);
    expect(movieBodyOf({ ...base, year: "2100", preview_start: "3600", trailer_length: "0:05" }).ok).toBe(true);
  });
});

describe("the days on the screen", () => {
  it("every movie, and each empty day of the coming week; by date", () => {
    const d = movieDays([movie({ show_on: "2026-12-05" }), movie({ id: "x2", show_on: "2026-11-30" }), movie({ id: "x3", show_on: "2026-12-20" })], "2026-12-03", addDaysKey);
    expect(d.map((x) => [x.day, !!x.movie])).toEqual([
      ["2026-11-30", true], ["2026-12-03", false], ["2026-12-04", false], ["2026-12-05", true], ["2026-12-06", false], ["2026-12-07", false],
      ["2026-12-08", false], ["2026-12-09", false], ["2026-12-20", true],
    ]);
    expect(movieDays([], "2026-12-30", addDaysKey).map((x) => x.day)).toEqual(["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04", "2027-01-05"]);
  });
  it("today / tomorrow / yesterday, else the weekday and the date", () => {
    expect(movieDayLabel("2026-12-03", "2026-12-03", addDaysKey)).toBe("היום");
    expect(movieDayLabel("2026-12-04", "2026-12-03", addDaysKey)).toBe("מחר");
    expect(movieDayLabel("2026-12-02", "2026-12-03", addDaysKey)).toBe("אתמול");
    expect(movieDayLabel("2026-12-08", "2026-12-03", addDaysKey)).toBe("יום שלישי 8.12");
    expect(movieSavedWords({ title: "הדרך הביתה", show_on: "2026-12-04" }, "2026-12-03", addDaysKey)).toBe('נשמר. "הדרך הביתה" עולה בבית ב-19:00, מחר.');
  });
  it("the movie on the home switches at 19:00 Israel time — before, still yesterday's (winter and summer time)", () => {
    expect(movieCurrentDay(new Date("2026-12-03T16:59:00Z"), ilTodayKey, addDaysKey)).toBe("2026-12-02"); // 18:59 IST
    expect(movieCurrentDay(new Date("2026-12-03T17:00:00Z"), ilTodayKey, addDaysKey)).toBe("2026-12-03"); // 19:00 IST
    expect(movieCurrentDay(new Date("2026-12-03T22:30:00Z"), ilTodayKey, addDaysKey)).toBe("2026-12-03"); // 00:30 on 04/12 → still 03/12
    expect(movieCurrentDay(new Date("2026-07-01T15:59:00Z"), ilTodayKey, addDaysKey)).toBe("2026-06-30"); // 18:59 IDT
    expect(movieCurrentDay(new Date("2026-07-01T16:00:00Z"), ilTodayKey, addDaysKey)).toBe("2026-07-01"); // 19:00 IDT
  });
});
