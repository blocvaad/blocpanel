// src/components/ui/AIUsageOverview.tsx (blocpanel) — "שימוש ב-AI" באנליטיקה (bloc AI-WEEK, 265; החלטה 790).
// מה עולה לנו ה-AI השבוע, המגמה, החציון והאחוזון ה-90 לבניין בכל מסלול (לכוון את המכסות לפי שימוש אמיתי), בניינים קרובים
// לתקרה, לאן הולכים הקרדיטים, ועלות לפי מודל. שלושה מצבים: הנתונים / לפני SQL 265 / כשל — אף פעם לא "0" במקום כשל.
// panel 66: מקטע בלי קופסה: ספר מספרים, השבועות כפסים, המסלולים והקרובים לתקרה כשורות על קווים.
import type { AIOverviewView } from "@/lib/aiOverview";
import { Quiet, Row, Rows, Sec, St } from "./kit";

export default function AIUsageOverview({ state, view }: { state: "ok" | "missing" | "error"; view: AIOverviewView | null }) {
  return (
    <Sec title="שימוש ב-AI השבוע" hint={state === "ok" ? "העלות לפי מחירון OpenAI לטוקנים שחזרו, בשקלים בהערכה של ₪3.7 לדולר. בלי משתמשים ובלי תוכן, רק סכומים." : undefined}
      data={{ "data-ai-overview": state }}>
      {state === "missing" && (
        <Rows><Quiet icon={null} data={{ "data-ai-overview-missing": "" }}>עוד לא זמין: צריך להריץ את SQL 265 של bloc.</Quiet></Rows>
      )}
      {state === "error" && (
        <Rows><Quiet bad data={{ "data-ai-overview-error": "" }}>לא הצלחנו לטעון את השימוש ב-AI. רעננו את הדף.</Quiet></Rows>
      )}

      {state === "ok" && view && (
        <div className="stack" style={{ gap: "26px" }}>
          <div className="ledger">
            {[
              { k: "credits", label: "קרדיטים", value: view.thisWeek.credits },
              { k: "cost", label: "עלות ב-OpenAI", value: view.thisWeek.cost },
              { k: "calls", label: "קריאות", value: view.thisWeek.calls },
              { k: "buildings", label: "בניינים שהשתמשו", value: view.thisWeek.buildings },
            ].map((s) => (
              <div key={s.k} className="lg" data-ai-overview-stat={s.k}>
                <span className="lg-label">{s.label}</span>
                <span className="lg-num" dir="ltr" style={{ textAlign: "right", fontSize: s.k === "cost" ? "20px" : undefined }}>{s.value}</span>
              </div>
            ))}
          </div>

          {view.trend.length > 0 && (
            <div>
              <div className="sub-title">השבועות האחרונים, עלות</div>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {view.trend.map((w) => (
                  <div key={w.week} style={{ display: "flex", alignItems: "center", gap: "12px", fontSize: "13.5px" }} data-ai-overview-week={w.current ? "current" : w.week}>
                    <span style={{ width: "54px", flexShrink: 0, color: w.current ? "var(--text)" : "var(--text-3)", fontWeight: w.current ? 700 : 500 }}>{w.label}</span>
                    <span className="meter" style={{ flex: 1 }} aria-hidden>
                      <i style={{ width: `${w.width}%`, background: w.current ? "var(--brand)" : "#D9C2FB" }} />
                    </span>
                    <span style={{ flexShrink: 0, fontWeight: w.current ? 800 : 600, minWidth: "96px", textAlign: "left" }} dir="ltr">{w.cost}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="sub-title">לבניין, השבוע, לפי מסלול (מבין הבניינים שהשתמשו)</div>
            <Rows data={{ "data-ai-overview-tiers": "" }}>
              {view.tiers.map((t) => (
                <Row key={t.tier} title={<span dir="ltr">{t.tier}</span>} meta={t.buildings > 0 ? `חציון ${t.p50} · אחוזון 90 ${t.p90}` : "אף בניין במסלול הזה לא השתמש השבוע"}
                  tags={t.atCeiling > 0 ? <St tone="danger">{t.atCeiling === 1 ? "בניין אחד הגיע לתקרה" : `${t.atCeiling} הגיעו לתקרה`}</St> : undefined}
                  value={t.buildings === 1 ? "בניין אחד" : `${t.buildings} בניינים`} valueTone={t.buildings === 0 ? "muted" : undefined}
                  data={{ "data-ai-overview-tier": t.tier }} />
              ))}
            </Rows>
          </div>

          <div>
            <div className="sub-title">קרובים לתקרה (80% ומעלה)</div>
            {view.namesFailed && (
              <Rows><Quiet bad data={{ "data-ai-overview-names-failed": "" }}>שמות הבניינים לא נטענו. הקישור מוביל לכל בניין.</Quiet></Rows>
            )}
            {view.near.length === 0
              ? <Rows><Quiet data={{ "data-ai-overview-near-none": "" }}>אף בניין לא קרוב לתקרה השבוע.</Quiet></Rows>
              : (
                <Rows>
                  {view.near.map((b) => (
                    <Row key={b.id} href={`/buildings/${b.id}`} title={b.name} meta={b.line}
                      tags={b.tone === "red" ? <St tone="danger">בתקרה</St> : <St tone="wait">קרוב</St>} data={{ "data-ai-overview-near": b.tone }} />
                  ))}
                </Rows>
              )}
          </div>

          {(view.features.length > 0 || view.models.length > 0) && (
            <div className="duo">
              {view.features.length > 0 && (
                <div data-ai-overview-features="">
                  <div className="sub-title">לאן הולכים הקרדיטים</div>
                  <Rows>
                    {view.features.map((f) => <Row key={f.label} title={f.label} value={f.credits} style={{ minHeight: "52px" }} />)}
                  </Rows>
                </div>
              )}
              {view.models.length > 0 && (
                <div data-ai-overview-models="">
                  <div className="sub-title">עלות לפי מודל</div>
                  <Rows>
                    {view.models.map((m) => <Row key={m.model} title={<span dir="ltr">{m.model}</span>} value={<span dir="ltr">{m.cost}</span>} style={{ minHeight: "52px" }} />)}
                  </Rows>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </Sec>
  );
}
