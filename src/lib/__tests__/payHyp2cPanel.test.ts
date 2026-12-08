// bloc PAY-HYP-2c (שלב 11; החלטות 1111, 1118): Pro לספקים נגבה באותו מסוף של bloc ב-Hyp — הפאנל מכיר ספק כמשלם.
//   • "משלמים והחזרים": ספק הוא סוג משלם (התווית "ספק", החיפוש לפי שם העסק), והמסלול שלו "Pro לספקים".
//   • מסך החיובים: השם של ספק — שם העסק מ-supplier_profiles (נבדק ב-api/billing/__tests__/route.test.ts).
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { OWNER_LABEL, filterPayers } from "../payersView";
import { anyPlanLabel, planLabel, SUPPLIER_PRO_PLAN_ID } from "../plans";
import type { PayerRow } from "../blocRead";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const row = (o: Partial<PayerRow> = {}): PayerRow => ({
  ownerType: "supplier", ownerId: "5a000000-0000-4000-8000-00000000005a", name: "כהן חשמל", live: null, paidAgorot: 6900, refundedAgorot: 0,
  dueAgorot: 0, dueUnknown: false, orders: 1, lastPaidAt: "2026-12-15T08:00:00.000Z", kinds: { subscription: 1 }, ...o,
});

describe("a supplier as a payer of bloc", () => {
  it("the label of the payer type", () => {
    expect(OWNER_LABEL.supplier).toBe("ספק");
    expect(OWNER_LABEL.building).toBe("בניין");
  });
  it("the plan: Pro לספקים — and the other plans as before", () => {
    expect(SUPPLIER_PRO_PLAN_ID).toBe("supplier_pro");
    expect(anyPlanLabel("supplier_pro")).toBe("Pro לספקים");
    expect(anyPlanLabel("tower")).toBe(planLabel("tower"));
    expect(anyPlanLabel(null)).toBe("—");
  });
  it("found by the business name, like any payer", () => {
    expect(filterPayers([row(), row({ ownerType: "building", ownerId: "b0000000-0000-4000-8000-000000000001", name: "הרצל 5" })], "כהן")).toHaveLength(1);
  });
  it("the payers route and the type take a supplier; the billing screen reads the supplier name", () => {
    expect(read("src/app/api/billing/payers/route.ts")).toContain('const OWNER_TYPES = ["building", "management_company", "supplier", "user"] as const;');
    expect(read("src/lib/blocRead.ts")).toContain('export type PayerOwnerType = "building" | "management_company" | "supplier" | "user";');
    expect(read("src/app/api/billing/route.ts")).toContain('adminClient.from("supplier_profiles").select("id, business_name").in("id", supplierIds)');
  });
});
