// bloc HOME-14 (החלטה 980) — "טריילרים למדף" בפאנל, מרונדר לשרת (בפאנל אין happy-dom), עם הצורה המדויקת שהנתיב מחזיר
// (GET /api/home-trailers → trailersStateFrom).
//   • טוען / נכשל / לפני SQL 280 / רשימה — מצבים שונים; כשל אף פעם לא נראה כמו "אין סרטים".
//   • הסרטים בקבוצות של המדף, עם המצב של כל טריילר; "להדביק טריילר" ו"להוריד" רק למי שמנהל; כמה מוכנים.
//   • הטופס: הקישור, המזהה לפני השליחה, קישור לא מזוהה; ההורדה שואלת לפני, ואומרת מה יקרה אחר כך.
import { describe, it, expect, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }), usePathname: () => "/home-movies" }));
import { TrailersView, TrailerEditor, ClearTrailer, trailersStateFrom, type TrailersState } from "../HomeTrailersManager";
import type { TrailerMovie } from "@/lib/homeTrailers";

const html = (el: any) => renderToStaticMarkup(el);
const T = { youtube_id: "AAAAAAAAAA1", source: "rss", length: "2:31", state: "ok", found_at: "2026-12-01T06:00:00Z", checked_at: null } as const;
const M = (o: Partial<TrailerMovie> = {}): TrailerMovie => ({ key: "hexed", title: "הקס: עולם מכושף", year: 2026, group: "new", release: "2026-12-03", official: true, trailer: { ...T }, ...o });
const LIST = [
  M(), M({ key: "inception", title: "התחלה", year: 2010, group: "classic", trailer: { ...T, source: "api", state: "gone" } }),
  M({ key: "givat-halfon", title: "גבעת חלפון אינה עונה", year: 1976, group: "israeli", official: false, trailer: null }),
  M({ key: "coco", title: "קוקו", year: 2017, group: "family", trailer: null }),
];
const noop = () => {};
const view = (state: TrailersState, note: string | null = null) => html(createElement(TrailersView, { state, note, onRefresh: noop, onEdit: noop, onClear: noop }));

describe("the state from the reply", () => {
  it("the list; SQL 280 missing; a failure with bloc's words; a strange answer", () => {
    expect(trailersStateFrom(200, { movies: [M(), { bad: 1 }], canManage: true })).toEqual({ phase: "ok", movies: [M()], canManage: true });
    expect(trailersStateFrom(503, { error: "x", code: "sql_missing" })).toEqual({ phase: "missing" });
    expect(trailersStateFrom(502, { error: "bloc לא ענה", code: "failed" })).toEqual({ phase: "failed", error: "bloc לא ענה" });
    expect(trailersStateFrom(200, { ok: true })).toEqual({ phase: "failed", error: "התשובה לא בצורה המוכרת. רעננו את הדף." });
  });
});

describe("the screen", () => {
  it("loading, missing and failed are different, and none of them lists movies", () => {
    expect(view({ phase: "loading" })).toContain("טוען את הטריילרים");
    expect(view({ phase: "missing" })).toContain("SQL 280 עוד לא רץ ב-bloc");
    const failed = view({ phase: "failed", error: "אין חיבור. בדקו את הרשת ונסו שוב." });
    expect(failed).toContain("נסו שוב");
    for (const s of [view({ phase: "loading" }), failed]) expect(s).not.toContain("data-trailer-row");
  });
  it("the movies in the groups of the shelf, each with its state; how many are ready; editing only for whoever manages", () => {
    const out = view({ phase: "ok", movies: LIST, canManage: true });
    expect([...out.matchAll(/data-trailers-group="([a-z]+)"/g)].map((m) => m[1])).toEqual(["new", "israeli", "classic", "family"]);
    expect(out).toContain('data-trailers-count="1/4"');
    expect(out).toContain("יש טריילר ל-1 מתוך 4 סרטים.");
    expect(out).toContain("נמצא בערוץ הרשמי");
    expect(out).toContain("הסרטון ירד מיוטיוב");
    expect(out).toContain("אין ערוץ רשמי: להדביק כאן");
    expect(out).toContain("עוד לא נמצא");
    expect(out).toMatch(/data-trailer-edit="givat-halfon"[^>]*>[\s\S]*?להדביק טריילר/);
    expect(out).toMatch(/data-trailer-edit="hexed"[^>]*>[\s\S]*?להחליף/);
    expect(out).toContain('data-trailer-clear="hexed"');
    expect(out).not.toContain('data-trailer-clear="givat-halfon"');
    const viewer = view({ phase: "ok", movies: LIST, canManage: false });
    expect(viewer).not.toMatch(/data-trailer-edit|data-trailer-clear/);
    expect(viewer).toContain('data-trailer-row="hexed"');
  });
});

