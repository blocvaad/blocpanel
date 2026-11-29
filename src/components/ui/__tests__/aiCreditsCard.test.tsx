// bloc AI-WEEK (265): כרטיס "קרדיטים ל-AI השבוע" בדף הבניין — מרונדר לשרת, כמו שאר כרטיסי הפאנל. השבוע, מה שעבר מהשבוע הקודם
// והכפל לבניין חדש (כשיש), "כלול" על Pro, ושלושה מצבים: הנתונים / לפני SQL / כשל.
import { describe, it, expect, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
import AICreditsCard from "../AICreditsCard";
import { aiCreditsView, type AIQuotaStatus } from "@/lib/aiCredits";

const S: AIQuotaStatus = {
  period: "2026-11-29", pool: 150, pool_used: 60, resident_limit: 135, topup_total: 0, topup_left: 0, topups: [],
  by_feature: { assistant: 60 }, staff_units: 50, resident_units: 10, system_calls: 0, base: 50, rollover: 50, bonus: true, week_units: 60,
};
const html = (p: Partial<Parameters<typeof AICreditsCard>[0]>) =>
  renderToStaticMarkup(createElement(AICreditsCard, { buildingId: "b1", view: aiCreditsView(S), state: "ok", canGrant: false, ...p }));

describe("AICreditsCard", () => {
  it("the week, then what was carried and the new-building bonus on a line of their own", () => {
    const h = html({});
    expect(h).toContain("קרדיטים ל-AI השבוע");
    expect(h).toMatch(/data-ai-credits-week="">60 מתוך 150 קרדיטים \(40%\)</);
    expect(h).toMatch(/data-ai-credits-extra="">פי 2 — בניין חדש · 50 עברו מהשבוע הקודם</);
  });
  it("nothing carried, no bonus — no extra line; Pro reads as included", () => {
    const h = html({ view: aiCreditsView({ ...S, pool: 3000, pool_used: 300, rollover: 0, bonus: false }, { included: true }) });
    expect(h).not.toContain("data-ai-credits-extra");
    expect(h).toContain("כלול במסלול · נוצלו 300 מתוך תקרת שימוש הוגן של 3,000 (10%)");
  });
  it("before the SQL — 'not yet'; a failure — an alert; never zeros instead", () => {
    expect(html({ state: "missing", view: null })).toContain("data-ai-credits-missing");
    const e = html({ state: "error", view: null });
    expect(e).toContain('role="alert"');
    expect(e).not.toContain("data-ai-credits-week");
  });
});
