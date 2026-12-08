import { describe, it, expect, beforeEach, vi } from "vitest";

// bloc SCORE-3 (SQL 288, החלטה 1135): הרשימה קוראת גם את rating_raw (הממוצע הפשוט, לצוות). לפני 288 העמודה לא קיימת (42703) —
// קוראים שוב בלעדיה והרשימה נטענת; כל שגיאה אחרת — "טעינת ספקים נכשלה" כמו קודם.
const selects: string[] = [];
let missingColumn = false;
let otherError: any = null;

vi.mock("@/lib/guard", () => ({ guard: async () => ({ ok: true, session: { id: "adm-1", email: "a@x.co", role: "admin" } }) }));
vi.mock("@/lib/auth", () => ({ auditLog: async () => {} }));
vi.mock("@/lib/supabase", () => ({
  adminClient: {
    from: (table: string) => {
      let cols = "";
      const chain: any = {
        select: (c: string) => { cols = c; if (table === "supplier_profiles") selects.push(c); return chain; },
        order: () => chain,
        eq: () => chain,
        is: () => chain,
        limit: async () => {
          if (table !== "supplier_profiles") return { data: [], error: null };
          if (otherError) return { data: null, error: otherError };
          if (missingColumn && cols.includes("rating_raw")) return { data: null, error: { code: "42703", message: 'column supplier_profiles.rating_raw does not exist' } };
          const row: any = { id: "s-1", user_id: "u-1", business_name: "א", verification_status: "verified", professional_license_url: null, rating: 3.8, rating_count: 1 };
          if (cols.includes("rating_raw")) row.rating_raw = 5;
          return { data: [row], error: null };
        },
      };
      return chain;
    },
    storage: { from: () => ({ createSignedUrls: async () => ({ data: [], error: null }) }) },
  },
}));

let GET: any;
beforeEach(async () => {
  ({ GET } = await import("../route"));
  selects.length = 0; missingColumn = false; otherError = null;
});

describe("suppliers GET — the plain average (bloc SCORE-3)", () => {
  it("reads rating_raw with the list (one read)", async () => {
    const j = await (await GET()).json();
    expect(selects).toHaveLength(1);
    expect(selects[0].split(/,\s*/)).toContain("rating_raw");
    expect(selects[0].split(/,\s*/)).toContain("rating");
    expect(j.suppliers[0]).toMatchObject({ rating: 3.8, rating_count: 1, rating_raw: 5 });
  });
  it("before SQL 288 (42703): once more without it, and the list loads", async () => {
    missingColumn = true;
    const res = await GET();
    expect(res.status).toBe(200);
    expect(selects).toHaveLength(2);
    expect(selects[1].split(/,\s*/)).not.toContain("rating_raw");
    expect(selects[1]).toBe(selects[0].replace(", rating_raw", ""));
    const j = await res.json();
    expect(j.suppliers[0].rating_raw).toBeUndefined();
    expect(j.suppliers[0].rating).toBe(3.8);
  });
  it("another error is not retried — the list did not load (500)", async () => {
    otherError = { code: "57014", message: "timeout" };
    const res = await GET();
    expect(res.status).toBe(500);
    expect(selects).toHaveLength(1);
  });
});
