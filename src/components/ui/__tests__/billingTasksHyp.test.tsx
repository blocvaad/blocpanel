// bloc PAY-HYP-2 (החלטות 1101, 1105, 1109): משימות החיוב מהמסוף של bloc ב-Hyp, בצורה ש-GET /api/billing מחזיר — הסיבה במשפט,
// מספר העסקה וההזמנה (ה-Order שמופיע בפורטל של Hyp), סכום מול סכום ההזמנה, וההוראה של Hyp (לא של PayPlus). רשימה לבנה: בלי
// מזהה משתמש ובלי שדה שלא ברשימה. ובבריאות האבטחה — המסוף של bloc והחיבור החי שלו.
import { describe, it, expect, beforeAll, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { makeAdminClient, type TableResult } from "@/lib/__tests__/bill1Mocks";

let tables: Record<string, TableResult | ((q: { ops: string[] }) => TableResult)> = {};
vi.mock("@/lib/guard", () => ({ guard: async () => ({ ok: true, session: { id: "s", email: "a@b.c", role: "superadmin" } }) }));
vi.mock("@/lib/supabase", () => ({ get adminClient() { return makeAdminClient(tables); } }));

import { BillingTasks, type BillingTask } from "../BillingTasks";
import { taskDetail, taskHint, hypReasonText, HYP_TASK_HINT, TASK_KIND_HINT } from "@/lib/billing";
import { HEALTH_CHECKS, healthSummary } from "@/lib/securityHealth";

const S1 = "51111111-1111-4111-8111-111111111111";
const ORDER = "aaaaaaaa-0000-4000-8000-000000000001";
const row = (id: string, kind: string, payload: unknown) => ({ id, kind, status: "open", subscription_id: S1, owner_type: "building", owner_id: "b1", building_id: "b1", created_at: "2027-03-10T10:00:00Z", payload });
let tasks: BillingTask[];
const one = (id: string) => renderToStaticMarkup(createElement(BillingTasks, { tasks: [tasks.find((t) => t.id === id)!] }));

beforeAll(async () => {
  tables = {
    billing_subscriptions: (q) => q.ops.some((o) => o.startsWith("in:"))
      ? { data: [{ id: S1, plan_id: "building_pro", amount_ils: 199, status: "active", provider_recurring_uid: null, provider_cancelled_at: null, current_period_end: "2027-03-11T00:00:00Z" }] } : { data: [] },
    billing_webhook_events: { data: [] },
    buildings: { data: [{ id: "b1", name: "השקד 104" }] }, subscription_payments: { data: [] }, management_companies: { data: [] }, subscription_refunds: { data: [] },
    billing_tasks: { data: [
      row("h-nocard", "renewal_missing", { provider: "hyp", reason: "no_card", period_start: "2027-03-11T00:00:00Z" }),
      row("h-rejected", "renewal_missing", { provider: "hyp", reason: "hyp_rejected_901", period_start: "2027-03-11T00:00:00Z" }),
      row("h-unknown", "charge_not_applied", { provider: "hyp", reason: "unknown_outcome", order: ORDER, amount: 199, period_start: "2027-03-11T00:00:00Z", detail: "soft timeout" }),
      row("h-amount", "charge_not_applied", { provider: "hyp", reason: "amount_mismatch", order: ORDER, product: "subscription", tx: "5550001", paid: 1, expected: 199 }),
      row("h-boost", "charge_not_applied", { provider: "hyp", reason: "boost_invalid", order: ORDER, product: "boost", tx: "5550009", paid: 15, expected: 15, user_id: "u-secret-id" }),
      row("p-old", "charge_not_applied", { tx: "TX-77", amount: 119, status: "stale", recurring_uid: "U" }),
    ] },
  };
  const j = await (await (await import("@/app/api/billing/route")).GET()).json();
  tasks = j.tasks;
});

describe("the whitelist", () => {
  it("Hyp: provider, reason, order, product, amount from paid, expected — never a user id or another field", () => {
    expect(taskDetail("charge_not_applied", { provider: "hyp", reason: "boost_invalid", order: ORDER, product: "boost", tx: "5", paid: 15, expected: 15, user_id: "u-1", token: "4580" }))
      .toEqual({ provider: "hyp", reason: "boost_invalid", order: ORDER, product: "boost", tx: "5", amount: 15, expected: 15 })
    expect(taskDetail("charge_not_applied", { provider: "hyp", order: "not-a-uuid", product: "weird" })).toEqual({ provider: "hyp" })
    // PayPlus as before: no reason, no order
    expect(taskDetail("charge_not_applied", { tx: "TX", amount: 5, reason: "x", order: ORDER })).toEqual({ tx: "TX", amount: 5 })
    const h = tasks.find((t) => t.id === "h-boost")!
    expect(JSON.stringify(h)).not.toContain("u-secret-id")
  })
})

describe("the task card", () => {
  it("no card: the Hyp chip, the reason in a sentence, the Hyp hint (not PayPlus)", () => {
    const h = one("h-nocard")
    expect(h).toContain('data-task-provider="hyp"')
    expect(h).toContain(hypReasonText("no_card"))
    expect(h).toContain(HYP_TASK_HINT.renewal_missing)
    expect(h).not.toContain(TASK_KIND_HINT.renewal_missing)
  })
  it("Hyp refused the request: the code and what to check", () => {
    expect(one("h-rejected")).toContain("Hyp דחה את בקשת החיוב (קוד 901)")
  })
  it("an unknown outcome: maybe charged — the order to look up at Hyp; no automatic retry", () => {
    const h = one("h-unknown")
    expect(h).toContain(hypReasonText("unknown_outcome"))
    expect(h).toMatch(new RegExp(`data-task-order="[^"]*">${ORDER}</bdi>`))
    expect(h).toContain("סכום החיוב (ייתכן שחויב): <b>₪199</b>")
  })
  it("a different amount: paid against the order amount", () => {
    const h = one("h-amount")
    expect(h).toContain("סכום שחויב: <b>₪1</b>")
    expect(h).toContain("סכום ההזמנה: <b>₪199</b>")
    expect(h).toContain("5550001")
  })
  it("a boost the RPC would not take", () => {
    expect(one("h-boost")).toContain("הקפצה ששולמה ולא הופעלה (invalid)")
  })
  it("a PayPlus task stays as it was", () => {
    const h = one("p-old")
    expect(h).not.toContain("data-task-provider")
    expect(h).toContain(TASK_KIND_HINT.charge_not_applied)
    expect(taskHint("charge_not_applied", null)).toBe(TASK_KIND_HINT.charge_not_applied)
    expect(taskHint("brand_new", { provider: "hyp" })).toContain("סוג משימה שהמסך לא מכיר")
  })
})

describe("the security health (bloc /api/internal/health)", () => {
  it("the bloc terminal at Hyp and its live connection have titles; both count as failures when red", () => {
    expect(HEALTH_CHECKS.bloc_hyp_configured.title).toBe("המסוף של bloc ב-Hyp מוגדר (מנויים, קרדיטים, הקפצות)")
    expect(HEALTH_CHECKS.bloc_hyp_configured.fix).toContain("BLOC_HYP_MASOF, BLOC_HYP_KEY, BLOC_HYP_PASSP")
    expect(HEALTH_CHECKS.bloc_hyp_connection.title).toBe("חיבור חי למסוף של bloc ב-Hyp")
    expect(healthSummary([{ check_key: "bloc_hyp_configured", ok: false, detail: null }, { check_key: "bloc_hyp_connection", ok: false, detail: "x" }]))
      .toEqual({ ok: 0, failed: 2, knownOpen: 0 })
    expect(HEALTH_CHECKS.bloc_payplus_configured.title).toContain("גיבוי")
  })
})
