// bloc HOME-14 (החלטה 980; SQL 280) — הטריילרים של המדף "סרטים מומלצים": הסכמה של הבקשה, מה שחוזר מ-bloc, המצב במילים, הכשלים, הטופס.
import { describe, it, expect } from "vitest";
import {
  FIND_TIMEOUT_MS, TRAILERS_SQL_MISSING_TEXT, TRAILERS_TEXT, TRAILER_GROUP_LABEL, TRAILER_GROUP_ORDER, foundText, isFoundStats, isTrailerInfo, isTrailerMovie, trailerActionSchema, trailerBodyOf, trailerFailure, trailerStateOf,
  type TrailerMovie,
} from "../homeTrailers";

const T = { youtube_id: "AAAAAAAAAA1", source: "rss", length: "2:31", state: "ok", found_at: "2026-12-01T06:00:00Z", checked_at: null } as const;
const M = (o: Partial<TrailerMovie> = {}): TrailerMovie => ({ key: "hexed", title: "הקס: עולם מכושף", year: 2026, group: "new", release: "2026-12-03", official: true, trailer: { ...T }, ...o });

describe("the request", () => {
  it("set: a key of the list, a link (11 to 200), a length or null; clear: a key; nothing else", () => {
    expect(trailerActionSchema.safeParse({ action: "set_trailer", key: "hexed", youtube: "https://youtu.be/AAAAAAAAAA1", length: "2:31" }).success).toBe(true);
    expect(trailerActionSchema.safeParse({ action: "set_trailer", key: "hexed", youtube: "AAAAAAAAAA1", length: null }).success).toBe(true);
    expect(trailerActionSchema.safeParse({ action: "clear_trailer", key: "givat-halfon" }).success).toBe(true);
    for (const bad of [
      { action: "set_trailer", key: "Hexed", youtube: "AAAAAAAAAA1", length: null },
      { action: "set_trailer", key: "hexed", youtube: "short", length: null },
      { action: "set_trailer", key: "hexed", youtube: "AAAAAAAAAA1", length: "2:61" },
      { action: "set_trailer", key: "hexed", youtube: "AAAAAAAAAA1", length: null, actor: "x" },
      { action: "clear_trailer", key: "a" },
      { action: "delete", key: "hexed" },
    ]) expect([JSON.stringify(bad), trailerActionSchema.safeParse(bad).success]).toEqual([JSON.stringify(bad), false]);
  });
});

describe("what bloc returns", () => {
  it("a movie row: a key, a title, a group of the shelf, official or not, a trailer in a known shape or null", () => {
    expect(isTrailerMovie(M())).toBe(true);
    expect(isTrailerMovie(M({ trailer: null, official: false }))).toBe(true);
    for (const bad of [null, {}, M({ key: "X!" }), M({ title: "" }), M({ group: "drama" as never }), M({ trailer: { ...T, youtube_id: "<script>" } }),
      M({ trailer: { ...T, source: "web" as never } }), M({ trailer: { ...T, state: "bad" as never } }), M({ trailer: { ...T, length: "long" } })]) {
      expect(isTrailerMovie(bad)).toBe(false);
    }
    expect(isTrailerInfo({ ...T, source: "panel", state: "gone", length: null })).toBe(true);
  });
});

describe("the words", () => {
  it("the state of each movie: found in the official channel / by the API / the staff's / gone / not yet / no official channel", () => {
    expect(trailerStateOf(M())).toEqual({ tone: "ok", text: "נמצא בערוץ הרשמי" });
    expect(trailerStateOf(M({ trailer: { ...T, source: "api" } }))).toEqual({ tone: "ok", text: "נמצא ב-YouTube API" });
    expect(trailerStateOf(M({ trailer: { ...T, source: "panel" } }))).toEqual({ tone: "ok", text: "טריילר של הצוות" });
    expect(trailerStateOf(M({ trailer: { ...T, state: "gone" } }))).toEqual({ tone: "warn", text: "הסרטון ירד מיוטיוב" });
    expect(trailerStateOf(M({ trailer: null }))).toEqual({ tone: "muted", text: "עוד לא נמצא" });
    expect(trailerStateOf(M({ trailer: null, official: false }))).toEqual({ tone: "warn", text: "אין ערוץ רשמי: להדביק כאן" });
  });
  it("the groups in the order of the shelf, each named", () => {
    expect([...TRAILER_GROUP_ORDER]).toEqual(["new", "hit", "israeli", "classic", "family"]);
    for (const g of TRAILER_GROUP_ORDER) expect(TRAILER_GROUP_LABEL[g]).toMatch(/[א-ת]/);
  });
  it("a failure of bloc in words: before SQL 280, a link not recognized, gone, refused, invalid, bloc's own Hebrew, anything else", () => {
    expect(trailerFailure({ status: 503, code: "sql_missing", error: "x" })).toEqual({ status: 503, code: "sql_missing", error: TRAILERS_SQL_MISSING_TEXT });
    expect(TRAILERS_SQL_MISSING_TEXT).toContain("SQL 280");
    expect(trailerFailure({ status: 400, code: "youtube_invalid", error: "x" }).error).toContain("הקישור ליוטיוב לא מזוהה");
    expect(trailerFailure({ status: 404, code: "not_found", error: "x" }).error).toBe("הסרט או הטריילר כבר לא קיימים ב-bloc. רעננו את הדף.");
    expect(trailerFailure({ status: 403, error: "x" })).toMatchObject({ code: "forbidden" });
    expect(trailerFailure({ status: 400, code: "invalid", error: "x" }).error).toContain("לא תקינה");
    expect(trailerFailure({ status: 502, error: "bloc לא ענה" })).toEqual({ status: 502, code: "failed", error: "bloc לא ענה" });
    expect(trailerFailure({ status: 0, error: "offline" })).toEqual({ status: 502, code: "failed", error: "הפעולה נכשלה ב-bloc. רעננו את הדף ובדקו." });
  });
});

