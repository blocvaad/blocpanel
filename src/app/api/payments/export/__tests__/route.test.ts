// panel 66: ייצוא תשלומי הדיירים בשרת, עם אותו סינון של המסך, עד 5,000 שורות (עד עכשיו: בדפדפן, רק 100 האחרונים). payments.read;
// קובץ בטוח לאקסל; דירה מוסתרת נשארת מוסתרת; הייצוא נרשם ביומן בלי מה שחיפשו; כשל — 503, לא קובץ ריק.
import { describe, it, expect, beforeEach, vi } from "vitest";

let guardArgs: any[] = [];
const audits: any[][] = [];
const calls: any[][] = [];
let pages: Array<{ data: any[] | null; error: any }> = [];

vi.mock("@/lib/guard", () => ({ guard: async (...a: any[]) => { guardArgs = a; return { ok: true, session: { id: "a", email: "admin@bloc.test", role: "admin" } }; } }));
vi.mock("@/lib/auth", () => ({ auditLog: async (...a: any[]) => { audits.push(a); } }));
vi.mock("@/lib/supabase", () => ({
  adminClient: {
    from(table: string) {
      calls.push(["from", table]);
      const b: any = {
        select(s: string) { calls.push(["select", s]); return b; },
        or(e: string) { calls.push(["or", e]); return b; },
        eq(c: string, v: any) { calls.push(["eq", c, v]); return b; },
        in(c: string, v: any) { calls.push(["in", c, v]); return b; },
        order(c: string) { calls.push(["order", c]); return b; },
        range(a: number, z: number) { calls.push(["range", a, z]); return Promise.resolve(pages.shift() ?? { data: [], error: null }); },
      };
      return b;
    },
  },
}));

import { GET } from "../route";
const req = (q: string): any => ({ url: `https://panel.test/api/payments/export?${q}`, headers: { get: (n: string) => (n === "x-forwarded-for" ? "9.9.9.9, 10.0.0.1" : null) } });
const pay = (i: number, o: any = {}) => ({
  id: `p${i}`, building_name: "בניין לדוגמה 1", tenant_name: "דייר לדוגמה", apartment_display: "4", amount: 350, status: "paid",
  description: "ועד בית דצמבר", created_at: "2026-12-01T22:30:00Z", ...o,
});

beforeEach(() => { guardArgs = []; audits.length = 0; calls.length = 0; pages = []; });

describe("GET /api/payments/export", () => {
  it("payments.read; the filters of the screen; a CSV safe for Excel with Israel dates; logged without the search text", async () => {
    pages = [{ data: [pay(1), pay(2, { tenant_name: "=HYPERLINK(1)", apartment_display: "🔒", status: "credited" })], error: null }];
    const r = await GET(req("q=" + encodeURIComponent("הרצל, 5") + "&status=credited"));
    expect(guardArgs[0]).toEqual({ permission: "payments.read" });
    expect(calls).toContainEqual(["from", "panel_payments_view"]);
    expect(calls).toContainEqual(["in", "status", ["credited", "refunded"]]);
    expect(calls).toContainEqual(["or", "building_name.ilike.%הרצל 5%,tenant_name.ilike.%הרצל 5%"]);
    expect(calls).toContainEqual(["range", 0, 999]);
    expect(r.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(r.headers.get("content-disposition")).toMatch(/^attachment; filename="payments-\d{4}-\d{2}-\d{2}\.csv"$/);
    expect(r.headers.get("cache-control")).toBe("no-store");
    const bytes = new Uint8Array(await r.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const text = new TextDecoder().decode(bytes);
    expect(text).toContain("תאריך,בניין,דייר,דירה,סכום,סטטוס,תיאור,מזהה");
    // 22:30Z on 1/12 is already 2/12 in Israel
    expect(text).toContain("02.12.2026,בניין לדוגמה 1,דייר לדוגמה,4,350,");
    expect(text).not.toMatch(/(^|,)=HYPERLINK/m);
    expect(text).toContain("'=HYPERLINK(1),מוסתר,350");
    expect(text).not.toContain("🔒");
    expect(audits).toHaveLength(1);
    expect(audits[0].slice(1, 4)).toEqual(["PAYMENTS_EXPORTED", "payments", undefined]);
    expect(audits[0][4]).toEqual({ filters: { q: "yes", status: "credited" }, rows: 2, truncated: false });
    expect(JSON.stringify(audits[0])).not.toContain("הרצל");
    expect(audits[0][5]).toBe("9.9.9.9");
  });

  it("pages through to 5,000 rows at most and says it was cut", async () => {
    const full = Array.from({ length: 1000 }, (_, i) => pay(i));
    pages = [0, 1, 2, 3, 4, 5].map(() => ({ data: full, error: null }));
    const r = await GET(req(""));
    const ranges = calls.filter((c) => c[0] === "range");
    expect(ranges).toEqual([["range", 0, 999], ["range", 1000, 1999], ["range", 2000, 2999], ["range", 3000, 3999], ["range", 4000, 4999]]);
    const lines = (await r.text()).trimEnd().split("\r\n");
    expect(lines).toHaveLength(1 + 5000);
    expect(audits[0][4]).toMatchObject({ rows: 5000, truncated: true, filters: { q: "", status: "" } });
  });

  it("a failed read is 503 with words, no file and no log line", async () => {
    pages = [{ data: null, error: { code: "BLOC_UNAVAILABLE" } }];
    const r: any = await GET(req("status=paid"));
    expect(r.status).toBe(503);
    expect((await r.json()).error).toContain("לא נוצר קובץ");
    expect(audits).toHaveLength(0);
  });
});
