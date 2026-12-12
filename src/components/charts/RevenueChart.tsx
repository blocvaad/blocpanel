// panel 66: הגבייה בבניינים בסקירה: הסכום של חצי השנה גדול למעלה, ומתחתיו עמודות לפי חודש (SVG/HTML שלנו, בלי recharts ובלי
// JavaScript בדפדפן). כסף הבניינים, לא הכנסה של bloc. לא נטען — "—" והמשפט, לא ₪0.
import { Bars } from "./svg";
import { Quiet, Sec, ils } from "@/components/ui/kit";

/** א3-1: הגבייה לא נטענה מ-bloc — לא "₪0" ולא "אין נתוני גבייה". */
export const REVENUE_FAILED_TEXT = "הגבייה לא נטענה מ-bloc";

export default function RevenueChart({ data, failed = false, last30 }: {
  data: { month: string; amount: number }[]; failed?: boolean;
  /** הגבייה ב-30 הימים האחרונים (null — לא נטען). */
  last30?: number | null;
}) {
  const total = data.reduce((s, d) => s + d.amount, 0);
  return (
    <Sec title="גבייה בבניינים" hint="הכסף של הבניינים לפי חודש, לא הכנסה של bloc." data={{ "data-revenue": failed ? "failed" : data.length }}>
      {failed ? (
        <Quiet bad data={{ "data-revenue-failed": "" }}>{REVENUE_FAILED_TEXT}</Quiet>
      ) : (
        <>
          <div className="chart-head">
            <div>
              <div className="chart-num" data-revenue-total="">{ils(total)}</div>
              <div className="chart-cap">ב-6 החודשים האחרונים</div>
            </div>
            {typeof last30 === "number" && (
              <div style={{ textAlign: "left" }}>
                <div style={{ fontSize: "17px", fontWeight: 800 }}>{ils(last30)}</div>
                <div className="chart-cap">ב-30 הימים האחרונים</div>
              </div>
            )}
          </div>
          {data.length === 0
            ? <Quiet icon={null}>אין נתוני גבייה</Quiet>
            : <Bars points={data.map((d) => ({ label: d.month, value: d.amount }))} format={(n) => (n >= 1000 ? `₪${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, "")}K` : `₪${n.toLocaleString("he-IL")}`)} />}
        </>
      )}
    </Sec>
  );
}