describe("the form", () => {
  it("a link → the id; a length or nothing; a bad link / length → the field and the sentence", () => {
    expect(trailerBodyOf("hexed", " https://www.youtube.com/watch?v=AAAAAAAAAA1&t=3 ", "")).toEqual({ ok: true, body: { action: "set_trailer", key: "hexed", youtube: "AAAAAAAAAA1", length: null } });
    expect(trailerBodyOf("hexed", "youtu.be/AAAAAAAAAA1", " 2:05 ")).toEqual({ ok: true, body: { action: "set_trailer", key: "hexed", youtube: "AAAAAAAAAA1", length: "2:05" } });
    expect(trailerBodyOf("hexed", "https://vimeo.com/123", "")).toMatchObject({ ok: false, field: "youtube" });
    expect(trailerBodyOf("hexed", "AAAAAAAAAA1", "2 דקות")).toMatchObject({ ok: false, field: "length", text: "אורך הטריילר בדקות ושניות, למשל 2:31." });
  });
});

// panel 49 (bloc HOME-15, החלטה 998; הבעלים 04/12: "למה אני לא רואה את הטריילרים באפליקציה עצמה") — "חיפוש עכשיו".
describe("the search now", () => {
  it("the request is the action alone (no key, no actor from the screen)", () => {
    expect(trailerActionSchema.safeParse({ action: "find_trailers" }).success).toBe(true);
    for (const bad of [{ action: "find_trailers", key: "hexed" }, { action: "find_trailers", actor: "x" }, { action: "find" }])
      expect([JSON.stringify(bad), trailerActionSchema.safeParse(bad).success]).toEqual([JSON.stringify(bad), false]);
  });
  it("what bloc found: four whole counts, none negative or absurd", () => {
    expect(isFoundStats({ rss: 2, api: 5, gone: 1, checked: 30 })).toBe(true);
    expect(isFoundStats({ rss: 0, api: 0, gone: 0, checked: 0 })).toBe(true);
    for (const bad of [null, {}, { rss: 1, api: 1, gone: 1 }, { rss: -1, api: 0, gone: 0, checked: 0 }, { rss: 1.5, api: 0, gone: 0, checked: 0 },
      { rss: "1", api: 0, gone: 0, checked: 0 }, { rss: 0, api: 20_000, gone: 0, checked: 0 }]) expect([JSON.stringify(bad), isFoundStats(bad)]).toEqual([JSON.stringify(bad), false]);
  });
  it("the result in words: how many, from where, what went away, and what is missing without a YouTube key", () => {
    expect(foundText({ rss: 2, api: 5, gone: 0, checked: 10 }, true)).toBe("נמצאו 7 טריילרים חדשים (2 בערוץ הרשמי, 5 ב-YouTube API).");
    expect(foundText({ rss: 1, api: 0, gone: 0, checked: 3 }, true)).toBe("נמצא טריילר חדש אחד.");
    expect(foundText({ rss: 0, api: 4, gone: 0, checked: 3 }, true)).toBe("נמצאו 4 טריילרים חדשים.");
    expect(foundText({ rss: 0, api: 0, gone: 2, checked: 9 }, true)).toBe("לא נמצאו טריילרים חדשים הפעם. 2 סרטונים ירדו מיוטיוב ולא יוצגו.");
    expect(foundText({ rss: 0, api: 0, gone: 1, checked: 9 }, true)).toContain("סרטון אחד ירד מיוטיוב");
    const noKey = foundText({ rss: 3, api: 0, gone: 0, checked: 3 }, false);
    expect(noKey).toContain("נמצאו 3 טריילרים חדשים.");
    expect(noKey).toContain("YOUTUBE_API_KEY");
    expect(noKey).not.toContain("—");
  });
  it("the screen says the search exists; bloc stops at 45 seconds and the panel waits 55", () => {
    expect(TRAILERS_TEXT).toContain('"חיפוש עכשיו" מריץ את החיפוש מיד');
    expect(FIND_TIMEOUT_MS).toBe(55_000);
  });
});
