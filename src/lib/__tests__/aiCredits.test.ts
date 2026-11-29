// הקרדיטים של ה-AI בדף הבניין (bloc AI-1, SQL 173 + AI-WEEK, SQL 265) — מראה של bloc/lib/ai/quota ותצוגה.
import { describe, it, expect } from "vitest";
import { AI_WEEKLY_CREDITS, AI_INCLUDED_PLANS, aiWeeklyFor, aiIsWeekly, aiIncluded, aiCreditsView, type AIQuotaStatus } from "../aiCredits";
import { aiGrantSchema } from "../validation";
import { AUDIT_LABELS } from "../auditLabels";

const status = (over: Partial<AIQuotaStatus> = {}): AIQuotaStatus => ({
  period: "2026-10", pool: 2000, pool_used: 500, resident_limit: 1800, topup_total: 0, topup_left: 0, topups: [],
  by_feature: {}, staff_units: 300, resident_units: 200, system_calls: 0, ...over,
});

describe("aiWeeklyFor — the same credits as bloc (lib/ai/quota, AI-WEEK)", () => {
  it("per plan, legacy ids included, unknown = 0", () => {
    expect(AI_WEEKLY_CREDITS).toEqual({ free: 0, building: 50, large: 500, tower: 3000, company: 3000 });
    expect([...AI_INCLUDED_PLANS].sort()).toEqual(["company", "tower"]);
    expect(aiWeeklyFor("building")).toBe(50);
    expect(aiWeeklyFor("large")).toBe(500);
    expect(aiWeeklyFor("tower")).toBe(3000);
    expect(aiWeeklyFor("pro")).toBe(3000);
    expect(aiWeeklyFor("business")).toBe(3000);
    expect(aiWeeklyFor("free")).toBe(0);
    expect(aiWeeklyFor(null)).toBe(0);
    expect(aiWeeklyFor("nonsense")).toBe(0);
  });
  it("weekly (rollover, × 2 new) only on Core / Plus; Pro and a company (and the legacy ids) — included", () => {
    expect(["building", "large", "tower", "company", "pro", "free"].map(aiIsWeekly)).toEqual([true, true, false, false, false, false]);
    expect(["tower", "company", "pro", "business", "large"].map(aiIncluded)).toEqual([true, true, true, true, false]);
  });
});

describe("aiCreditsView", () => {
  it("the week in words and percent; the tone at 80 and 100", () => {
    const v = aiCreditsView(status());
    expect(v.week).toBe("500 מתוך 2,000 קרדיטים (25%)");
    expect(v.extra).toBeNull();
    expect(v.pct).toBe(25);
    expect(v.tone).toBe("green");
    expect(aiCreditsView(status({ pool_used: 1600 })).tone).toBe("yellow");
    // הצבע לפי האחוז שמוצג (מעוגל): 79.45% → 79 → ירוק; 79.95% → 80 → צהוב
    expect(aiCreditsView(status({ pool_used: 1589 })).tone).toBe("green");
    expect(aiCreditsView(status({ pool_used: 1599 })).tone).toBe("yellow");
    expect(aiCreditsView(status({ pool_used: 2000 })).tone).toBe("red");
    // מעבר למכסה (ההפרש של קריאה אחרונה) — עד 100%
    expect(aiCreditsView(status({ pool_used: 2012 })).pct).toBe(100);
  });

  it("carried from last week and the new-building bonus are said; an included plan reads as fair use", () => {
    expect(aiCreditsView(status({ rollover: 250, bonus: true })).extra).toBe("פי 2 — בניין חדש · 250 עברו מהשבוע הקודם");
    expect(aiCreditsView(status({ pool: 3000, pool_used: 420 }), { included: true }).week).toBe("כלול במסלול · נוצלו 420 מתוך תקרת שימוש הוגן של 3,000 (14%)");
  });

  it("no credits in the plan is said, not 0 of 0", () => {
    expect(aiCreditsView(status({ pool: 0, pool_used: 0 })).week).toBe("אין קרדיטים במסלול");
    expect(aiCreditsView(status({ pool: 0, pool_used: 12 })).pct).toBe(100);
  });

  it("features largest first with Hebrew names; packs with what is left and until when; insights counted apart", () => {
    const v = aiCreditsView(status({
      by_feature: { rewrite: 3, assistant: 40, photo: 25, insight: 0 },
      topup_total: 1050, topup_left: 900,
      topups: [
        { id: "t1", source: "purchase", units: 1000, units_used: 100, paid_at: "2026-10-01T10:00:00Z", expires_at: "2027-10-01T10:00:00Z" },
        { id: "t2", source: "grant", units: 50, units_used: 50, paid_at: "2026-10-02T10:00:00Z", expires_at: null },
      ],
      system_calls: 31,
    }));
    expect(v.features.map((f) => f.label)).toEqual(["שאלות ובקשות לעוזר", "ניתוח תמונות", "ניסוח הודעות"]);
    expect(v.features[0].credits).toBe("40");
    expect(v.topups).toBe("900 מתוך 1,050");
    expect(v.packs[0].line).toBe("1,000 קרדיטים ברכישה, נשארו 900, עד 1.10.2027");
    expect(v.packs[1].line).toBe("50 קרדיטים במתנה, נשארו 0");
    expect(v.who).toBe("ועד וחברת הניהול 300, דיירים 200");
    expect(v.systemCalls).toBe("31 תובנות יומיות השבוע (לא נספרות)");
    expect(aiCreditsView(status()).systemCalls).toBeNull();
    expect(aiCreditsView(status()).topups).toBe("אין");
  });
});

describe("aiGrantSchema", () => {
  it("units 1..100,000 whole; months 1..24 (12 by default); a reason of 3+ chars; nothing else", () => {
    expect(aiGrantSchema.safeParse({ units: 1000, note: "פיילוט" }).success).toBe(true);
    expect(aiGrantSchema.parse({ units: "500", note: "פיצוי על תקלה" })).toEqual({ units: 500, months: 12, note: "פיצוי על תקלה" });
    expect(aiGrantSchema.safeParse({ units: 0, note: "פיילוט" }).success).toBe(false);
    expect(aiGrantSchema.safeParse({ units: 100001, note: "פיילוט" }).success).toBe(false);
    expect(aiGrantSchema.safeParse({ units: 10.5, note: "פיילוט" }).success).toBe(false);
    expect(aiGrantSchema.safeParse({ units: 10, months: 25, note: "פיילוט" }).success).toBe(false);
    expect(aiGrantSchema.safeParse({ units: 10, months: 0, note: "פיילוט" }).success).toBe(false);
    expect(aiGrantSchema.safeParse({ units: 10, note: "  א " }).success).toBe(false);
    expect(aiGrantSchema.safeParse({ units: 10 }).success).toBe(false);
    expect(aiGrantSchema.safeParse({ units: 10, note: "פיילוט", building_id: "x" }).success).toBe(false);
  });

  it("the grant has a name in the audit log", () => {
    expect(AUDIT_LABELS.AI_CREDITS_GRANT?.label).toBe("קרדיטים ל-AI במתנה");
  });
});
