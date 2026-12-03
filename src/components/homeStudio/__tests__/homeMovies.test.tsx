// bloc HOME-12 (החלטה 947) — המסך "סרט הערב" בפאנל, מרונדר לשרת (בפאנל אין happy-dom), עם הצורה המדויקת שהנתיב מחזיר
// (GET /api/home-movies → moviesStateFrom).
//   • טוען / נכשל / לפני SQL 278 / רשימה — מצבים שונים; כשל אף פעם לא נראה כמו "אין סרטים".
//   • הימים: הסרטים והימים הריקים בשבוע הקרוב; "מוצג עכשיו" על הסרט שבבית (אחרי 19:00 — של היום); עריכה ומחיקה רק למי שמנהל.
//   • הטופס: השדות, המזהה של יוטיוב לפני השליחה, קישור לא מזוהה; המחיקה שואלת לפני.
import { describe, it, expect, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }), usePathname: () => "/home-movies" }));
import { MoviesView, MovieEditor, DeleteMovie, moviesStateFrom, type MoviesState } from "../HomeMoviesManager";
import { movieFormFrom, type MovieRecord } from "@/lib/homeMovies";

const html = (el: any) => renderToStaticMarkup(el);
const ID = "9f000000-0000-4000-8000-000000000001";
const movie = (o: Partial<MovieRecord> = {}): MovieRecord => ({
  id: ID, show_on: "2026-12-03", title: "הדרך הביתה", year: 2025, genre: "הרפתקה", ages: "לכל המשפחה", blurb: "משפט שלנו",
  youtube_id: "dQw4w9WgXcQ", preview_start: 95, trailer_length: "2:31", ...o,
});
const noop = () => {};
const view = (state: MoviesState, o: { current?: string; note?: string | null } = {}) => html(createElement(MoviesView, {
  state, today: "2026-12-03", current: o.current ?? "2026-12-03", note: o.note ?? null, onRefresh: noop, onNew: noop, onEdit: noop, onDelete: noop,
}));

describe("the state from the reply", () => {
  it("the list; SQL 278 missing; a failure with bloc's words; a strange answer", () => {
    expect(moviesStateFrom(200, { movies: [movie(), { bad: 1 }], canManage: true })).toEqual({ phase: "ok", movies: [movie()], canManage: true });
    expect(moviesStateFrom(200, { movies: [], canManage: "yes" })).toEqual({ phase: "ok", movies: [], canManage: false });
    expect(moviesStateFrom(503, { error: "x", code: "sql_missing" })).toEqual({ phase: "missing" });
    expect(moviesStateFrom(502, { error: "bloc לא ענה", code: "failed" })).toEqual({ phase: "failed", error: "bloc לא ענה" });
    expect(moviesStateFrom(500, null)).toEqual({ phase: "failed", error: "הקריאה נכשלה. נסו שוב." });
    expect(moviesStateFrom(200, { ok: true })).toEqual({ phase: "failed", error: "התשובה לא בצורה המוכרת. רעננו את הדף." });
  });
});

