// src/components/charts/AnalyticsCharts.tsx — הגרפים של מסך האנליטיקה.
// panel 66 (הבעלים 12/12: "הגרפים הריבועים עצמם מיושנים"): בלי recharts (ספרייה כבדה שרצה בדפדפן). הגרפים שלנו (./svg), נבנים
// בשרת, ומגיעים לטלפון כ-HTML מוכן: הגבייה כשטח, שיעור הגבייה כקשת, ההתפלגויות כטבעת עם מקרא בשורות, וההשוואות כפסים.
// מקטעים בלי קופסאות, שניים בשורה במחשב. חלק שלא נטען מ-bloc אומר "לא נטען" (אף פעם לא גרף של אפסים).
import { paymentStatusLabel } from "@/lib/paymentStatus";
import { planLabel } from "@/lib/plans";
import { Quiet, Sec, ils } from "@/components/ui/kit";
import { AreaChart, Bars, Donut, Gauge, HBars, type Part } from "./svg";

const URGENCY_HE: Record<string, string> = { high: "גבוה", medium: "בינוני", low: "נמוך", urgent: "דחוף", critical: "קריטי", other: "אחר" };
const STATUS_HE: Record<string, string> = { "פתוח": "פתוח", open: "פתוח", "בטיפול": "בטיפול", in_progress: "בטיפול", "טופל": "טופל", resolved: "טופל", "סגור": "סגור", closed: "סגור" };
const TENANT_HE: Record<string, string> = { approved: "מאושר", pending: "ממתין", blocked: "חסום", rejected: "נדחה" };

/** צבעים לחלקים: מה שטוב בירוק, מה שמחכה בענבר, מה שנעצר באדום, והשאר בגווני סגול ואפור. */
const PAYMENT_COLOR: Record<string, string> = {
  paid: "#16A34A", pending: "#E8A20C", pending_approval: "#7605E9", external_pending: "#A66BF0",
  exempt: "#B9B8C6", cancelled: "#D6D5DF", credited: "#8E8D9E", refunded: "#8E8D9E", provider_refunded: "#6E6E7E",
};
const TENANT_COLOR: Record<string, string> = { approved: "#7605E9", pending: "#E8A20C", blocked: "#DC2626", rejected: "#B9B8C6" };
const URGENCY_ORDER = ["critical", "urgent", "high", "medium", "low", "other"];
const SPARE = ["#7605E9", "#A66BF0", "#D9C2FB", "#8E8D9E", "#B9B8C6", "#D6D5DF"];

interface Props {
  buildingStats: { name: string; tenant_count: number; open_tickets: number; pending_count: number }[];
  paymentCounts: Record<string, number>;
  ticketByUrgency: Record<string, number>;
  ticketByStatus: Record<string, number>;
  growthByMonth: Record<string, number>;
  revenueByMonth: Record<string, number>;
  tenantStatus: Record<string, number>;
  planCounts: Record<string, number>;
  collectionRate: number;
  totalRevenue: number;
  totalDebt: number;
  /** א3-1: החלקים שלא נטענו מ-bloc (payments, revenue, tickets, growth, tenants, buildings, topBuildings) — "לא נטען", לא "אין נתונים". */
  missing?: string[];
}

export const CHART_MISSING_TEXT = "לא נטען מ-bloc";
const Missing = () => <Quiet bad data={{ "data-chart-missing": "" }}>{CHART_MISSING_TEXT}</Quiet>;
const Empty = ({ children }: { children: string }) => <Quiet icon={null}>{children}</Quiet>;

/** אחוז לתצוגה: מעט מאוד (פחות מאחוז) הוא "פחות מ-1%", לא 0%. */
export function pct(v: number, total: number): string {
  if (!(total > 0) || !(v > 0)) return "0%";
  const p = Math.round((v / total) * 100);
  return p === 0 ? "פחות מ-1%" : `${p}%`;
}

/** מקרא בשורות: נקודה, שם, כמה ואחוז. */
function LegendRows({ parts }: { parts: Part[] }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  return (
    <div className="legend-rows">
      {parts.map((p) => (
        <div key={p.label} className="legend-row">
          <i style={{ background: p.color }} aria-hidden />
          <span>{p.label}</span>
          <b>{p.value.toLocaleString("he-IL")}</b>
          <em>{pct(p.value, total)}</em>
        </div>
      ))}
    </div>
  );
}

