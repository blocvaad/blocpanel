// src/lib/plans.ts (blocpanel)
//
// מזהי החבילות — מראה של bloc/src/lib/plans.ts (אותם מזהים שנשמרים ב-buildings.plan
// ושה-CHECK ב-DB מאפשר). כל שינוי שם חייב להיעשות בשני המקומות.
// המחירים כאן לתצוגה בלבד; מקור האמת לחיוב הוא bloc. PRICING-2 (bloc, החלטות 792–794, 29/11/2026).

export const PLAN_OPTIONS = [
  { value: "free",     label: "ללא מסלול",        price: 0 },
  { value: "building", label: "Core",             price: 59 },
  { value: "large",    label: "Plus",             price: 129 },
  { value: "tower",    label: "Pro",              price: 249 },
  { value: "company",  label: "Management Team",  price: 849 },
] as const;

export type PlanId = (typeof PLAN_OPTIONS)[number]["value"];

export const PLAN_IDS = PLAN_OPTIONS.map((p) => p.value) as [PlanId, ...PlanId[]];

export function planLabel(id: string | null | undefined): string {
  return PLAN_OPTIONS.find((p) => p.value === id)?.label ?? (id || "—");
}

/** מנויים שמשלמים דרך PayPlus — הפאנל לא משנה להם חבילה ידנית. */
export const PAYING_STATUSES = ["trialing", "active", "past_due", "cancel_pending"] as const;

// ── מסלולי חברות ניהול — מראה של bloc/src/lib/billing/managementPlans.ts ──────
// כל מסלול בתשלום נותן לבנייני החברה Pro (tower). mgmt_free = אין זכאות. PRICING-2: שלושה בקופה — Solo (5), Team (10, המזהה
// mgmt_start), Business (30, mgmt_growth); Pro (75) מסלול קודם שלא נמכר — נשאר תקף למי שעליו.
// PRICING-2b (bloc, החלטה 796): המסלול הקודם כבר לא מוענק — לא בבורר ההענקה ולא בבדיקה (GRANTABLE), ו-bloc מסרב לו גם הוא.
// bloc ENTRY-1 (שלב 11, החלטות 1267–1274; הבעלים 10/12: "מנוי אחד שיכלול את כל הפיצ'רים... מוגבל עד 100 בניינים"): מסלול אחד
// בקופה, mgmt_pro = "bloc ניהול" (כל היכולות, עד 100 בניינים, ₪2,990 לחודש כולל מע״מ), ומעליו Enterprise בהסכם. Solo, Team ו-
// Business יוצאים מהקופה ומההענקה ונשארים תקפים למי שעליהם ("· לא נמכר" לצוות). ההענקה הידנית: bloc ניהול או Enterprise.
export const MGMT_PLAN_OPTIONS = [
  { value: "mgmt_free",       label: "ללא מסלול",          price: 0,    maxBuildings: 1,   legacy: false },
  { value: "mgmt_solo",       label: "Solo · לא נמכר",     price: 449,  maxBuildings: 5,   legacy: true },
  { value: "mgmt_start",      label: "Team · לא נמכר",     price: 849,  maxBuildings: 10,  legacy: true },
  { value: "mgmt_growth",     label: "Business · לא נמכר", price: 2190, maxBuildings: 30,  legacy: true },
  { value: "mgmt_pro",        label: "bloc ניהול · 100",   price: 2990, maxBuildings: 100, legacy: false },
  { value: "mgmt_enterprise", label: "Enterprise",          price: 0,    maxBuildings: Number.POSITIVE_INFINITY, legacy: false },
] as const;

export type MgmtPlanId = (typeof MGMT_PLAN_OPTIONS)[number]["value"];
export const MGMT_PLAN_IDS = MGMT_PLAN_OPTIONS.map((p) => p.value) as [MgmtPlanId, ...MgmtPlanId[]];
/** מסלולים שאפשר להעניק ידנית (פיילוט/שותפות) — לא "ללא מסלול" ולא מסלול קודם שכבר לא נמכר (PRICING-2b). */
export const GRANTABLE_MGMT_PLAN_IDS = MGMT_PLAN_OPTIONS.filter((p) => p.value !== "mgmt_free" && !p.legacy).map((p) => p.value) as [MgmtPlanId, ...MgmtPlanId[]];

/** תווית לכל מזהה מסלול — של בניין או של חברה. */
/** bloc PAY-HYP-2c (1118): Pro לספקים — מסלול של ספק, לא של בניין (bloc: lib/billing/supplierPro, SUPPLIER_PRO_PLAN_ID). */
export const SUPPLIER_PRO_PLAN_ID = "supplier_pro";

export function anyPlanLabel(id: string | null | undefined): string {
  if (id === SUPPLIER_PRO_PLAN_ID) return "Pro לספקים";
  const m = MGMT_PLAN_OPTIONS.find((p) => p.value === id);
  return m ? `ניהול · ${m.label}` : planLabel(id);
}

/** זהה ל-GRACE_DAYS / COMPANY_GRACE_DAYS / COMPANY_EXIT_GRACE_DAYS ב-bloc. */
export const GRACE_DAYS = 7;
export const COMPANY_EXIT_GRACE_DAYS = 14;
