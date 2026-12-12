// "שימוש ב-AI" באנליטיקה (bloc AI-WEEK, 265) — הכרטיס, בשלושת המצבים, בצורה המדויקת שמגיעה מ-aiOverviewView.
import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import AIUsageOverview from "../AIUsageOverview";
import { aiOverviewView } from "@/lib/aiOverview";
import { AI_FEATURE_LABEL } from "@/lib/aiCredits";
import { readFileSync } from "node:fs";

const view = aiOverviewView({
  week: "2026-11-29",
  weeks: [{ week: "2026-11-29", credits: 1200, cost_micros: 1_250_000, calls: 520, buildings: 11 }],
  buildings: [{ building_id: "b1", credits: 520, pool_used: 500, pool: 500, cost_micros: 520_000, calls: 200 }],
  features: { assistant: 700 }, models: { "gpt-4.1-mini": 800_000 },
}, { b1: "הגפן 9" }, AI_FEATURE_LABEL);
const html = (state: "ok" | "missing" | "error") => renderToStaticMarkup(createElement(AIUsageOverview, { state, view: state === "ok" ? view : null }));

describe("AIUsageOverview", () => {
  it("ok: the week, the tiers, near the ceiling with a link to the building, features and models; no user anywhere", () => {
    const h = html("ok");
    expect(h).toContain('data-ai-overview="ok"');
    expect(h).toContain("שימוש ב-AI השבוע");   // panel 66: a section title, no long dash
    expect(h).toContain("$1.25 (₪5)");
    expect(h).toContain('data-ai-overview-tier="Plus"');
    expect(h).toContain('href="/buildings/b1"');
    expect(h).toContain("Plus · 500 מתוך 500 (100%)");
    expect(h).toContain("שאלות ובקשות לעוזר");
    expect(h).toContain("gpt-4.1-mini");
    expect(h).not.toMatch(/user_id|full_name|email/);
  });
  it("before SQL 265 — 'not yet' (not zeros); a failure — an alert", () => {
    expect(html("missing")).toContain("צריך להריץ את SQL 265 של bloc");
    expect(html("missing")).not.toContain("data-ai-overview-stat");
    expect(html("error")).toContain('role="alert"');
  });
  it("the names did not load (bloc failed 'names') — said, not shown as if 'בניין' were the name", () => {
    const failedNames = aiOverviewView({
      week: "2026-11-29", weeks: [], buildings: [{ building_id: "b1", credits: 520, pool_used: 500, pool: 500, cost_micros: 0, calls: 1 }], features: {}, models: {},
    }, {}, AI_FEATURE_LABEL, { namesFailed: true });
    const h = renderToStaticMarkup(createElement(AIUsageOverview, { state: "ok", view: failedNames }));
    expect(h).toContain("data-ai-overview-names-failed");
    expect(h).toContain("שמות הבניינים לא נטענו");
    expect(html("ok")).not.toContain("data-ai-overview-names-failed");
  });
  it("nobody near the ceiling — said", () => {
    const quiet = aiOverviewView({ week: "2026-11-29", weeks: [], buildings: [{ building_id: "b2", credits: 5, pool_used: 5, pool: 500, cost_micros: 5000, calls: 2 }], features: {}, models: {} }, {}, AI_FEATURE_LABEL);
    expect(renderToStaticMarkup(createElement(AIUsageOverview, { state: "ok", view: quiet }))).toContain("אף בניין לא קרוב לתקרה השבוע.");
  });
  it("the analytics page reads it through bloc (readBloc 'ai', 8 weeks; א3-1 — never the database) next to the analytics, never instead of it", () => {
    const page = readFileSync("src/app/(panel)/analytics/page.tsx", "utf8");
    expect(page).toContain('readBloc("ai", { weeks: 8 }, actor)');
    expect(page).not.toContain("adminClient");
    expect(page).toContain('Promise.all([readBloc("analytics", {}, actorOf(session)), loadAIOverview(actorOf(session))])');
    expect(page).toContain("<AIUsageOverview state={ai.state} view={ai.view} />");
  });
});