describe("the screen", () => {
  it("loading, missing and failed are different, and none of them says 'no movie'", () => {
    const loading = view({ phase: "loading" });
    expect(loading).toContain("טוען את הסרטים");
    const missing = view({ phase: "missing" });
    expect(missing).toContain("SQL 278 או 279 עוד לא רץ ב-bloc");
    const failed = view({ phase: "failed", error: "bloc לא ענה" });
    expect(failed).toContain("bloc לא ענה");
    expect(failed).toContain("נסו שוב");
    for (const o of [loading, missing, failed]) { expect(o).not.toContain("אין סרט ליום הזה"); expect(o).not.toContain("data-movie-new"); }
  });
  it("the days: the movie with its details and the trailer link; the empty days of the week; 'shown now' on the current one", () => {
    const out = view({ phase: "ok", canManage: true, movies: [movie(), movie({ id: "9f000000-0000-4000-8000-000000000002", show_on: "2026-12-05", title: "סרט שני", year: null, genre: null, ages: null, blurb: null, trailer_length: null, preview_start: 30 })] });
    const days = [...out.matchAll(/data-movie-day="([0-9-]+)"/g)].map((m) => m[1]);
    expect(days).toEqual(["2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09"]);
    expect(out).toContain("הדרך הביתה (2025)");
    expect(out).toContain("הרפתקה · לכל המשפחה");
    expect(out).toContain('href="https://www.youtube.com/watch?v=dQw4w9WgXcQ"');
    expect(out).toContain("בבית מתחיל ב-1:35 · 2:31 דקות");
    expect(out).toContain("סרט שני");
    expect(out).not.toContain("סרט שני (");
    expect(out.match(/אין סרט ליום הזה/g)).toHaveLength(5);
    expect(out.match(/מוצג עכשיו/g)).toHaveLength(1);
    expect(out).toMatch(/data-movie-day="2026-12-03"[\s\S]*?מוצג עכשיו[\s\S]*?data-movie-day="2026-12-04"/);
    // "new movie" opens the first empty day from today; each empty day has its own button
    expect(out).toContain('data-movie-new="2026-12-04"');
    expect(out.match(/data-movie-add="/g)).toHaveLength(5);
    expect(out).toContain(`data-movie-edit="${ID}"`);
    expect(out).toContain(`data-movie-delete="${ID}"`);
    expect(out).toContain("כל ערב ב-19:00");
  });
  it("before 19:00 the home still shows yesterday's movie: 'shown now' moves to it", () => {
    const out = view({ phase: "ok", canManage: true, movies: [movie({ id: "9f000000-0000-4000-8000-000000000003", show_on: "2026-12-02", title: "של אתמול" }), movie()] }, { current: "2026-12-02" });
    expect(out).toMatch(/data-movie-day="2026-12-02"[\s\S]*?אתמול[\s\S]*?מוצג עכשיו[\s\S]*?data-movie-day="2026-12-03"/);
    expect(out.match(/מוצג עכשיו/g)).toHaveLength(1);
    // a past day has no "+ for this day"
    expect(out).not.toContain('data-movie-add="2026-12-02"');
  });
  it("a viewer sees the days without any button that changes something", () => {
    const out = view({ phase: "ok", canManage: false, movies: [movie()] });
    expect(out).toContain("הדרך הביתה");
    for (const a of ["data-movie-new", "data-movie-add", "data-movie-edit", "data-movie-delete"]) expect(out, a).not.toContain(a);
    expect(out).toContain("data-movies-refresh");
  });
  it("the note after saving shows; no long dash in what the screen says", () => {
    const out = view({ phase: "ok", canManage: true, movies: [] }, { note: 'נשמר. "x" עולה בבית ב-19:00, מחר.' });
    expect(out).toContain("עולה בבית ב-19:00, מחר.");
    const text = out.replace(/<[^>]+>/g, " ");
    expect(text).not.toContain("—");
  });
});

// bloc HOME-13 (החלטה 965): כל 3 ימים bloc בוחר לבד סרט מהרשימה שלו (source 'auto'); סרט של הצוות ליום מחליף אותו
describe("the movie bloc picked by itself (bloc HOME-13)", () => {
  it("the head says what happens by itself and what the staff does; an auto movie is marked, a staff movie is not", () => {
    const auto = movie({ id: "9f000000-0000-4000-8000-000000000003", show_on: "2026-12-04", title: "סרט אוטומטי", source: "auto" });
    const out = view({ phase: "ok", canManage: true, movies: [movie({ source: "panel" }), auto] });
    expect(out).toContain('data-movies-auto=""');
    expect(out).toContain("כל 3 ימים bloc בוחר לבד סרט מהרשימה שלו, עם הטריילר מהערוץ הרשמי ביוטיוב.");
    expect(out.match(/נבחר אוטומטית/g)).toHaveLength(1);
    expect(out).toMatch(/data-movie-day="2026-12-04"[\s\S]*?נבחר אוטומטית/);
    expect(out).not.toMatch(/data-movie-day="2026-12-03"[\s\S]*?נבחר אוטומטית[\s\S]*?data-movie-day="2026-12-04"/);
    // the staff can still edit or delete the auto movie (saving makes it theirs, in bloc)
    expect(out).toContain('data-movie-edit="9f000000-0000-4000-8000-000000000003"');
    // a movie without source (before bloc SQL 279) is the staff's
    expect(view({ phase: "ok", canManage: true, movies: [movie()] })).not.toContain("נבחר אוטומטית");
  });
  it("the state keeps the source bloc sent", () => {
    const st = moviesStateFrom(200, { movies: [movie({ source: "auto" })], canManage: false });
    expect(st).toEqual({ phase: "ok", movies: [movie({ source: "auto" })], canManage: false });
  });
});

describe("the editor and the delete question", () => {
  const editor = (form = movieFormFrom(movie(), "2026-12-03")) => html(createElement(MovieEditor, {
    form, dayLabel: (d: string) => (d === "2026-12-03" ? "היום" : d), onClose: noop, onSaved: noop, onUnclear: noop,
  }));
  it("an existing movie: every field filled, the id recognized with a link to check it", () => {
    const out = editor();
    expect(out).toContain("עריכת הסרט");
    for (const f of ["show_on", "title", "year", "genre", "ages", "blurb", "youtube", "preview_start", "trailer_length"]) expect(out, f).toContain(`data-movie-field="${f}"`);
    expect(out).toContain('value="הדרך הביתה"');
    expect(out).toContain('data-movie-yt="dQw4w9WgXcQ"');
    expect(out).toContain("היום, מ-19:00 בבית");
    expect(out).toContain("9/240");
    expect(out).toContain("8 שניות בלי קול");
  });
  it("a new movie: an empty form for the day; a link that is not YouTube says so", () => {
    expect(editor(movieFormFrom(null, "2026-12-09"))).toContain("סרט חדש");
    const bad = editor({ ...movieFormFrom(null, "2026-12-09"), youtube: "https://vimeo.com/1" });
    expect(bad).toContain('data-movie-yt=""');
    expect(bad).toContain("הקישור לא מזוהה כסרטון ביוטיוב");
  });
  it("delete asks first, with the day and what goes with it", () => {
    const out = html(createElement(DeleteMovie, { movie: movie(), dayLabel: "היום", onClose: noop, onDone: noop }));
    expect(out).toContain("למחוק את הסרט?");
    expect(out).toContain("&quot;הדרך הביתה&quot; (היום) יירד מהבית מיד");
    expect(out).toContain('data-movie-confirm-delete=""');
  });
});
