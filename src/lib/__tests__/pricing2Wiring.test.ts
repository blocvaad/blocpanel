// bloc PRICING-2 + AI-WEEK (החלטות 787–793): הפאנל מציג ושולח את אותם מספרים כמו bloc — מחירי המסלולים (lib/plans של bloc),
// מסלולי חברות הניהול (lib/billing/managementPlans) והמכסה השבועית בדף הבניין (p_weekly — Core / Plus; Pro כלול).
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { GRANTABLE_MGMT_PLAN_IDS, MGMT_PLAN_OPTIONS, PLAN_OPTIONS } from "../plans";
import { companyGrantSchema } from "../validation";

describe("the prices the panel shows are bloc's", () => {
  it("building plans: Core 59, Plus 129, Pro 249, Management Team 849", () => {
    expect(PLAN_OPTIONS.map((p) => [p.value, p.label, p.price])).toEqual([
      ["free", "ללא מסלול", 0], ["building", "Core", 59], ["large", "Plus", 129], ["tower", "Pro", 249], ["company", "Management Team", 849],
    ]);
  });
  it("management plans: Solo 5 / 449, Team 10 / 849, Business 30 / 2,190; the old Pro kept by name for whoever is on it", () => {
    expect(MGMT_PLAN_OPTIONS.map((p) => [p.value, p.price, p.maxBuildings])).toEqual([
      ["mgmt_free", 0, 1], ["mgmt_solo", 449, 5], ["mgmt_start", 849, 10], ["mgmt_growth", 2190, 30], ["mgmt_pro", 2490, 75],
      ["mgmt_enterprise", 0, Number.POSITIVE_INFINITY],
    ]);
    // PRICING-2b: the staff name says it is not sold, without "מסלול קודם"
    expect(MGMT_PLAN_OPTIONS.find((p) => p.value === "mgmt_pro")!.label).toBe("Pro 75 · לא נמכר");
  });
});

describe("the building page asks for the week the way bloc does", () => {
  const page = readFileSync("src/app/(panel)/buildings/[id]/page.tsx", "utf8");
  it("p_pool is the plan's week and p_weekly is on only for Core / Plus (265); an included plan reads as fair use", () => {
    expect(page).toContain("p_pool: aiWeeklyFor(aiPlan), p_weekly: aiIsWeekly(aiPlan),");
    expect(page).toContain("aiCreditsView(aiRes.data as AIQuotaStatus, { included: aiIncluded(aiPlan) })");
  });
});

// PRICING-2b (bloc, החלטה 796): המסלול הקודם (Pro 75) כבר לא מוענק — הבורר לא מציע אותו, והבדיקה מסרבת לו (וגם bloc).
describe("the old Pro is not granted again", () => {
  const ID = "11111111-1111-4111-8111-111111111111";
  it("not in the grantable list; the grant check refuses it; the company card's picker filters it out", () => {
    expect([...GRANTABLE_MGMT_PLAN_IDS]).toEqual(["mgmt_solo", "mgmt_start", "mgmt_growth", "mgmt_enterprise"]);
    expect(companyGrantSchema.safeParse({ id: ID, action: "grant", plan: "mgmt_pro", reason: "שותפות" }).success).toBe(false);
    expect(companyGrantSchema.safeParse({ id: ID, action: "grant", plan: "mgmt_growth", reason: "שותפות" }).success).toBe(true);
    expect(companyGrantSchema.safeParse({ id: ID, action: "end_grant" }).success).toBe(true);   // ending a grant of the old Pro still works
    const card = readFileSync("src/components/ui/CompanyCard.tsx", "utf8");
    expect(card).toContain('MGMT_PLAN_OPTIONS.filter((p) => p.value !== "mgmt_free" && !p.legacy)');
  });
});