function PartsChart({ parts, center, sub }: { parts: Part[]; center?: string; sub: string }) {
  return (
    <div className="parts">
      <Donut parts={parts} size={150} thickness={15} center={center} sub={sub} />
      <LegendRows parts={parts} />
    </div>
  );
}

export default function AnalyticsCharts({
  buildingStats, paymentCounts, ticketByUrgency,
  ticketByStatus, growthByMonth, revenueByMonth,
  tenantStatus, planCounts, collectionRate, totalRevenue, totalDebt, missing = [],
}: Props) {
  const gone = (part: string) => missing.includes(part);

  const revenue = Object.entries(revenueByMonth).map(([label, value]) => ({ label, value }));
  const revenueSum = revenue.reduce((s, p) => s + p.value, 0);
  const growth = Object.entries(growthByMonth).map(([label, value]) => ({ label, value }));
  const growthSum = growth.reduce((s, p) => s + p.value, 0);

  const paymentParts: Part[] = Object.entries(paymentCounts).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
    .map(([k, v], i) => ({ label: paymentStatusLabel(k), value: v, color: PAYMENT_COLOR[k] ?? SPARE[i % SPARE.length] }));
  const paymentTotal = paymentParts.reduce((s, p) => s + p.value, 0);

  const tenantParts: Part[] = Object.entries(tenantStatus).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
    .map(([k, v], i) => ({ label: TENANT_HE[k] ?? k, value: v, color: TENANT_COLOR[k] ?? SPARE[i % SPARE.length] }));
  const tenantTotal = tenantParts.reduce((s, p) => s + p.value, 0);

  const rank = (k: string) => { const i = URGENCY_ORDER.indexOf(k); return i < 0 ? URGENCY_ORDER.length : i; };
  const urgency = Object.entries(ticketByUrgency).sort((a, b) => rank(a[0]) - rank(b[0]))
    .map(([k, v]) => ({ label: URGENCY_HE[k] ?? k, value: v }));
  const statusRows = Object.entries(ticketByStatus).map(([k, v]) => ({ label: STATUS_HE[k] ?? k, value: v }));
  const statusRowsShown = statusRows.map((r) => ({ ...r, sub: pct(r.value, statusRows.reduce((s, x) => s + x.value, 0)) }));
  const statusTotal = statusRows.reduce((s, r) => s + r.value, 0);

  const planRows = Object.entries(planCounts).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: planLabel(k), value: v }));
  const planTotal = planRows.reduce((s, r) => s + r.value, 0);

  const top = buildingStats.slice(0, 8);
  const topMax = Math.max(1, ...top.map((b) => b.tenant_count));
  const debtShare = totalRevenue + totalDebt > 0 ? Math.round((totalDebt / (totalRevenue + totalDebt)) * 100) : 0;

  return (
    <div className="stack" data-analytics-charts="">
      <Sec title="גבייה חודשית בבניינים" hint="הכסף של הבניינים לפי חודש, לא הכנסה של bloc.">
        {gone("revenue") ? <Missing /> : revenue.length === 0 ? <Empty>עוד אין גבייה להציג.</Empty> : (
          <>
            <div className="chart-head">
              <div>
                <div className="chart-num">{ils(revenueSum)}</div>
                <div className="chart-cap">ב-{revenue.length} החודשים שבגרף</div>
              </div>
            </div>
            <AreaChart id="an-revenue" points={revenue} height={210}
              format={(n) => (n >= 1000 ? `₪${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, "")}K` : `₪${n}`)}
              valueLabel={(p) => ils(p.value)} />
          </>
        )}
      </Sec>

      <div className="duo">
        <Sec title="שיעור גבייה" hint="שולם, מתוך מה שנדרש ובאחריות bloc. בוטל, פטור, זוכה וחיצוני לא נספרים.">
          {gone("payments") ? <Missing /> : (
            <div style={{ display: "flex", justifyContent: "center", paddingTop: "6px" }}>
              <Gauge value={collectionRate / 100} label={`${collectionRate}%`}
                sub={collectionRate >= 80 ? "גבייה טובה" : collectionRate >= 60 ? "בינונית, שווה לבדוק חובות" : "נמוכה, כדאי לבדוק את החובות"} />
            </div>
          )}
        </Sec>
        <Sec title="מאזן" hint="מה נגבה בבניינים מול החוב הפתוח של הדיירים.">
          {gone("payments") ? <Missing /> : (
            <div data-analytics-balance="">
              <div className="ledger c2">
                <div className="lg"><span className="lg-label">נגבה</span><span className="lg-num">{ils(totalRevenue)}</span></div>
                <div className="lg"><span className="lg-label">חוב פתוח</span><span className={totalDebt > 0 ? "lg-num red" : "lg-num"}>{ils(totalDebt)}</span></div>
              </div>
              <div className="meter" style={{ marginTop: "14px", height: "10px" }} aria-label={`חוב פתוח: ${debtShare}% מהסכום`}>
                <i style={{ width: `${100 - debtShare}%`, background: "#16A34A" }} />
                <i style={{ width: `${debtShare}%`, background: "var(--red)" }} />
              </div>
              <p className="chart-cap" style={{ marginTop: "8px" }}>{debtShare > 0 ? `החוב הוא ${debtShare}% מהסכום הכולל.` : "אין חוב פתוח."}</p>
            </div>
          )}
        </Sec>
      </div>

      <div className="duo">
        <Sec title="התפלגות תשלומים" count={gone("payments") || paymentTotal === 0 ? null : paymentTotal.toLocaleString("he-IL")}>
          {gone("payments") ? <Missing /> : paymentParts.length === 0 ? <Empty>אין תשלומים להציג.</Empty>
            : <PartsChart parts={paymentParts} sub="תשלומים" />}
        </Sec>
        <Sec title="סטטוס דיירים" count={gone("tenants") || tenantTotal === 0 ? null : tenantTotal.toLocaleString("he-IL")}>
          {gone("tenants") ? <Missing /> : tenantParts.length === 0 ? <Empty>אין דיירים להציג.</Empty>
            : <PartsChart parts={tenantParts} sub="דיירים" />}
        </Sec>
      </div>

      <Sec title="השוואת בניינים" hint="הבניינים הגדולים: כמה דיירים בכל אחד, וכמה תקלות פתוחות.">
        {gone("topBuildings") ? <Missing /> : top.length === 0 ? <Empty>אין בניינים להשוות.</Empty> : (
          <HBars max={topMax} rows={top.map((b) => ({
            label: b.name, value: b.tenant_count,
            sub: b.open_tickets === 1 ? "· תקלה פתוחה" : b.open_tickets > 1 ? `· ${b.open_tickets} תקלות פתוחות` : undefined,
          }))} format={(n) => `${n.toLocaleString("he-IL")} דיירים`} />
        )}
      </Sec>

      <div className="duo">
        <Sec title="תקלות לפי דחיפות">
          {gone("tickets") ? <Missing /> : urgency.length === 0 ? <Empty>אין תקלות.</Empty>
            : <Bars points={urgency} height={170} format={(n) => n.toLocaleString("he-IL")} allValues
                strong={(p) => p.label === URGENCY_HE.urgent || p.label === URGENCY_HE.critical} />}
        </Sec>
        <Sec title="סטטוס תקלות" count={gone("tickets") || statusTotal === 0 ? null : statusTotal.toLocaleString("he-IL")}>
          {gone("tickets") ? <Missing /> : statusRows.length === 0 ? <Empty>אין תקלות.</Empty>
            : <HBars rows={statusRowsShown} max={statusTotal} />}
        </Sec>
      </div>

      <div className="duo">
        <Sec title="גידול דיירים" hint="דיירים חדשים בכל חודש.">
          {gone("growth") ? <Missing /> : growth.length === 0 ? <Empty>עוד אין הצטרפויות להציג.</Empty> : (
            <>
              <div className="chart-head">
                <div>
                  <div className="chart-num">{growthSum.toLocaleString("he-IL")}</div>
                  <div className="chart-cap">דיירים חדשים ב-{growth.length} החודשים שבגרף</div>
                </div>
              </div>
              <Bars points={growth} height={170} format={(n) => n.toLocaleString("he-IL")} />
            </>
          )}
        </Sec>
        <Sec title="התפלגות תוכניות" count={gone("buildings") || planTotal === 0 ? null : planTotal.toLocaleString("he-IL")}>
          {gone("buildings") ? <Missing /> : planRows.length === 0 ? <Empty>אין בניינים.</Empty>
            : <HBars rows={planRows.map((r) => ({ ...r, sub: pct(r.value, planTotal) }))} max={planTotal} />}
        </Sec>
      </div>
    </div>
  );
}
