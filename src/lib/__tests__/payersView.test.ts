// bloc PAY-HYP-2b (החלטות 1113–1114): lib/payersView — הניסוח של "משלמים והחזרים". המספרים מ-bloc; כאן: מה נוצל במילים,
// "מגיע עכשיו" (סכום / "לפחות" / "לא ידוע" / "—"), מתי אפשר לסיים את מה שהוחזר, כמה עוד אפשר להחזיר, והסכום שהטופס נפתח עליו.
import { describe, it, expect } from "vitest";
import {
  ils, usageText, usedPct, dueText, payerDueText, totalDueText, endLabel, canEnd, refundableAgorot, parseAmount, defaultAmount, refundFormCheck,
  liveText, filterPayers, fmtDate,
} from "../payersView";
import type { PayerDue, PayerOrder, PayerRow } from "../blocRead";

const NOW = new Date("2026-12-07T08:00:00.000Z");
const due = (o: Partial<PayerDue> = {}): PayerDue => ({ dueAgorot: 4646, refundedAgorot: 0, unit: "days", used: 7, total: 31, reason: null, ...o });
const order = (o: Partial<PayerOrder> = {}): PayerOrder => ({
  id: "e0000000-0000-4000-8000-000000000001", kind: "subscription", label: "Core", amountAgorot: 5900, paidAt: "2026-12-01T08:00:00.000Z",
  tx: "0001", invoice: null, prorated: false, coversFrom: "2026-12-01T08:00:00.000Z", coversUntil: "2027-01-01T08:00:00.000Z", due: due(), refunds: [], ...o,
});
const row = (o: Partial<PayerRow> = {}): PayerRow => ({
  ownerType: "building", ownerId: "b0000000-0000-4000-8000-000000000001", name: "הרצל 5", live: null, paidAgorot: 5900, refundedAgorot: 0,
  dueAgorot: 4646, dueUnknown: false, orders: 1, lastPaidAt: "2026-12-01T08:00:00.000Z", kinds: { subscription: 1 }, ...o,
});

describe("amounts", () => {
  it("₪ from agorot: whole shekels plain, otherwise two decimals", () => {
    expect(ils(11900)).toBe("₪119");
    expect(ils(4760)).toBe("₪47.60");
    expect(ils(5)).toBe("₪0.05");
    expect(ils(1234500)).toBe("₪12,345");
  });
  it("the field: shekels with up to two decimals, a ₪ sign or commas allowed; anything else is not an amount", () => {
    expect(parseAmount("47.6")).toBe(4760);
    expect(parseAmount("₪ 1,234.05")).toBe(123405);
    expect(parseAmount("47")).toBe(4700);
    for (const bad of ["", "0", "0.00", "-5", "4.567", "abc", "1e3", "1234567"]) expect([bad, parseAmount(bad)]).toEqual([bad, null]);
  });
});

describe("what was used, in words", () => {
  it("days, units, hours — and what cannot be said", () => {
    expect(usageText(due())).toBe("נוצלו 7 מתוך 31 ימים");
    expect(usageText(due({ unit: "units", used: 300, total: 1000 }))).toBe("נוצלו 300 מתוך 1,000 יחידות");
    expect(usageText(due({ unit: "hours", used: 20, total: 72 }))).toBe("נשארו 52 מתוך 72 שעות");
    expect(usageText(due({ unit: "hours", used: 80, total: 72, reason: "ended" }))).toBe("ההקפצה הסתיימה");
    expect(usageText(due({ reason: "unknown", used: null, total: null, dueAgorot: null }))).toBe("לא ידוע מה התשלום כיסה");
    expect(usageText(due({ reason: "refunded" }))).toBe("הוחזר");
    expect(usageText(due({ reason: "expired", unit: "units" }))).toBe("פג תוקף");
    expect(usageText(due({ reason: "not_applied", used: 0, total: null }))).toBe("התשלום לא הוחל — לא נוצל ממנו כלום");
  });
  it("the bar: the share used; refunded / expired are full; unknown is no bar (not 0)", () => {
    expect(usedPct(due())).toBe(23);
    expect(usedPct(due({ used: 40, total: 31 }))).toBe(100);
    expect(usedPct(due({ reason: "refunded", used: null, total: null }))).toBe(100);
    expect(usedPct(due({ reason: "unknown", used: null, total: null }))).toBeNull();
    expect(usedPct(due({ reason: "not_applied", used: 0, total: null }))).toBe(0);
  });
});

describe('"מגיע עכשיו"', () => {
  it("one payment: the amount, \"—\" when nothing is due, \"לא ידוע\" when it cannot be computed", () => {
    expect(dueText(due())).toBe("₪46.46");
    expect(dueText(due({ dueAgorot: 0 }))).toBe("—");
    expect(dueText(due({ dueAgorot: null, reason: "unknown" }))).toBe("לא ידוע");
  });
  it("a payer, and the whole list: a part unknown is \"לפחות\" — never a total that looks complete; nothing known is \"לא ידוע\"", () => {
    expect(payerDueText(row())).toBe("₪46.46");
    expect(payerDueText(row({ dueAgorot: 0 }))).toBe("—");
    expect(payerDueText(row({ dueUnknown: true }))).toBe("לפחות ₪46.46");
    expect(payerDueText(row({ dueUnknown: true, dueAgorot: 0 }))).toBe("לא ידוע");
    expect(totalDueText([row(), row({ dueAgorot: 1000 })])).toBe("₪56.46");
    expect(totalDueText([row(), row({ dueAgorot: 1000, dueUnknown: true })])).toBe("לפחות ₪56.46");
    expect(totalDueText([])).toBe("—");
  });
});

