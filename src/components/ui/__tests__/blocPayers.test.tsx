// bloc PAY-HYP-2b (החלטות 1113–1114): "משלמים והחזרים" — רינדור של הרכיבים עם מה ש-bloc מחזיר בדיוק: tests/fixtures/payhyp2b
// (אותם קבצים, בייט בבייט, כמו ב-bloc; שם blocPayers.test.ts בודק שהם הפלט של readBlocPayers / readBlocPayer על אותם נתונים).
//   • הרשימה: שם, סוג, מגיע עכשיו ("לפחות" כשחלק לא ידוע), שולם / הוחזר, המנוי החי; ריקה — משפט, לא טבלה ריקה.
//   • משלם: כל תשלום — מה נוצל, מגיע עכשיו, ההחזרים שנרשמו; "נרשם החזר" רק כשנשאר מה להחזיר; הכרטיס: 4 ספרות ותוקף MM/YY.
//   • הטופס: נפתח על מה שמגיע, מספר העסקה ב-Hyp; "לסיים" רק כשאפשר (מנוי שעוד מכסה את היום); כפתור כבוי עד שהכל מולא.
import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PayersTable, PayerDetail, FailedLine, RefundForm, type RefundSubmit } from "../BlocPayers";
import type { PayerRead, PayersRead } from "@/lib/blocRead";

const fx = <T,>(f: string): T => JSON.parse(readFileSync(join(process.cwd(), "tests/fixtures/payhyp2b", f), "utf8")) as T;
const LIST = fx<PayersRead>("payers.json");
const BUILDING = fx<PayerRead>("payer-building.json");
const COMPANY = fx<PayerRead>("payer-company.json");
const USER = fx<PayerRead>("payer-user.json");
const NOT_APPLIED = fx<PayerRead>("payer-not-applied.json");
/** the clock of the fixtures (bloc: NOW in blocPayers.test.ts) */
const NOW = new Date("2026-12-07T08:00:00.000Z");
const noop: RefundSubmit = async () => ({ ok: true, message: "" });
const html = (el: ReturnType<typeof createElement>) => renderToStaticMarkup(el);
const text = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ");
/** the tag that carries the attribute (attributes in any order) */
const tagWith = (h: string, attr: string) => h.match(new RegExp(`<[a-z]+[^>]*${attr}="[^"]*"[^>]*>`))?.[0] ?? "";
const between = (h: string, from: string, to: string) => h.slice(h.indexOf(from), to ? h.indexOf(to, h.indexOf(from) + from.length) : undefined);

