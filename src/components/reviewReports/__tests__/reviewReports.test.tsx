// bloc SUPPLIER-3 (SQL 275; החלטות 903–904) — המסך של הבקשות לבדיקת ביקורת בפאנל, מרונדר לשרת (כמו contentReports.test.tsx).
// התור: לא הותקן / טוען / נכשל / ריק / ריק בסינון — מצבים שונים. שורה: הספק, הסיבה וההערה שלו, העותק מרגע הבקשה, הביקורת עכשיו ומי
// כתב (בשם הבניין / החברה, בלי אנשים); נערכה / נמחקה מאז — נאמר. ההחלטות רק למי שמנהל ורק לבקשה פתוחה; ביקורת שנמחקה — רק לסגור.
import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ReviewReportsView, RrRow, RrSnapshot, RrStars, actionFromReply, queueFromReply, UNCLEAR_TEXT } from "../ReviewReportsClient";
import { RR_EMPTY_FILTERED_TEXT, RR_EMPTY_TEXT, RR_FAILED_TEXT, RR_RULES_TEXT, RR_SQL_MISSING_TEXT, rrFilterOf, type RrItem } from "@/lib/reviewReports";

const NOW = Date.parse("2026-12-02T10:00:00Z");
const open: RrItem = {
  id: "e0000000-0000-4000-8000-000000000001", status: "open", reason: "not_my_work", note: "לא עבדתי בבניין הזה", snapshot: "★1 · נוכל ושקרן",
  created_at: "2026-12-01T08:00:00Z", decided_at: null, decided_by: null, decision_note: null,
  supplier: { id: "50000000-0000-4000-8000-000000000001", name: "אינסטלציה כהן" },
  review: { id: "d0000000-0000-4000-8000-000000000001", rating: 1, comment: "נוכל ושקרן", updated_at: "2026-11-30T08:00:00Z", hidden: false, by: { kind: "building", name: "השקד 4" } },
};
const kept: RrItem = { ...open, id: "e0000000-0000-4000-8000-000000000002", status: "kept", decided_at: "2026-12-01T12:00:00Z", decided_by: "team@bloc.co.il", decision_note: "ביקורת קשה, בכללים" };
const gone: RrItem = { ...open, id: "e0000000-0000-4000-8000-000000000003", review: null };
const edited: RrItem = { ...open, id: "e0000000-0000-4000-8000-000000000004", review: { ...open.review!, updated_at: "2026-12-02T08:00:00Z", comment: "ערכתי" } };
const view = (data: Parameters<typeof ReviewReportsView>[0]["data"], sp: Record<string, string> = {}, canManage = true) =>
  renderToStaticMarkup(createElement(ReviewReportsView, { data, filter: rrFilterOf(sp), now: NOW, canManage, onDone: () => {}, onRetry: () => {} }));
const row = (i: RrItem, canManage = true) => renderToStaticMarkup(createElement(RrRow, { i, now: NOW, canManage, onDone: () => {} }));

describe("the queue", () => {
  it("not installed / loading / failed / empty / empty under a filter are different screens — a failure never looks like no requests", () => {
    expect(view({ state: "missing" })).toContain(RR_SQL_MISSING_TEXT);
    const loading = view({ state: "loading" });
    expect(loading).toContain('data-rr-loading=""');
    expect(loading).not.toContain(RR_EMPTY_TEXT);
    const failed = view({ state: "error", message: "" });
    expect(failed).toContain(RR_FAILED_TEXT);
    expect(failed).toContain("נסו שוב");
    expect(failed).not.toContain(RR_EMPTY_TEXT);
    expect(view({ state: "ok", items: [], openTotal: 0, truncated: false })).toContain(RR_EMPTY_TEXT);
    expect(view({ state: "ok", items: [], openTotal: 2, truncated: false }, { status: "closed" })).toContain(RR_EMPTY_FILTERED_TEXT);
  });
  it("the head says the rules; the tabs carry the open count; the rows", () => {
    const out = view({ state: "ok", items: [open, kept], openTotal: 1, truncated: false });
    expect(out).toContain(RR_RULES_TEXT);
    expect(out).toContain("פתוחות (1)");
    expect(out).toContain('href="/review-reports?status=closed"');
    expect(out).toContain('data-rr-list="2"');
  });
});