describe("the form and the removal", () => {
  it("the editor: the link field, the length; a staff trailer comes back into the field", () => {
    const out = html(createElement(TrailerEditor, { movie: M({ trailer: { ...T, source: "panel" } }), onClose: noop, onSaved: noop, onUnclear: noop }));
    expect(out).toContain("טריילר: הקס: עולם מכושף");
    expect(out).toContain('data-trailer-field="youtube"');
    expect(out).toContain('value="AAAAAAAAAA1"');
    expect(out).toContain('data-trailer-yt="AAAAAAAAAA1"');
    expect(out).toContain("הקרון של bloc לא מחליף אותו");
    const fresh = html(createElement(TrailerEditor, { movie: M(), onClose: noop, onSaved: noop, onUnclear: noop }));
    expect(fresh).not.toContain('value="AAAAAAAAAA1"');
  });
  it("the removal asks first, and says what happens next (official channel / none)", () => {
    expect(html(createElement(ClearTrailer, { movie: M(), onClose: noop, onDone: noop }))).toContain("הקרון עשוי למצוא שוב טריילר בערוץ הרשמי.");
    expect(html(createElement(ClearTrailer, { movie: M({ official: false }), onClose: noop, onDone: noop }))).toContain("לסרט הזה אין ערוץ רשמי");
  });
});

// panel 49 (bloc HOME-15, החלטה 998): "חיפוש עכשיו" — רק למי שמנהל, ורק כשהרשימה נטענה; בזמן החיפוש — "מחפש…" והכפתורים נעולים.
describe("the search now", () => {
  const find = (state: TrailersState, o: { finding?: boolean; findError?: string | null; note?: string | null } = {}) =>
    html(createElement(TrailersView, { state, note: o.note ?? null, onRefresh: noop, onEdit: noop, onClear: noop, onFind: noop, finding: o.finding ?? false, findError: o.findError ?? null }));
  it("whoever manages sees it; a viewer, loading, missing and failed do not", () => {
    expect(find({ phase: "ok", movies: LIST, canManage: true })).toMatch(/data-trailers-find=""[^>]*>[\s\S]*?חיפוש עכשיו/);
    for (const st of [{ phase: "ok", movies: LIST, canManage: false }, { phase: "loading" }, { phase: "missing" }, { phase: "failed", error: "x" }] as TrailersState[])
      expect(find(st)).not.toContain("data-trailers-find");
  });
  it("while searching: the words, busy, and refresh is locked; a failure in its own red line; the result in the green line", () => {
    const busy = find({ phase: "ok", movies: LIST, canManage: true }, { finding: true });
    expect(busy).toContain('data-trailers-find="busy"');
    expect(busy).toContain("מחפש… (עד דקה)");
    expect(busy).toMatch(/<button[^>]*disabled=""[^>]*data-trailers-refresh=""/);
    expect(find({ phase: "ok", movies: LIST, canManage: true }, { findError: "bloc לא ענה בזמן." })).toContain("bloc לא ענה בזמן.");
    expect(find({ phase: "ok", movies: LIST, canManage: true }, { note: "נמצאו 7 טריילרים חדשים." })).toContain("נמצאו 7 טריילרים חדשים.");
  });
});
