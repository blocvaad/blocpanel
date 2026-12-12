// bloc LAUNCH-2 (שלב 11, החלטה 775): תיבת המשוב — מצוירת בשרת עם הצורה ש-/api/feedback מחזיר.
//   • הסיכום (ממוצע, כמה, עם מילים, ההתפלגות, החדשים); פריט: פרצוף, מילים, תפקיד, בניין, מתי, גרסה, סטטוס; דירוג נמוך — פס אדום;
//   • פעולות רק למי שמנהל; הערה; עורך ההערה; התצוגות עם הספירות מהמסד; מעבר בין תצוגות — "טוען…", לא הרשימה הקודמת; "הצגת עוד";
//   • כשל — "לא נטען", לא "אין משוב"; רענון שנכשל — אומרים; שמות הבניינים שלא נטענו — אומרים.
import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FeedbackInboxView, type FeedbackInboxViewProps } from "../FeedbackInbox";
import type { FeedbackResponse, FeedbackRow } from "@/lib/feedback";

const NOW = Date.parse("2026-11-29T10:00:00Z");
const B1 = "b1111111-1111-4111-8111-111111111111";
const row = (o: Partial<FeedbackRow> = {}): FeedbackRow => ({
  id: "f1", building_id: B1, role: "admin", rating: 2, message: "קשה למצוא את התשלומים", app_version: "1.0.0", status: "new",
  staff_note: null, handled_at: null, handled_by_email: null, created_at: "2026-11-29T07:00:00Z", ...o,
});
const DATA: FeedbackResponse = {
  view: "all",
  size: 300,
  rows: [
    row(),
    row({ id: "f2", building_id: null, role: "supplier", rating: 5, message: null, status: "read", handled_by_email: "dana@bloc.co.il", handled_at: "2026-11-29T08:00:00Z" }),
    row({ id: "f3", role: "tenant", rating: null, message: "רעיון: לוח שנה לבניין", status: "done", staff_note: "נכנס לרשימה" }),
  ],
  buildings: { [B1]: { id: B1, name: "הרצל 5", city: "רמת גן" } },
  counts: { open: 2, new: 1, low: 1, words: 2, done: 1, all: 3 },
  summary: { days: 30, count: 3, avg: 3.5, dist: [0, 1, 0, 0, 1], words: 2 },
  canManage: true,
  error: null,
};
const base: FeedbackInboxViewProps = {
  data: DATA, loadError: null, loading: false, now: NOW, filter: "all", onFilter: () => {}, onRefresh: () => {}, onMore: () => {},
  onAction: () => {}, busy: null, actionError: null, editing: null, onEdit: () => {},
};
const html = (o: Partial<FeedbackInboxViewProps> = {}) => renderToStaticMarkup(createElement(FeedbackInboxView, { ...base, ...o }));
/** the item's whole <li> (its style comes before its data attribute) */
const item = (h: string, id: string) => {
  const at = h.indexOf(`data-fb-item="${id}"`); const start = h.lastIndexOf("<li", at);
  const next = h.indexOf("data-fb-item=", at + 10);
  return h.slice(start, next < 0 ? undefined : h.lastIndexOf("<li", next));
};

