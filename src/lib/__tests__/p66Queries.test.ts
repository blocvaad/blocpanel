// panel 66 (הבעלים 12/12: "איפה שיש לייעל תייעל"): התשלומים והתקלות — החיפוש, הסינון והעמודים עוברים לשרת, על כל השורות (עד
// עכשיו: 100 האחרונות, מסוננות בדפדפן). מה שבא מהכתובת מנוקה (בלי תווים ששוברים את ה-or של PostgREST, מצב רק מהרשימה, עמוד
// 1..500), ו"זוכה" כולל את המצב הישן refunded. גיל החוב: לפי החיוב הפתוח הוותיק בכל בניין.
import { describe, it, expect } from "vitest";
import { PAYMENTS_PAGE, PAYMENTS_EXPORT_MAX, applyPaymentFilters, parsePaymentsQuery, paymentsHref } from "@/lib/paymentsQuery";
import { TICKET_STATUS_VALUES, URGENT_PRIORITIES, applyTicketFilters, parseTicketsQuery, ticketStatusKey, ticketsHref } from "@/lib/ticketsQuery";
import { AGING_LABEL, agingOf, debtAging, type DebtRow } from "@/lib/debt";

/** שאילתה מדומה שרושמת כל קריאה. */
function rec() {
  const ops: Array<[string, unknown[]]> = [];
  const q = { eq: (...a: unknown[]) => (ops.push(["eq", a]), q), in: (...a: unknown[]) => (ops.push(["in", a]), q), or: (...a: unknown[]) => (ops.push(["or", a]), q) };
  return { q, ops };
}

describe("payments: the query from the address", () => {
  it("cleans the search, keeps only a known status and bounds the page", () => {
    expect(parsePaymentsQuery({})).toEqual({ q: "", status: "", page: 1 });
    expect(parsePaymentsQuery({ q: "  הרצל, 5 (א)  ", status: "paid", p: "3" })).toEqual({ q: "הרצל 5 א", status: "paid", page: 3 });
    // characters that would break or widen the PostgREST or() are gone
    expect(parsePaymentsQuery({ q: 'x%,status.eq.paid)*_"\\' }).q).toBe("x status.eq.paid");
    expect(parsePaymentsQuery({ q: "א".repeat(200) }).q).toHaveLength(60);
    for (const status of ["refunded", "PAID", "constructor", "x"]) expect(parsePaymentsQuery({ status }).status).toBe("");
    for (const status of ["pending", "pending_approval", "external_pending", "exempt", "cancelled", "credited"]) expect(parsePaymentsQuery({ status }).status).toBe(status);
    for (const [p, page] of [["abc", 1], ["0", 1], ["-4", 1], ["2.7", 2], ["999", 500], ["Infinity", 500]] as const) expect(parsePaymentsQuery({ p }).page).toBe(page);
    expect(parsePaymentsQuery({ q: ["a", "b"], status: ["paid", "pending"] })).toMatchObject({ q: "a", status: "paid" });
    expect(PAYMENTS_PAGE).toBe(30);
    expect(PAYMENTS_EXPORT_MAX).toBe(5000);
  });

  it("the address leaves out the defaults", () => {
    expect(paymentsHref({})).toBe("/payments");
    expect(paymentsHref({ q: "", status: "", page: 1 })).toBe("/payments");
    expect(paymentsHref({ q: "x", status: "paid", page: 2 })).toBe("/payments?q=x&status=paid&p=2");
    expect(paymentsHref({ status: "credited" }, "/api/payments/export")).toBe("/api/payments/export?status=credited");
    expect(new URL(paymentsHref({ q: "הרצל 5" }), "https://p.example").searchParams.get("q")).toBe("הרצל 5");
  });

  it("the filters on the query: credited includes the old refunded; the search covers the building and the tenant", () => {
    let r = rec();
    applyPaymentFilters(r.q, { q: "", status: "" });
    expect(r.ops).toEqual([]);
    r = rec();
    applyPaymentFilters(r.q, { q: "", status: "credited" });
    expect(r.ops).toEqual([["in", ["status", ["credited", "refunded"]]]]);
    r = rec();
    applyPaymentFilters(r.q, { q: "הרצל", status: "paid" });
    expect(r.ops).toEqual([["eq", ["status", "paid"]], ["or", ["building_name.ilike.%הרצל%,tenant_name.ilike.%הרצל%"]]]);
  });
});

