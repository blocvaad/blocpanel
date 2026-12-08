// "שימוש ב-AI" באנליטיקה (bloc AI-WEEK, SQL 265: ai_usage_overview; החלטה 790) — המודל של התצוגה. pure.
import { describe, it, expect } from "vitest";
import { aiOverviewView, costText, percentile, tierOf, USD_ILS, type AIOverview } from "../aiOverview";
import { AI_FEATURE_LABEL } from "../aiCredits";

const B = (n: number) => `b0000000-0000-4000-8000-00000000000${n}`;
const o = (over: Partial<AIOverview> = {}): AIOverview => ({
  week: "2026-11-29",
  weeks: [
    { week: "2026-11-22", credits: 900, cost_micros: 900_000, calls: 400, buildings: 9 },
    { week: "2026-11-29", credits: 1200, cost_micros: 1_250_000, calls: 520, buildings: 11 },
    { week: "2026-11-15", credits: 300, cost_micros: 0, calls: 10, buildings: 2 },
  ],
  buildings: [
    { building_id: B(1), credits: 40, pool_used: 40, pool: 50, cost_micros: 40_000, calls: 20 },       // Core 80%
    { building_id: B(2), credits: 10, pool_used: 10, pool: 100, cost_micros: 10_000, calls: 5 },       // Core (rollover)
    { building_id: B(3), credits: 520, pool_used: 500, pool: 500, cost_micros: 520_000, calls: 200 },  // Plus at ceiling, + pack
    { building_id: B(4), credits: 200, pool_used: 200, pool: 1000, cost_micros: 200_000, calls: 80 },  // Plus (bonus)
    { building_id: B(5), credits: 420, pool_used: 420, pool: 3000, cost_micros: 480_000, calls: 215 }, // Pro
    { building_id: B(6), credits: 3, pool_used: 0, pool: 0, cost_micros: 3_000, calls: 1 },            // unknown pool — not in a tier
  ],
  features: { assistant: 700, photo: 400, insight: 0, invoice_read: 60, mystery: 5, copilot: 30, meeting: 300 },
  models: { "gpt-4.1-mini": 800_000, "gpt-4.1": 450_000, "—": 0 },
  ...over,
});

describe("helpers", () => {
  it("cost: dollars from micro-dollars and shekels at the display rate", () => {
    expect(USD_ILS).toBe(3.7);
    expect(costText(1_250_000)).toBe("$1.25 (₪5)");
    expect(costText(12_400_000)).toBe("$12.40 (₪46)");
    expect(costText(-5)).toBe("$0.00 (₪0)");
  });
  it("the tier by the week's pool: Core up to 150, Plus 500–1,500, Pro 3,000; none without a pool", () => {
    expect([50, 150, 500, 1500, 3000, 0].map(tierOf)).toEqual(["Core", "Core", "Plus", "Plus", "Pro", null]);
    // between SQL 265 and the push the old code still sends the monthly pools (200 / 2,000 / 6,000) — the same tiers
    expect([200, 2000, 6000].map(tierOf)).toEqual(["Core", "Plus", "Pro"]);
  });
  it("percentile — nearest rank; empty is 0", () => {
    expect(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 50)).toBe(5);
    expect(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 90)).toBe(9);
    expect(percentile([7], 90)).toBe(7);
    expect(percentile([], 50)).toBe(0);
  });
});

