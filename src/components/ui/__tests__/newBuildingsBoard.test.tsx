// bloc LAUNCH-2 (שלב 11, החלטות 774, 776): לוח "בניינים חדשים" — מצויר בשרת עם הצורה ש-/api/new-buildings מחזיר.
//   • הסיכום, הכרטיסים (היום, המסלול, הצעדים והצעד הבא, דיירים, פעילות, משוב), "שקט" עם פס צבע, "לא נטען" במקום 0;
//   • הסינון; מה לא נטען; הניסיון שנגמר בקרוב, ובתקופת ההשקה — ההסבר; כשל מ-bloc — הסיבה, לא לוח ריק;
//   • review: בלי פעילות בכלל — כמה זמן פתוח (#6); לא נבדק ≠ לא נטען (#10); רענון שנכשל — אומרים (#15); חברת ניהול ברשימת הניסיון (#8).
import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NewBuildingsBoardView, feedbackLine, type NewBuildingsBoardViewProps } from "../NewBuildingsBoard";
import type { NewBuildingCard, NewBuildingsResponse } from "@/lib/newBuildings";

const NOW = Date.parse("2026-11-29T10:00:00Z");
const card = (o: Partial<NewBuildingCard> = {}): NewBuildingCard => ({
  id: "b1", name: "הרצל 5", city: "רמת גן", createdAt: "2026-11-20T08:00:00Z", day: 10, plan: { tone: "launch", label: "תקופת ההשקה" }, company: null,
  progress: { done: 3, total: 10, next: "החיוב של ועד הבית", nextHref: "/payments", residents: 7, units: 12 }, progressSkipped: false,
  lastActivity: "2026-11-28T10:00:00Z", activityFailed: false, quietDays: 1, feedback: { count: 2, avg: 4.5 }, state: "moving", ...o,
});
const DATA: NewBuildingsResponse = {
  snapshotError: null,
  snapshot: {
    generatedAt: "2026-11-29T09:59:00Z", days: 30, checkout: "launch", failed: [],
    buildings: [
      card({ id: "q1", name: "השקד 3", state: "quiet", quietDays: 9, lastActivity: null, feedback: { count: 0, avg: null } }),
      card(),
      card({ id: "s1", name: "דקל 8", state: "unknown", progress: null, progressSkipped: true, lastActivity: null, quietDays: null, feedback: null }),
    ],
    summary: { total: 3, fresh: 0, moving: 1, quiet: 1, done: 0, unknown: 1 },
    trialsEnding: [],
  },
};
const base: NewBuildingsBoardViewProps = { data: DATA, loadError: null, loading: false, now: NOW, filter: "all", onFilter: () => {}, onRefresh: () => {} };
const html = (o: Partial<NewBuildingsBoardViewProps> = {}) => renderToStaticMarkup(createElement(NewBuildingsBoardView, { ...base, ...o }));
const count = (h: string, attr: string) => (h.match(new RegExp(attr, "g")) ?? []).length;
/** the card's whole <li> (its style comes before its data attribute) */
const cardOf = (h: string, id: string) => {
  const at = h.indexOf(`data-nb-card="${id}"`); const start = h.lastIndexOf("<li", at);
  const next = h.indexOf("data-nb-card=", at + 10);
  return h.slice(start, next < 0 ? undefined : h.lastIndexOf("<li", next));
};