describe("the feedback inbox", () => {
  it("the summary: the average, how many and with words, the faces, how many are new", () => {
    const h = html();
    expect(h).toMatch(/data-fb-avg=""[^>]*>3\.5</);
    expect(h).toContain("3 משובים · 2 עם מילים");
    expect(h).toMatch(/data-fb-dist-bar="2"[^>]*><span[^>]*>1</);
    expect(h).toMatch(/data-fb-new=""[\s\S]*?>1<\/div>/);
    // review #16: the distribution is a labeled group, each face an image with its name
    expect(h).toMatch(/role="group" aria-label="ההתפלגות לפי פרצוף"/);
    expect(h).toContain('role="img" aria-label="מעולה"');
    // exact counts — no "at least" any more
    expect(h).not.toContain("לפחות");
  });
  it("an item: the face and its label, the words, the role, the building (linked), when, the version, the status; low — a red edge", () => {
    const one = item(html(), "f1");
    expect(one).toContain("🙁");
    expect(one).toContain(">2/5<");
    expect(one).toContain(">לא טוב<");
    expect(one).toContain("קשה למצוא את התשלומים");
    expect(one).toContain("ועד הבית");
    expect(one).toContain(`href="/buildings/${B1}"`);
    expect(one).toContain("הרצל 5 · רמת גן");
    expect(one).toContain("לפני 3 שעות");
    expect(one).toContain("גרסה 1.0.0");
    expect(one).toContain(">חדש<");
    expect(one).toContain("background:var(--red-soft)");
    expect(one).toContain("border-color:var(--red-line)");
  });
  it("no building, no words, who handled it; a note", () => {
    const h = html();
    const two = item(h, "f2");
    expect(two).toContain("בלי בניין");
    expect(two).toContain("בלי מילים, רק דירוג");
    expect(two).toContain("נקרא ע״י dana@bloc.co.il");
    expect(two).not.toContain("var(--red-soft)");
    expect(two).not.toContain("border-color");
    expect(item(h, "f3")).toContain("נכנס לרשימה");
    expect(item(h, "f3")).toContain("בלי דירוג");
  });
  it("the actions follow the status — and only for who manages", () => {
    const h = html();
    expect(item(h, "f1")).toContain("data-fb-read");
    expect(item(h, "f1")).toContain("data-fb-done");
    expect(item(h, "f1")).not.toContain("data-fb-reopen");
    expect(item(h, "f3")).not.toContain("data-fb-done");
    expect(item(h, "f3")).toContain("data-fb-reopen");
    expect(item(h, "f3")).toContain("עריכת הערה");
    const viewer = html({ data: { ...DATA, canManage: false } });
    expect(viewer).not.toContain("data-fb-actions");
  });
  it("the note editor replaces the actions; an action error is under its item", () => {
    const h = html({ editing: { id: "f1", text: "בודקים" }, actionError: { id: "f1", text: "השינוי לא נשמר. נסו שוב." } });
    const one = item(h, "f1");
    expect(one).toContain("data-fb-note-editor");
    expect(one).toContain('aria-label="הערה פנימית לצוות"');
    expect(one).toContain("בודקים");
    expect(one).not.toContain("data-fb-actions");
    expect(one).toContain("השינוי לא נשמר. נסו שוב.");
  });
  it("review #4: the views carry the exact counts from the DB; the list is what the server sent for that view", () => {
    const counts = { open: 412, new: 37, low: 58, words: 230, done: 990, all: 1402 };
    const h = html({ filter: "open", data: { ...DATA, view: "open", counts, rows: [row()] } });
    // panel 66: the filters are pills, the count in its own little pill
    expect(h).toMatch(/data-fb-filter="open"[^>]*>פתוחים<span class="n">412</);
    expect(h).toMatch(/data-fb-filter="new"[^>]*>חדשים<span class="n">37</);
    expect(h).toMatch(/data-fb-filter="all"[^>]*>הכל<span class="n">1,402</);
    expect(h).toMatch(/data-fb-new=""[\s\S]*?>37<\/div>/);
    // a view whose count did not load — no number, not "(0)"
    expect(html({ data: { ...DATA, counts: { ...DATA.counts, low: null } } })).toMatch(/data-fb-filter="low"[^>]*>דירוג נמוך</);
  });
  it("switching views — \"טוען…\" until that view arrives, never the previous view's list; a failed switch says so", () => {
    const loading = html({ filter: "new", loading: true });
    expect(loading).toContain("data-fb-list-loading");
    expect(loading).not.toContain("data-fb-item");
    const failed = html({ filter: "new", loading: false, loadError: "שגיאת רשת — המשוב לא נטען" });
    expect(failed).toMatch(/data-fb-rows-error=""[^>]*><span>שגיאת רשת — המשוב לא נטען</);   // panel 66: a quiet line
    expect(failed).not.toContain("data-fb-item");
    expect(failed).not.toContain("data-fb-stale");
  });
  it("more than loaded — \"הצגת עוד\" up to 900; past 900 — says how many are shown", () => {
    const many = Array.from({ length: 300 }, (_, i) => row({ id: `m${i}` }));
    const more = html({ filter: "open", data: { ...DATA, view: "open", size: 300, rows: many, counts: { ...DATA.counts, open: 450 } } });
    expect(more).toMatch(/data-fb-more=""[^>]*>מוצגים 300 מתוך 450 · הצגת עוד</);
    const full = Array.from({ length: 900 }, (_, i) => row({ id: `n${i}` }));
    const capped = html({ filter: "open", data: { ...DATA, view: "open", size: 900, rows: full, counts: { ...DATA.counts, open: 1200 } } });
    expect(capped).not.toContain("data-fb-more");
    expect(capped).toContain("מוצגים 900 האחרונים מתוך 1200. מה שמטופל יוצא מהתור, והבאים בתור עולים.");
    // everything shown — no button, no note
    expect(html()).not.toContain("data-fb-more");
    expect(html()).not.toContain("data-fb-capped");
  });
  it("review #15: a refresh that failed with the inbox on screen says so; building names that did not load say so", () => {
    const stale = html({ loadError: "שגיאת רשת — המשוב לא נטען" });
    expect(stale).toContain("התיבה לא רועננה (שגיאת רשת — המשוב לא נטען). מה שמוצג — מהטעינה הקודמת.");
    expect(item(stale, "f1")).toContain("קשה למצוא את התשלומים");
    const noNames = item(html({ data: { ...DATA, buildings: null } }), "f1");
    expect(noNames).toContain("שם הבניין לא נטען");
    expect(noNames).not.toContain(">בניין<");
    expect(noNames).toContain(`href="/buildings/${B1}"`);
  });
  it("empty, filtered out, not loaded — three different things", () => {
    expect(html({ data: { ...DATA, rows: [], summary: { days: 30, count: 0, avg: null, dist: [0, 0, 0, 0, 0], words: 0 }, counts: { open: 0, new: 0, low: 0, words: 0, done: 0, all: 0 } } })).toContain("עוד אין משוב");
    expect(html({ filter: "new", data: { ...DATA, view: "new", rows: [] } })).toContain("אין משוב בסינון הזה.");
    const failed = html({ data: { ...DATA, rows: null, summary: null, counts: { open: null, new: null, low: null, words: null, done: null, all: null }, error: "המשוב לא נטען" } });
    expect(failed).toContain("המשוב לא נטען");
    expect(failed).toContain("חדשים: לא נטען");
    expect(failed).not.toContain("עוד אין משוב");
    expect(html({ data: null, loadError: "שגיאת רשת — המשוב לא נטען" })).toContain("שגיאת רשת — המשוב לא נטען");
  });
});