describe("tickets: the query from the address", () => {
  it("a status from the list only (both languages behind it), urgent only as 1, the page bounded", () => {
    expect(parseTicketsQuery({})).toEqual({ q: "", status: "", page: 1, urgent: false });
    expect(parseTicketsQuery({ q: "מעלית", status: "in_progress", p: "2", urgent: "1" })).toEqual({ q: "מעלית", status: "in_progress", page: 2, urgent: true });
    expect(parseTicketsQuery({ urgent: "true" }).urgent).toBe(false);
    // "in" would let an Object.prototype member through as a status (and then a function as the in() values)
    for (const status of ["constructor", "toString", "__proto__", "hasOwnProperty", "valueOf", "פתוח", "OPEN"]) expect(parseTicketsQuery({ status }).status).toBe("");
    expect(parseTicketsQuery({ p: "1000" }).page).toBe(500);
  });

  it("the address, the status of a row and the filters", () => {
    expect(ticketsHref({})).toBe("/tickets");
    expect(ticketsHref({ q: "x", status: "open", urgent: true, page: 3 })).toBe("/tickets?q=x&status=open&urgent=1&p=3");
    expect(ticketsHref({ status: "", urgent: false, page: 1 })).toBe("/tickets");
    expect(["פתוח", "open", "בטיפול", "in_progress", "טופל", "resolved", "סגור", "closed"].map(ticketStatusKey))
      .toEqual(["open", "open", "in_progress", "in_progress", "resolved", "resolved", "closed", "closed"]);
    expect(ticketStatusKey(null)).toBe("open");
    expect(ticketStatusKey("something")).toBe("open");
    let r = rec();
    applyTicketFilters(r.q, { q: "", status: "", urgent: false });
    expect(r.ops).toEqual([]);
    r = rec();
    applyTicketFilters(r.q, { q: "מים", status: "closed", urgent: true });
    expect(r.ops).toEqual([
      ["in", ["status", TICKET_STATUS_VALUES.closed]],
      ["in", ["priority", URGENT_PRIORITIES]],
      ["or", ["title.ilike.%מים%,building_name.ilike.%מים%"]],
    ]);
    expect(TICKET_STATUS_VALUES.closed).toEqual(["סגור", "closed"]);
  });
});

describe("debt: how old is the oldest open charge", () => {
  const NOW = Date.parse("2026-12-12T10:00:00Z");
  const daysAgo = (d: number) => new Date(NOW - d * 86_400_000).toISOString();
  it("windows of up to a month, up to two, up to three, and older; no date is a fresh charge", () => {
    expect([0, 10, 30, 31, 60, 61, 90, 91, 400].map((d) => agingOf(daysAgo(d), NOW)))
      .toEqual(["fresh", "fresh", "fresh", "month", "month", "two", "two", "old", "old"]);
    expect(agingOf(null, NOW)).toBe("fresh");
    expect(agingOf("not a date", NOW)).toBe("fresh");
    expect(Object.keys(AGING_LABEL)).toEqual(["fresh", "month", "two", "old"]);
  });

  it("each building counts once, in the window of its oldest charge, with open and reported money (not external)", () => {
    const row = (id: string, o: Partial<DebtRow>): DebtRow => ({
      building_id: id, building_name: id, open_count: 0, open_amount: 0, approval_count: 0, approval_amount: 0, external_count: 0, external_amount: 0, oldest_open: null, ...o,
    });
    const out = debtAging([
      row("a", { open_count: 2, open_amount: 500, approval_count: 1, approval_amount: 250, external_count: 3, external_amount: 9999, oldest_open: daysAgo(100) }),
      row("b", { open_count: 1, open_amount: 300, oldest_open: daysAgo(5) }),
      row("c", { approval_count: 1, approval_amount: 120, oldest_open: daysAgo(45) }),
      // only external charges: not in the aging of open debt
      row("d", { external_count: 2, external_amount: 800, oldest_open: daysAgo(200) }),
    ], NOW);
    expect(out).toEqual({ fresh: { count: 1, amount: 300 }, month: { count: 1, amount: 120 }, two: { count: 0, amount: 0 }, old: { count: 1, amount: 750 } });
  });
});