describe("the list", () => {
  const h = html(createElement(PayersTable, { rows: LIST.payers, onOpen: () => {} }));
  it("a row per payer, newest payment first: name, kind, what is due now", () => {
    expect([...h.matchAll(/data-payer="([^"]+)"/g)].map((m) => m[1])).toEqual(LIST.payers.map((p) => p.ownerId));
    const t = text(h);
    expect(t).toContain("הרצל 5 · בניין");
    expect(t).toContain("דנה · משתמש (הקפצה)");
    expect(t).toContain("ניהול בע\"מ · חברת ניהול");
    expect([...h.matchAll(/data-payer-due="">([^<]+)</g)].map((m) => m[1])).toEqual(["₪102.13", "₪10", "לא ידוע", "₪46.67"]);
  });
  it("paid, refunded, the number of payments, and the live plan", () => {
    const t = text(h);
    expect(t).toContain("שולם ₪126.39 · הוחזר ₪3.30 · 3 תשלומים");
    expect(t).toContain("שולם ₪15 · תשלום אחד · אחרון");
    expect(t).toContain("Plus · פעיל · עד");
    expect(t).toContain("bloc ניהול (Team) · פעיל");
  });
  it("no payments yet — a sentence, not an empty table", () => {
    expect(text(html(createElement(PayersTable, { rows: [], onOpen: () => {} })))).toContain("עוד אין תשלומים ל-bloc במסוף של bloc ב-Hyp.");
  });
  it("a part that did not load is said by name", () => {
    expect(html(createElement(FailedLine, { failed: [] }))).toBe("");
    expect(text(html(createElement(FailedLine, { failed: ["refunds", "card"] })))).toContain("לא נטען מ-bloc: ההחזרים שנרשמו, הכרטיס השמור. מה שתלוי בזה מסומן \"לא ידוע\".");
  });
});

describe("one payer", () => {
  const h = html(createElement(PayerDetail, { data: BUILDING, onRefund: noop, now: NOW }));
  it("each payment: what it is, what it covered, what was used, what is due", () => {
    expect([...h.matchAll(/data-order="([^"]+)"/g)].map((m) => m[1])).toEqual(BUILDING.orders.map((o) => o.id));
    const up = text(between(h, 'data-order="e0000000-0000-4000-8000-000000000002"', "data-order="));
    expect(up).toContain("Plus · שדרוג (ההפרש)");
    expect(up).toContain("נוצלו 1 מתוך 25 ימים");
    expect(up).toContain("מגיע עכשיו: ₪46.45");
    const pack = text(between(h, 'data-order="e0000000-0000-4000-8000-000000000003"', "data-order="));
    expect(pack).toContain("נוצלו 300 מתוך 1,000 יחידות");
    expect(pack).toContain("מגיע עכשיו: ₪10 · כבר הוחזר ₪3.30");
    // the refund recorded on it: when, how much, the Hyp number, what happened, who
    expect(pack).toContain("החזר ₪3.30 · Hyp R1 · נשאר · staff@bloc.co.il");
    const first = text(between(h, 'data-order="e0000000-0000-4000-8000-000000000001"', ""));
    expect(first).toContain("Core");
    expect(first).toContain("נוצלו 7 מתוך 31 ימים");
  });
  it("the total, and the saved card: last 4 and expiry as MM/YY (stored YYMM) — nothing else of it", () => {
    expect(text(h)).toContain("מגיע עכשיו ₪102.13");
    expect(text(h)).toContain("כרטיס שמור לחידוש: •••• 1234 · תוקף 12/29");
    expect(h).not.toMatch(/token|4580/);
  });
  it("\"נרשם החזר\" on every payment that still has something to refund", () => {
    expect([...h.matchAll(/data-refund-open="([^"]+)"/g)].map((m) => m[1])).toEqual(BUILDING.orders.map((o) => o.id));
    const allRefunded: PayerRead = { ...USER, orders: USER.orders.map((o) => ({ ...o, refunds: [{ id: "r", amountAgorot: o.amountAgorot, hypRef: "R9", effect: "ended", note: "x".repeat(10), actor: "a@b.c", at: "2026-12-07T09:00:00.000Z" }] })) };
    expect(html(createElement(PayerDetail, { data: allRefunded, onRefund: noop, now: NOW }))).not.toContain("data-refund-open");
  });
  it("a renewal whose cover is not known: \"לא ידוע\" (not ₪0), and the total says part of it is unknown", () => {
    const t = text(html(createElement(PayerDetail, { data: COMPANY, onRefund: noop, now: NOW })));
    expect(t).toContain("לא ידוע מה התשלום כיסה");
    expect(t).toContain("מגיע עכשיו: לא ידוע");
    expect(t).toContain("מגיע עכשיו לא ידוע (חלק לא ידוע)");
  });
  it("a payer with nothing paid — a sentence", () => {
    expect(text(html(createElement(PayerDetail, { data: { payer: null, orders: [], card: null, failed: [] }, onRefund: noop })))).toContain("אין תשלומים שעברו למשלם הזה.");
  });
});

describe("the refund form", () => {
  const form = (o: PayerRead["orders"][number], now = NOW) => html(createElement(RefundForm, { order: o, onSubmit: noop, now }));
  it("opens on what is due, names the Hyp transaction, and stays off until the number and the note are in", () => {
    const up = BUILDING.orders[0];
    const h = form(up);
    expect(tagWith(h, "data-refund-amount")).toContain('value="46.45"');
    expect(text(h)).toContain("קודם מחזירים בפורטל של Hyp (העסקה 0002), ואז רושמים כאן את מספר ההחזר.");
    expect(tagWith(h, "data-refund-submit")).toContain('disabled=""');
    expect(text(h)).toContain("רישום החזר של ₪46.45");
  });
  it("a subscription that still covers today: \"לסיים את המנוי עכשיו\" chosen; one that no longer does — only recording", () => {
    const up = BUILDING.orders[0];
    expect(tagWith(form(up), "data-refund-end")).toContain('checked=""');
    expect(tagWith(form(up), "data-refund-end")).not.toContain('disabled=""');
    const after = form(up, new Date("2027-01-01T08:00:00.000Z"));
    expect(tagWith(after, "data-refund-end")).toContain('disabled=""');
    expect(tagWith(after, "data-refund-end")).not.toContain('checked=""');
    expect(tagWith(after, "data-refund-keep")).toContain('checked=""');
    expect(text(after)).toContain("התשלום הזה כבר לא מכסה את היום, ולכן אפשר רק לרשום.");
    expect(after).toContain('data-refund-why="not_current"');
  });
  it("what \"end\" ends, by the kind: the units of an AI pack, a boost", () => {
    expect(text(form(BUILDING.orders[1]))).toContain("להוריד את היחידות שלא נוצלו");
    expect(text(form(USER.orders[0]))).toContain("לעצור את ההקפצה");
    expect(text(form(USER.orders[0]))).toContain("רק לרשום (החזר של רצון טוב, בלי לסיים)");
  });
  it("a payment never applied (an upgrade whose period moved): all of it is due, the form opens on it, and only recording", () => {
    const o = NOT_APPLIED.orders[0];
    const card = text(html(createElement(PayerDetail, { data: NOT_APPLIED, onRefund: noop, now: NOW })));
    expect(card).toContain("התשלום לא הוחל — לא נוצל ממנו כלום");
    expect(card).toContain("מגיע עכשיו: ₪46.67");
    const h = form(o);
    expect(tagWith(h, "data-refund-amount")).toContain('value="46.67"');
    expect(tagWith(h, "data-refund-end")).toContain('disabled=""');
    expect(tagWith(h, "data-refund-keep")).toContain('checked=""');
    expect(h).toContain('data-refund-why="not_applied"');
  });
  it("nothing known to be due (a renewal paid before 286): an empty amount, never a guess", () => {
    expect(tagWith(form(COMPANY.orders[0]), "data-refund-amount")).toContain('value=""');
  });
});
