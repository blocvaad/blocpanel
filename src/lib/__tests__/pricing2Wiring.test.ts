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
  // bloc ENTRY-1 (שלב 11, החלטות 1267–1274): מסלול אחד בקופה — bloc ניהול (כל היכולות, עד 100 בניינים, ₪2,990); Solo, Team ו-Business
  // תקפים רק למי שעליהם
  it("management plans: one plan, bloc ניהול 100 / 2,990; Solo, Team and Business kept by name for whoever is on them", () => {
    expect(MGMT_PLAN_OPTIONS.map((p) => [p.value, p.price, p.maxBuildings, p.legacy])).toEqual([
      ["mgmt_free", 0, 1, false], ["mgmt_solo", 449, 5, true], ["mgmt_start", 849, 10, true], ["mgmt_growth", 2190, 30, true], ["mgmt_pro", 2990, 100, false],
      ["mgmt_enterprise", 0, Number.POSITIVE_INFINITY, false],
    ]);
    // the staff names say which is not sold, without "מסלול קודם"
    expect(MGMT_PLAN_OPTIONS.map((p) => p.label)).toEqual(["ללא מסלול", "Solo · לא נמכר", "Team · לא נמכר", "Business · לא נמכר", "bloc ניהול · 100", "Enterprise"]);
  });
});

describe("the building page asks for the week the way bloc does", () => {
  const page = readFileSync("src/app/(panel)/buildings/[id]/page.tsx", "utf8");
  it("p_pool is the plan's week and p_weekly is on only for Core / Plus (265); an included plan reads as fair use", () => {
    expect(page).toContain("p_pool: aiWeeklyFor(aiPlan), p_weekly: aiIsWeekly(aiPlan),");
    expect(page).toContain("aiCreditsView(aiRes.data as AIQuotaStatus, { included: aiIncluded(aiPlan) })");
  });
});

// PRICING-2b (bloc, החלטה 796): מסלול שכבר לא נמכר לא מוענק — הבורר לא מציע אותו, והבדיקה מסרבת לו (וגם bloc).
// bloc ENTRY-1: מוענקים רק bloc ניהול ו-Enterprise; Solo, Team ו-Business כבר לא.
describe("an old plan is not granted again", () => {
  const ID = "11111111-1111-4111-8111-111111111111";
  it("not in the grantable list; the grant check refuses it; the company card's picker filters it out and starts on bloc ניהול", () => {
    expect([...GRANTABLE_MGMT_PLAN_IDS]).toEqual(["mgmt_pro", "mgmt_enterprise"]);
    for (const old of ["mgmt_solo", "mgmt_start", "mgmt_growth"])
      expect(companyGrantSchema.safeParse({ id: ID, action: "grant", plan: old, reason: "שותפות" }).success, old).toBe(false);
    expect(companyGrantSchema.safeParse({ id: ID, action: "grant", plan: "mgmt_pro", reason: "שותפות" }).success).toBe(true);
    expect(companyGrantSchema.safeParse({ id: ID, action: "end_grant" }).success).toBe(true);   // ending a grant of an old plan still works
    const card = readFileSync("src/components/ui/CompanyCard.tsx", "utf8");
    expect(card).toContain('MGMT_PLAN_OPTIONS.filter((p) => p.value !== "mgmt_free" && !p.legacy)');
    // the picker starts on a plan that can be granted (it started on Team, which bloc would now refuse)
    expect(card).toContain("useState<string>(GRANTABLE_MGMT_PLAN_IDS[0])");
    expect(card).not.toContain('useState("mgmt_start")');
  });
});
