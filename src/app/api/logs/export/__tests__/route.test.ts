// bloc PANEL-OPS-1 (החלטה 923; ביקורת הפאנל #3): ייצוא היומן — audit.read; אותו סינון כמו המסך (ימי ישראל); עד 5,000 שורות;
// מה שמוסתר מהתפקיד מוסתר גם בקובץ; קובץ בטוח לאקסל; הייצוא נרשם; כשל → 503, לא קובץ ריק.
import { describe, it, expect, beforeEach, vi } from "vitest";

let guardArgs: any[] = [];
let session: any;
const audits: any[][] = [];
const calls: any[][] = [];
let pages: Array<{ data: any[] | null; error: any }> = [];

vi.mock("@/lib/guard", () => ({ guard: async (...a: any[]) => { guardArgs = a; return { ok: true, session }; } }));
vi.mock("@/lib/auth", () => ({ auditLog: async (...a: any[]) => { audits.push(a); } }));
vi.mock("@/lib/supabase", () => ({
  adminClient: {
    from(table: string) {
      calls.push(["from", table]);
      const b: any = {
        select(s: string) { calls.push(["select", s]); return b; },
        or(e: string) { calls.push(["or", e]); return b; },
        eq(c: string, v: any) { calls.push(["eq", c, v]); return b; },
        gte(c: string, v: any) { calls.push(["gte", c, v]); return b; },
        lt(c: string, v: any) { calls.push(["lt", c, v]); return b; },
        order(c: string) { calls.push(["order", c]); return b; },
        range(a: number, z: number) { calls.push(["range", a, z]); return Promise.resolve(pages.shift() ?? { data: [], error: null }); },
      };
      return b;
    },
  },
}));

import { GET } from "../route";
const req = (q: string): any => ({ url: `https://panel.test/api/logs/export?${q}`, headers: { get: (n: string) => (n === "x-forwarded-for" ? "9.9.9.9" : null) } });
const row = (i: number, o: any = {}) => ({ id: `l${i}`, action: "TRIAL_EXTENDED", admin_email: "support@bloc.test", entity_type: "building", entity_id: "b1", metadata: { days: 7, reason: "הוועד ביקש" }, created_at: "2026-12-02T08:30:00Z", ...o });

beforeEach(() => { guardArgs = []; audits.length = 0; calls.length = 0; pages = []; session = { id: "a", email: "admin@bloc.test", role: "admin" }; });

describe("GET /api/logs/export", () => {
  it("audit.read; the screen's filters with Israel days; a CSV with Hebrew headers and labels, no-store, logged", async () => {
    pages = [{ data: [row(1), row(2, { action: "=HYPERLINK(1)", admin_email: null })], error: null }];
    const r = await GET(req("action=TRIAL_EXTENDED&from=2026-12-01&to=2026-12-02&admin=support@bloc.test"));
    expect(guardArgs[0]).toEqual({ permission: "audit.read" });
    expect(r.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(r.headers.get("content-disposition")).toMatch(/^attachment; filename="panel-log-\d{4}-\d{2}-\d{2}\.csv"$/);
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(calls).toContainEqual(["eq", "action", "TRIAL_EXTENDED"]);
    expect(calls).toContainEqual(["gte", "created_at", "2026-11-30T22:00:00.000Z"]);
    expect(calls).toContainEqual(["lt", "created_at", "2026-12-02T22:00:00.000Z"]);
    const bytes = new Uint8Array(await r.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]); // BOM — אקסל פותח עברית נכון (text() מסיר אותו בפענוח)
    const text = new TextDecoder().decode(bytes);
    expect(text).toContain("מתי (שעון ישראל)");
    expect(text).toContain(",הארכת ניסיון,TRIAL_EXTENDED,");
    expect(text).not.toMatch(/(^|,)=HYPERLINK/m);
    expect(text).toContain("system");
    expect(audits[0].slice(1, 4)).toEqual(["LOGS_EXPORTED", "panel_audit_logs", undefined]);
    expect(audits[0][4]).toMatchObject({ rows: 2, truncated: false, filters: { action: "TRIAL_EXTENDED", from: "2026-12-01", to: "2026-12-02" } });
    expect(audits[0][5]).toBe("9.9.9.9");
  });
  it("a role without the reports permissions — the report rows are filtered out here too", async () => {
    session = { ...session, role: "admin" };
    pages = [{ data: [], error: null }];
    await GET(req(""));
    const hasOr = calls.some((c) => c[0] === "or");
    const { can } = await import("@/lib/permissions");
    expect(hasOr).toBe(!(can("admin", "dm_reports.read") && can("admin", "content_reports.read")));
  });
  it("pages of 1,000, at most 5,000 rows (truncated is logged); a failed page → 503 and no file, nothing logged", async () => {
    const full = Array.from({ length: 1000 }, (_, i) => row(i));
    pages = [0, 1, 2, 3, 4].map(() => ({ data: full, error: null }));
    await GET(req(""));
    expect(calls.filter((c) => c[0] === "range").map((c) => c[1])).toEqual([0, 1000, 2000, 3000, 4000]);
    expect(audits[0][4]).toMatchObject({ rows: 5000, truncated: true });
    audits.length = 0;
    pages = [{ data: null, error: { code: "X" } }];
    const r = await GET(req(""));
    expect(r.status).toBe(503);
    expect((await r.json()).error).toMatch(/לא נוצר קובץ/);
    expect(audits).toHaveLength(0);
  });
});