describe("recording a refund", () => {
  it("what \"end\" ends, by the kind of payment", () => {
    expect(endLabel("subscription")).toBe("לסיים את המנוי עכשיו");
    expect(endLabel("renewal")).toBe("לסיים את המנוי עכשיו");
    expect(endLabel("ai_topup")).toBe("להוריד את היחידות שלא נוצלו");
    expect(endLabel("boost")).toBe("לעצור את ההקפצה");
  });
  it("\"end\" on a subscription only while the payment still covers today (bloc refuses it otherwise: not_current); AI / boost while there is something to end", () => {
    expect(canEnd(order(), NOW)).toBe(true);
    expect(canEnd(order({ coversUntil: "2026-12-07T08:00:00.000Z" }), NOW)).toBe(false);
    expect(canEnd(order({ coversUntil: null, due: due({ reason: "unknown", dueAgorot: null }) }), NOW)).toBe(false);
    expect(canEnd(order({ kind: "renewal" }), NOW)).toBe(true);
    expect(canEnd(order({ kind: "ai_topup", coversUntil: null, due: due({ unit: "units" }) }), NOW)).toBe(true);
    expect(canEnd(order({ kind: "ai_topup", coversUntil: null, due: due({ reason: "expired" }) }), NOW)).toBe(false);
    expect(canEnd(order({ kind: "boost", coversUntil: null, due: due({ reason: "ended" }) }), NOW)).toBe(false);
    // a payment that was never applied: never "end" — it would end the plan the payer still has (bloc refuses it: not_applied)
    for (const kind of ["subscription", "ai_topup", "boost"] as const) expect([kind, canEnd(order({ kind, due: due({ reason: "not_applied", dueAgorot: 5900, used: 0 }) }), NOW)]).toEqual([kind, false]);
  });
  it("what is left to refund: paid minus every refund recorded; never below 0", () => {
    const r = (a: number) => ({ id: String(a), amountAgorot: a, hypRef: "R", effect: "kept" as const, note: "x".repeat(10), actor: "a@b.c", at: "2026-12-03T08:00:00.000Z" });
    expect(refundableAgorot(order())).toBe(5900);
    expect(refundableAgorot(order({ refunds: [r(1000), r(900)] }))).toBe(4000);
    expect(refundableAgorot(order({ refunds: [r(5900), r(100)] }))).toBe(0);
  });
  it("the form: ready only with an amount up to what is left, a Hyp number, and a note of 10 characters; each problem said", () => {
    const ok = { amount: "46.46", hypRef: "99001122", note: "הוחזר בפורטל, ימים שלא נוצלו", maxAgorot: 5900 };
    expect(refundFormCheck(ok)).toEqual({ agorot: 4646, amountError: null, refError: null, ready: true });
    expect(refundFormCheck({ ...ok, amount: "59.01" })).toMatchObject({ ready: false, amountError: "לא יותר מ-₪59 (מה שנשאר להחזיר)" });
    expect(refundFormCheck({ ...ok, amount: "59" }).ready).toBe(true);
    expect(refundFormCheck({ ...ok, amount: "abc" })).toMatchObject({ ready: false, amountError: "סכום לא תקין" });
    expect(refundFormCheck({ ...ok, amount: "" })).toMatchObject({ ready: false, amountError: null });
    expect(refundFormCheck({ ...ok, hypRef: "9900 1122" })).toMatchObject({ ready: false, refError: "ספרות ואותיות לועזיות בלבד" });
    expect(refundFormCheck({ ...ok, hypRef: "  " })).toMatchObject({ ready: false, refError: "ספרות ואותיות לועזיות בלבד" });
    // not typed yet: no error under the field, but not ready
    expect(refundFormCheck({ ...ok, hypRef: "" })).toMatchObject({ ready: false, refError: null });
    expect(refundFormCheck({ ...ok, note: "קצר מדי" }).ready).toBe(false);
    expect(refundFormCheck({ ...ok, note: "          " }).ready).toBe(false);
    expect(refundFormCheck({ ...ok, busy: true }).ready).toBe(false);
  });
  it("the form opens on what is due (known and above 0); otherwise empty — never a guess", () => {
    expect(defaultAmount(order())).toBe("46.46");
    expect(defaultAmount(order({ due: due({ dueAgorot: 0 }) }))).toBe("");
    expect(defaultAmount(order({ due: due({ dueAgorot: null, reason: "unknown" }) }))).toBe("");
  });
});

describe("the list", () => {
  it("the live plan line", () => {
    expect(liveText(row())).toBeNull();
    expect(liveText(row({ live: { planId: "large", plan: "Plus", status: "cancel_pending", until: "2027-01-01T08:00:00.000Z", cancelRequested: true } })))
      .toBe(`Plus · בוטל, עד סוף התקופה · עד ${fmtDate("2027-01-01T08:00:00.000Z")}`);
    expect(liveText(row({ live: { planId: "x", plan: "X", status: "weird", until: null, cancelRequested: false } }))).toBe("X · weird");
  });
  it("search: part of the name, or the start of the id", () => {
    const rows = [row(), row({ ownerId: "c0000000-0000-4000-8000-000000000001", name: "ניהול בע\"מ", ownerType: "management_company" }), row({ ownerId: "a1", name: null })];
    expect(filterPayers(rows, "  ")).toHaveLength(3);
    expect(filterPayers(rows, "הרצל").map((r) => r.ownerId)).toEqual(["b0000000-0000-4000-8000-000000000001"]);
    expect(filterPayers(rows, "C0000").map((r) => r.ownerType)).toEqual(["management_company"]);
  });
});
