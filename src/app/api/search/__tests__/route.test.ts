// bloc PANEL-OPS-1 (ביקורת הפאנל #1, #11, #19): החיפוש הגלובלי — search.read מפורש; פרטי קשר כמפתח ובתוצאה רק עם contact.read
// (תמיכה, מנהל, סופר-אדמין); צפייה — שמות בלבד ופרטים מוסתרים; בלי מטמון; קבוצה שנכשלה נאמרת.
import { describe, it, expect, beforeEach, vi } from "vitest";

let guardArgs: any[] = [];
let session: any;
const ors: Array<{ table: string; expr: string }> = [];
let failTable: string | null = null;

vi.mock("@/lib/guard", () => ({ guard: async (...a: any[]) => { guardArgs = a; return { ok: true, session }; } }));
vi.mock("@/lib/supabase", () => ({
  adminClient: {
    from(table: string) {
      const rows: Record<string, any[]> = {
        profiles: [{ id: "p1", full_name: "דנה לוי", email: "dana@example.com", phone: "0501234567", role: "tenant", deleted_at: null }],
        buildings: [], management_companies: [], supplier_profiles: [], panel_tickets_view: [],
      };
      const b: any = {
        select() { return b; },
        or(expr: string) { ors.push({ table, expr }); return b; },
        ilike(c: string, v: string) { ors.push({ table, expr: `${c}.ilike.${v}` }); return b; },
        limit() { return Promise.resolve(failTable === table ? { data: null, error: { code: "X" } } : { data: rows[table] ?? [], error: null }); },
      };
      return b;
    },
  },
}));

import { GET } from "../route";
const req = (q: string): any => ({ url: `https://panel.test/api/search?q=${encodeURIComponent(q)}` });

beforeEach(() => { guardArgs = []; ors.length = 0; failTable = null; session = { id: "s", email: "s@bloc.test", role: "support" }; });

describe("GET /api/search", () => {
  it("search.read; support searches by email / phone and sees them in full; no-store", async () => {
    const r = await GET(req("0501234"));
    expect(guardArgs[0]).toEqual({ permission: "search.read" });
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(ors.find((o) => o.table === "profiles")!.expr).toBe("full_name.ilike.%0501234%,email.ilike.%0501234%,phone.ilike.%0501234%");
    const j = await r.json();
    expect(j.results[0]).toMatchObject({ type: "person", href: "/tenants/p1", sub: "dana@example.com · 0501234567" });
    expect(j.failed).toEqual([]);
  });
  it("viewer: names only as keys (no 'whose number is this'), and the contact in the result masked", async () => {
    session = { ...session, role: "viewer" };
    const j = await (await GET(req("dana@example.com"))).json();
    expect(ors.find((o) => o.table === "profiles")!.expr).toBe("full_name.ilike.%dana@example.com%");
    expect(ors.find((o) => o.table === "management_companies")!.expr).toBe("name.ilike.%dana@example.com%");
    expect(j.results[0].sub).not.toContain("dana@example.com");
    expect(j.results[0].sub).not.toContain("0501234567");
  });
  it("LIKE / PostgREST characters are cleaned; a failed group → failed, not 'nothing found'", async () => {
    await GET(req("da%n_a,(x)"));
    for (const o of ors) expect(o.expr).not.toMatch(/[(%_]x|\(|\)/);
    failTable = "profiles";
    const j = await (await GET(req("דנה"))).json();
    expect(j.failed).toEqual(["person"]);
  });
});