describe("aiOverviewView", () => {
  const v = aiOverviewView(o(), { [B(1)]: "השקד 104", [B(3)]: "הגפן 9" }, AI_FEATURE_LABEL);
  it("this week: credits, cost, calls, buildings", () => {
    expect(v.thisWeek).toEqual({ credits: "1,200", cost: "$1.25 (₪5)", calls: "520", buildings: "11" });
  });
  it("the trend: oldest first, this week marked, the bar by cost (a week with no cost — no bar)", () => {
    expect(v.trend.map((w) => [w.label, w.width, w.current])).toEqual([["15.11", 0, false], ["22.11", 72, false], ["השבוע", 100, true]]);
  });
  it("per tier: buildings, median and 90th percentile of a building's week, how many hit the ceiling", () => {
    expect(v.tiers).toEqual([
      { tier: "Core", buildings: 2, p50: "10", p90: "40", atCeiling: 0 },
      { tier: "Plus", buildings: 2, p50: "200", p90: "520", atCeiling: 1 },
      { tier: "Pro", buildings: 1, p50: "420", p90: "420", atCeiling: 0 },
    ]);
  });
  it("near the ceiling (80%+): red first, with the name and the numbers; an unknown name says 'בניין'", () => {
    expect(v.near).toEqual([
      { id: B(3), name: "הגפן 9", line: "Plus · 500 מתוך 500 (100%)", tone: "red" },
      { id: B(1), name: "השקד 104", line: "Core · 40 מתוך 50 (80%)", tone: "yellow" },
    ]);
    expect(aiOverviewView(o(), {}, AI_FEATURE_LABEL).near[0].name).toBe("בניין");
  });
  it("features and models largest first, Hebrew names (an unknown key as is); zeros dropped", () => {
    // bloc AI-5d (SQL 277): the committee tools and the meeting summary have Hebrew names too
    expect(v.features).toEqual([
      { label: "שאלות ובקשות לעוזר", credits: "700" }, { label: "ניתוח תמונות", credits: "400" }, { label: "סיכום ישיבות", credits: "300" },
      { label: "קריאת חשבוניות מצילום", credits: "60" }, { label: "כלי הוועד: דוח, תרגום, הצעות ותחזית", credits: "30" }, { label: "mystery", credits: "5" },
    ]);
    // bloc AI-6 (SQL 279): the natural read-aloud voice has a Hebrew name, like bloc (lib/ai/quota AI_FEATURE_LABEL)
    expect(aiOverviewView(o({ features: { speech: 26, assistant: 4 } }), {}, AI_FEATURE_LABEL).features).toEqual([{ label: "הקראה בקול", credits: "26" }, { label: "שאלות ובקשות לעוזר", credits: "4" }]);
    // bloc DOCS-1 (SQL 289, decision 1141): reading documents for the archive (and nameplates) has a Hebrew name, like bloc
    expect(AI_FEATURE_LABEL.doc_read).toBe("קריאת מסמכים לארכיון");
    expect(aiOverviewView(o({ features: { doc_read: 15 } }), {}, AI_FEATURE_LABEL).features).toEqual([{ label: "קריאת מסמכים לארכיון", credits: "15" }]);
    // bloc AI-7 (986, SQL 280): a drawing on request
    expect(aiOverviewView(o({ features: { image: 16 } }), {}, AI_FEATURE_LABEL).features).toEqual([{ label: "ציורים ב-bloc AI", credits: "16" }]);
    expect(v.models).toEqual([{ model: "gpt-4.1-mini", cost: "$0.80 (₪3)" }, { model: "gpt-4.1", cost: "$0.45 (₪2)" }]);
  });
  it("near: 79% is not near; over the pool reads 100%; red first even when its name sorts later; at most 20", () => {
    const at = (id: number, used: number, pool: number) => ({ building_id: B(id), credits: used, pool_used: used, pool, cost_micros: 0, calls: 1 });
    const w = aiOverviewView(o({ buildings: [at(1, 395, 500), at(2, 600, 500), at(3, 45, 50)] }), { [B(2)]: "תמר 1", [B(3)]: "אלון 2" }, AI_FEATURE_LABEL);
    expect(w.near.map((x) => [x.name, x.tone, x.line])).toEqual([
      ["תמר 1", "red", "Plus · 600 מתוך 500 (100%)"],   // the pool shrank mid-week (a downgrade) — never "120%"
      ["אלון 2", "yellow", "Core · 45 מתוך 50 (90%)"],
    ]);
    const many = Array.from({ length: 25 }, (_, i) => ({ building_id: `b0000000-0000-4000-8000-0000000001${String(i).padStart(2, "0")}`, credits: 45, pool_used: 45, pool: 50, cost_micros: 0, calls: 1 }));
    expect(aiOverviewView(o({ buildings: many }), {}, AI_FEATURE_LABEL).near).toHaveLength(20);
  });
  it("a quiet week in the middle (no row from bloc) is a zero in the trend, not a missing week", () => {
    const w = aiOverviewView(o({ weeks: [{ week: "2026-11-08", credits: 50, cost_micros: 50_000, calls: 20, buildings: 3 }, { week: "2026-11-29", credits: 1200, cost_micros: 1_250_000, calls: 520, buildings: 11 }] }), {}, AI_FEATURE_LABEL);
    expect(w.trend.map((x) => [x.week, x.credits])).toEqual([["2026-11-08", "50"], ["2026-11-15", "0"], ["2026-11-22", "0"], ["2026-11-29", "1,200"]]);
    expect(w.namesFailed).toBe(false);
  });
  it("a deleted building (no id) is not a building; names that failed are said only when someone is near the ceiling", () => {
    const gone = aiOverviewView(o({ buildings: [{ building_id: null as unknown as string, credits: 50, pool_used: 50, pool: 50, cost_micros: 0, calls: 1 }] }), {}, AI_FEATURE_LABEL, { namesFailed: true });
    expect(gone.near).toEqual([]);
    expect(gone.tiers.every((t) => t.buildings === 0)).toBe(true);
    expect(gone.namesFailed).toBe(false);
    expect(aiOverviewView(o(), {}, AI_FEATURE_LABEL, { namesFailed: true }).namesFailed).toBe(true);
  });
  it("a week that cost a little still has a sliver of a bar (not nothing)", () => {
    const w = aiOverviewView(o({ weeks: [{ week: "2026-11-22", credits: 5, cost_micros: 5_000, calls: 2, buildings: 1 }, { week: "2026-11-29", credits: 1200, cost_micros: 1_250_000, calls: 520, buildings: 11 }] }), {}, AI_FEATURE_LABEL);
    expect(w.trend.map((x) => x.width)).toEqual([3, 100]);
  });
  it("an empty week — zeros said as zeros, empty lists (not an error)", () => {
    const e = aiOverviewView({ week: "2026-11-29", weeks: [], buildings: [], features: {}, models: {} }, {}, AI_FEATURE_LABEL);
    expect(e.thisWeek).toEqual({ credits: "0", cost: "$0.00 (₪0)", calls: "0", buildings: "0" });
    expect(e.near).toEqual([]);
    expect(e.tiers.every((t) => t.buildings === 0)).toBe(true);
  });
});