describe("a row", () => {
  it("the supplier, the reason in the staff voice, the supplier's note, the snapshot, the review now and who wrote (by building name)", () => {
    const out = row(open);
    expect(out).toContain("<bdi>אינסטלציה כהן</bdi>");
    expect(out).toContain("הספק לא עבד עם מי שכתב");
    expect(out).toContain("<bdi>לא עבדתי בבניין הזה</bdi>");
    // העותק "★1 · נוכל ושקרן" — הכוכבים שלנו והטקסט, בלי ★ כתו
    expect(out).toContain("<bdi>נוכל ושקרן</bdi>");
    expect(out).not.toContain("★");
    expect(out).toContain("<bdi>בניין: השקד 4</bdi>");
    expect(out).toContain('aria-label="1 מתוך 5"');
    expect(out).toContain('data-rr-hide=""');
    expect(out).toContain('data-rr-keep=""');
  });
  it("edited after the request — said; deleted — said, and only \"close the request\" (nothing to hide)", () => {
    expect(row(edited)).toContain("נערכה אחרי הבקשה");
    const g = row(gone);
    expect(g).toContain('data-rr-gone=""');
    expect(g).not.toContain('data-rr-hide=""');
    expect(g).toContain("לסגור את הבקשה");
  });
  it("decided — what, who and when, the note; no actions; a viewer (no manage) — no actions on an open one either", () => {
    const k = row(kept);
    expect(k).toContain('data-rr-decided=""');
    expect(k).toContain("נבדקה, נשארת · team@bloc.co.il");
    expect(k).toContain("<bdi>ביקורת קשה, בכללים</bdi>");
    expect(k).not.toContain('data-rr-actions=""');
    expect(row(open, false)).not.toContain('data-rr-actions=""');
  });
  it("a review hidden already (another way) — no second hide", () => {
    expect(row({ ...open, review: { ...open.review!, hidden: true } })).not.toContain('data-rr-hide=""');
  });
});

describe("the answers", () => {
  it("the queue reply: ok → the items; missing; a strange shape → a failure (never an empty queue)", () => {
    expect(queueFromReply(200, { state: "ok", items: [open], openTotal: 1, truncated: false })).toMatchObject({ state: "ok", openTotal: 1 });
    expect(queueFromReply(503, { state: "missing" })).toEqual({ state: "missing" });
    expect(queueFromReply(502, { state: "error", message: "bloc לא ענה" })).toEqual({ state: "error", message: "bloc לא ענה" });
    expect(queueFromReply(200, { items: [] }).state).toBe("error");
  });
  it("the action reply: success only on ok: true; else the sentence; nothing — unclear", () => {
    expect(actionFromReply(true, { ok: true, changed: true }, "hide")).toEqual({ done: "הביקורת הוסתרה ולא נספרת בדירוג. הספק ומי שכתב קיבלו הודעה." });
    expect(actionFromReply(false, { error: "כבר הוחלט" }, "keep")).toEqual({ fail: "כבר הוחלט" });
    expect(actionFromReply(true, {}, "keep")).toEqual({ fail: UNCLEAR_TEXT });
  });
});

describe("the stars (the owner, 02/12: our stars, not a ★ symbol)", () => {
  const fills = (html: string) => [...html.matchAll(/data-star-fill="(full|empty)"/g)].map((m) => m[1]);
  it("RrStars: n full (the blue bloc star) and the rest a line star; clamped to 0–5; said as \"n מתוך 5\"", () => {
    const three = renderToStaticMarkup(createElement(RrStars, { n: 3 }));
    expect(fills(three)).toEqual(["full", "full", "full", "empty", "empty"]);
    expect(three).toContain('aria-label="3 מתוך 5"');
    expect(three).toContain('fill="#2563EB"');
    expect(three).not.toContain("★");
    const nine = renderToStaticMarkup(createElement(RrStars, { n: 9 }));
    expect(fills(nine)).toEqual(["full", "full", "full", "full", "full"]);
    expect(nine).toContain('aria-label="5 מתוך 5"');
    const below = renderToStaticMarkup(createElement(RrStars, { n: -2 }));
    expect(fills(below)).toEqual(["empty", "empty", "empty", "empty", "empty"]);
    expect(below).toContain('aria-label="0 מתוך 5"');
  });
  it("the snapshot: \"★4 · text\" → our stars and the text; \"★5\" alone → stars only; another shape → the text as it is", () => {
    const withText = renderToStaticMarkup(createElement(RrSnapshot, { text: "★4 · עבודה נקייה" }));
    expect(fills(withText)).toEqual(["full", "full", "full", "full", "empty"]);
    expect(withText).toContain("<bdi>עבודה נקייה</bdi>");
    expect(withText).not.toContain("★");
    const alone = renderToStaticMarkup(createElement(RrSnapshot, { text: "★5" }));
    expect(fills(alone)).toEqual(["full", "full", "full", "full", "full"]);
    expect(alone).not.toContain("<bdi>");
    expect(renderToStaticMarkup(createElement(RrSnapshot, { text: "טקסט אחר ★7" }))).toBe("<bdi>טקסט אחר ★7</bdi>");
  });
});
