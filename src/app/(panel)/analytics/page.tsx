import { requirePageSession } from "@/lib/pageAuth";
import AnalyticsCharts from "@/components/charts/AnalyticsCharts";
import AnalyticsExportBtn from "@/components/ui/AnalyticsExportBtn";
import { readBloc } from "@/lib/blocRead";
import { byHeMonth } from "@/lib/months";
import { actorOf } from "@/lib/moneyActions";
import { ANALYTICS_FAILED_TEXT, ANALYTICS_PARTIAL_TEXT, ANALYTICS_MISSING_TEXT, ANALYTICS_EXPORT_OFF_TEXT } from "@/lib/dashboardTexts";
import AIUsageOverview from "@/components/ui/AIUsageOverview";
import { aiOverviewView, type AIOverviewView } from "@/lib/aiOverview";
import { AI_FEATURE_LABEL } from "@/lib/aiCredits";
import type { PanelActor } from "@/lib/blocRead";
import { BarChart3 } from "@/components/icons";
import { Blank, Pulse, Quiet, Ring, Rows, ils } from "@/components/ui/kit";

/**
 * AI-WEEK (bloc 265, החלטה 790): "שימוש ב-AI" — דרך bloc (readBloc "ai", א3-1: האנליטיקה לא נוגעת במסד): הסכומים של
 * ai_usage_overview ושמות הבניינים הקרובים לתקרה. לפני 265 — "עוד לא זמין"; כשל — כשל (לא 0).
 */
async function loadAIOverview(actor: PanelActor): Promise<{ state: "ok" | "missing" | "error"; view: AIOverviewView | null }> {
  const r = await readBloc("ai", { weeks: 8 }, actor);
  if (!r?.ok) return { state: "error", view: null };
  if (r.data.missing || !r.data.overview) return { state: r.data.missing ? "missing" : "error", view: null };
  return { state: "ok", view: aiOverviewView(r.data.overview, r.data.names, AI_FEATURE_LABEL, { namesFailed: r.data.failed.includes("names") }) };
}

// panel 66 (הבעלים 12/12: "מבנה חדש לגמרי"): הדופק אומר כמה נגבה בבניינים ובאיזה שיעור (טבעת), עם הבניינים, הדיירים והחוב;
// הייצוא בדופק. מתחת: הגרפים שלנו (בלי recharts), ואז השימוש ב-AI. הכותרת של המסך בסרגל העליון.
export default async function AnalyticsPage() {
  const session = await requirePageSession("buildings.read");
  // א3-1 (bloc, החלטה 444): הכל מסוכם ב-bloc (lib/blocRead) — לפאנל מגיעים רק המספרים. עד עכשיו הפאנל קרא כאן כל שורה של
  // תשלומים, פרופילים ותקלות (עד 20,000 מכל אחד) כדי לסכם אצלו.
  const [r, ai] = await Promise.all([readBloc("analytics", {}, actorOf(session)), loadAIOverview(actorOf(session))]);
  if (!r.ok) {
    return (
      <div className="stack">
        <div role="alert" data-analytics-failed="">
          <Blank icon={<BarChart3 size={30} />} title={ANALYTICS_FAILED_TEXT}>{`הסיבה: ${r.error}`}</Blank>
        </div>
      </div>
    );
  }
  const d = r.data;
  const gone = new Set(d.failed);
  const dash = (part: string, v: string | number) => (gone.has(part) ? "—" : typeof v === "number" ? v.toLocaleString("he-IL") : v);
  const buildingStats = d.topBuildings.map((b) => ({ ...b, name: b.name ?? "—" }));
  const { active, suspended, archived } = d.buildings;
  const planCounts = d.buildings.byPlan;
  const paymentCounts = d.payments.byStatus;
  const { totalRevenue, totalDebt } = d.payments;
  const ticketByUrgency = d.tickets.byUrgency;
  const ticketByStatus = d.tickets.byStatus;
  const revenueByMonth = byHeMonth(d.revenueByMonth, (m) => m.amount);
  const growthByMonth = byHeMonth(d.growthByMonth, (m) => m.count);
  const tenantStatus = d.tenantsByStatus;

  // Collection rate
  // שיעור גבייה = שולם מתוך מה שנדרש ובאחריות bloc. בוטל/פטור/זוכה/חיצוני לא במכנה.
  const paidCount = paymentCounts["paid"]??0;
  const dueCount = paidCount + (paymentCounts["pending"]??0) + (paymentCounts["pending_approval"]??0);
  const collectionRate = dueCount>0 ? Math.round((paidCount/dueCount)*100) : 0;
  const payGone = gone.has("payments");
  const pendingTenants = tenantStatus["pending"] ?? 0;

  return (
    <div className="stack">
      <Pulse kicker="גבייה בבניינים, הכל מסוכם ב-bloc"
        title={payGone ? "הגבייה לא נטענה מ-bloc" : `נגבו ${ils(totalRevenue)} בבניינים`}
        sub={payGone ? "שאר המספרים נטענו, והם למטה." : dueCount > 0 ? `${collectionRate}% מהתשלומים שנדרשו שולמו (${paidCount.toLocaleString("he-IL")} מתוך ${dueCount.toLocaleString("he-IL")}).` : "עוד לא נדרשו תשלומים."}
        visual={payGone || dueCount === 0 ? undefined : <Ring value={paidCount} total={dueCount}>{collectionRate}%</Ring>}
        facts={[
          { label: !gone.has("buildings") && suspended > 0 ? `בניינים פעילים, ${suspended} מושהים` : "בניינים פעילים", value: dash("buildings", active), href: "/buildings" },
          { label: !gone.has("tenants") && pendingTenants > 0 ? `דיירים פעילים, ${pendingTenants} ממתינים` : "דיירים פעילים", value: dash("tenants", tenantStatus["approved"] ?? 0), href: "/tenants" },
          { label: "חוב פתוח", value: dash("payments", ils(totalDebt)), href: "/debt", tone: !payGone && totalDebt > 0 ? "alert" : undefined },
        ]}
        data={{ "data-analytics-pulse": "" }}
        actions={
          <AnalyticsExportBtn
            totalRevenue={totalRevenue}
            totalDebt={totalDebt}
            collectionRate={collectionRate}
            active={active}
            suspended={suspended}
            archived={archived}
            approvedTenants={tenantStatus["approved"]??0}
            pendingTenants={pendingTenants}
            revenueByMonth={revenueByMonth}
            buildingStats={buildingStats??[]}
            disabledReason={gone.size > 0 ? ANALYTICS_EXPORT_OFF_TEXT : null}
            onBrand
          />
        } />

      {(gone.size > 0 || d.partial) && (
        <Rows>
          {gone.size > 0 && <Quiet bad data={{ "data-analytics-missing": "" }}>{ANALYTICS_MISSING_TEXT}</Quiet>}
          {d.partial && <Quiet icon={null} data={{ "data-analytics-partial": "" }}>{ANALYTICS_PARTIAL_TEXT}</Quiet>}
        </Rows>
      )}

      <AnalyticsCharts
        buildingStats={buildingStats??[]}
        paymentCounts={paymentCounts}
        ticketByUrgency={ticketByUrgency}
        ticketByStatus={ticketByStatus}
        growthByMonth={growthByMonth}
        revenueByMonth={revenueByMonth}
        tenantStatus={tenantStatus}
        planCounts={planCounts}
        collectionRate={collectionRate}
        totalRevenue={totalRevenue}
        totalDebt={totalDebt}
        missing={d.failed}
      />

      <AIUsageOverview state={ai.state} view={ai.view} />
    </div>
  );
}