describe("the new buildings board", () => {
  it("the summary: opened in 30 days, quiet, fresh, moving, done", () => {
    const h = html();
    expect(h).toContain("בניינים חדשים");
    expect(h).toMatch(/data-nb-stat="נפתחו ב-30 יום"[^>]*>.*?>3</);
    expect(h).toMatch(/data-nb-stat="שקטים \(7 ימים\)"[^>]*>.*?>1</);
  });
  it("a card: name linked to the building, the day, the plan, steps and the next step, people, activity, feedback", () => {
    const h = html();
    const one = cardOf(h, "b1");
    expect(one).toContain('href="/buildings/b1"');
    expect(one).toContain("רמת גן · יום 10 מתוך 30");
    expect(one).toContain("תקופת ההשקה");
    expect(one).toContain("3 מתוך 10 צעדים");
    expect(one).toContain("30%");
    expect(one).toContain("הצעד הבא: החיוב של ועד הבית");
    expect(one).toContain("7 דיירים · 12 דירות ברשימה");
    expect(one).toContain("פעילות אחרונה לפני 24 שעות");
    expect(one).toContain("2 משובים · ממוצע 4.5");
  });
  it("quiet: a soft yellow card; no activity at all — how long it is open (review #6); no feedback yet — said", () => {
    const h = html();
    const q = cardOf(h, "q1");
    expect(q).toContain("background:var(--yellow-soft)");
    expect(q).toContain("border-color:var(--yellow-line)");
    expect(q).toContain("עוד אין פעילות · נפתח לפני 9 ימים");
    expect(q).not.toContain("פעילות היום");
    expect(q).toContain("עוד אין משוב");
    // opened today, nothing yet — not "activity today"
    const fresh = cardOf(html({ data: { ...DATA, snapshot: { ...DATA.snapshot!, buildings: [card({ id: "f1", state: "fresh", lastActivity: null, quietDays: 0 })] } } }), "f1");
    expect(fresh).toContain("עוד אין פעילות · נפתח היום");
  });
  it("review #10: skipped is not a failure — \"לא נבדק\", not \"לא נטען\"; never zero", () => {
    const h = html();
    const s = cardOf(h, "s1");
    expect(s).toMatch(/data-nb-state-badge=""[^>]*>לא נבדק</);
    expect(s).toMatch(/data-nb-progress-missing="skipped"[^>]*>התקדמות: לא נבדקה \(מעבר ל-40 הבניינים שנבדקים בכל טעינה\)</);
    expect(s).toContain("דיירים: לא נבדק");
    expect(s).toContain("פעילות: לא נבדקה (מעבר ל-40)");
    expect(s).toContain("משוב: לא נטען");
    expect(s).not.toContain("0 דיירים");
  });
  it("review #10: the counts failed — \"לא נטען\"; only the activity failed — the steps stay, the activity says so", () => {
    const failed = cardOf(html({ data: { ...DATA, snapshot: { ...DATA.snapshot!, buildings: [card({ id: "x1", state: "unknown", progress: null, lastActivity: null, quietDays: null })] } } }), "x1");
    expect(failed).toMatch(/data-nb-state-badge=""[^>]*>לא נטען</);
    expect(failed).toMatch(/data-nb-progress-missing="failed"[^>]*>ההתקדמות לא נטענה</);
    expect(failed).toContain("דיירים: לא נטען");
    const noActivity = cardOf(html({ data: { ...DATA, snapshot: { ...DATA.snapshot!, failed: ["activity"], buildings: [card({ id: "a1", lastActivity: null, activityFailed: true, quietDays: null })] } } }), "a1");
    expect(noActivity).toContain("3 מתוך 10 צעדים");
    expect(noActivity).toContain("פעילות: לא נטען");
    expect(html({ data: { ...DATA, snapshot: { ...DATA.snapshot!, failed: ["activity"] } } })).toContain("לא נטען: הפעילות האחרונה");
  });
  it("review #15: a refresh that failed with the board on screen says so (and when it is from)", () => {
    const h = html({ loadError: "שגיאת רשת — הלוח לא נטען" });
    expect(h).toContain("הלוח לא רוענן (שגיאת רשת — הלוח לא נטען). מה שמוצג — מהטעינה הקודמת, לפני דקה.");
    expect(h).toContain('data-nb-card="b1"');
    expect(html()).not.toContain("data-nb-stale");
  });
  it("review #17: the wording — steps completed (the month is not over); automatic, no manual list", () => {
    const h = html();
    expect(h).toContain("אוטומטית, בלי רשימה ידנית");
    expect(h).toMatch(/data-nb-stat="השלימו את הצעדים"/);
    expect(h).toMatch(/data-nb-filter="done"[^>]*>השלימו/);
    expect(h).not.toContain("סיים את החודש הראשון");
  });
  it("the filter shows only that state, with the counts on the chips", () => {
    const h = html({ filter: "quiet" });
    expect(count(h, "data-nb-card=")).toBe(1);
    expect(h).toContain('data-nb-card="q1"');
    expect(h).toMatch(/data-nb-filter="quiet"[^>]*>שקטים<span class="n">1</);   // panel 66: the count in its own pill
    expect(html({ filter: "done" })).toContain("אין בניינים בסינון הזה.");
  });
  it("the launch period: no trial ends, and it says why; something set by hand with an end date — listed, and the line says what it is (review #7)", () => {
    const h = html();
    expect(h).toContain('data-nb-checkout="launch"');
    expect(h).toContain("תקופת ההשקה: התשלום על מנויים עוד לא נפתח, ולכן אין ניסיון שנגמר.");
    expect(h).toContain("אין בניין שהניסיון שלו נגמר ב-14 הימים הקרובים.");
    const listed = html({ data: { ...DATA, snapshot: { ...DATA.snapshot!, trialsEnding: [
      { id: "c1", name: "תמר 1", city: null, endsAt: "2026-12-03T10:00:00Z", daysLeft: 4, plan: "Pro", kind: "comp", managed: false },
    ] } } });
    expect(listed).toContain("תקופת ההשקה: התשלום על מנויים עוד לא נפתח. ברשימה — מה שהוגדר ידנית עם תאריך סיום.");
    expect(listed).not.toContain("ולכן אין ניסיון שנגמר");
  });
  it("trials ending: the nearest, red at 3 days or less", () => {
    const h = html({ data: { ...DATA, snapshot: { ...DATA.snapshot!, checkout: "open", trialsEnding: [
      { id: "t1", name: "אלון 2", city: "חיפה", endsAt: "2026-12-01T10:00:00Z", daysLeft: 2, plan: "Pro", kind: "trial", managed: false },
      { id: "t2", name: "ברוש 4", city: null, endsAt: "2026-12-09T10:00:00Z", daysLeft: 10, plan: "Plus", kind: "comp", managed: true },
    ] } } });
    expect(h).toMatch(/data-nb-trial="t1"[\s\S]*?badge-red[^>]*>ניסיון Pro · נגמר בעוד 2 ימים</);
    expect(h).toMatch(/data-nb-trial="t2"[\s\S]*?badge-yellow[^>]*>בלי חיוב Plus · נגמר בעוד 10 ימים</);
    // review #8: a building of a management company is marked (the company may cover it)
    expect(h).toMatch(/data-nb-trial="t2"[\s\S]*?data-nb-trial-managed=""[^>]*>חברת ניהול</);
    expect(h.slice(h.indexOf('data-nb-trial="t1"'), h.indexOf('data-nb-trial="t2"'))).not.toContain("data-nb-trial-managed");
  });
  it("what did not load is listed in words; nothing opened yet — said", () => {
    expect(html({ data: { ...DATA, snapshot: { ...DATA.snapshot!, failed: ["feedback", "progress"] } } })).toContain("לא נטען: המשוב מהבניינים, ההתקדמות של חלק מהבניינים");
    expect(html({ data: { ...DATA, snapshot: { ...DATA.snapshot!, buildings: [], summary: { total: 0, fresh: 0, moving: 0, quiet: 0, done: 0, unknown: 0 } } } }))
      .toContain("עוד לא נפתח בניין ב-30 הימים האחרונים.");
    expect(html({ data: { ...DATA, snapshot: { ...DATA.snapshot!, buildings: null, summary: null } } })).toContain("רשימת הבניינים לא נטענה");
  });
  it("bloc failed — the reason, not an empty board; the page failed — the error", () => {
    const h = html({ data: { snapshot: null, snapshotError: "bloc לא ענה בזמן" } });
    expect(h).toContain("הלוח לא נטען מ-bloc — bloc לא ענה בזמן");
    expect(h).not.toContain("data-nb-summary");
    expect(html({ data: null, loadError: "שגיאת רשת — הלוח לא נטען" })).toContain("שגיאת רשת — הלוח לא נטען");
  });
  it("the feedback line: one, many, none, not loaded", () => {
    expect(feedbackLine({ count: 1, avg: 2 })).toBe("משוב אחד · דירוג 2");
    expect(feedbackLine({ count: 1, avg: null })).toBe("משוב אחד");
    expect(feedbackLine({ count: 3, avg: 4.3 })).toBe("3 משובים · ממוצע 4.3");
    expect(feedbackLine({ count: 0, avg: null })).toBe("עוד אין משוב");
    expect(feedbackLine(null)).toBe("משוב: לא נטען");
  });
});
