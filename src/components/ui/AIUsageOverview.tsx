// src/components/ui/AIUsageOverview.tsx (blocpanel) — "שימוש ב-AI" באנליטיקה (bloc AI-WEEK, 265; החלטה 790).
// מה עולה לנו ה-AI השבוע, המגמה, החציון והאחוזון ה-90 לבניין בכל מסלול (לכוון את המכסות לפי שימוש אמיתי), בניינים קרובים
// לתקרה, לאן הולכים הקרדיטים, ועלות לפי מודל. שלושה מצבים: הנתונים / לפני SQL 265 / כשל — אף פעם לא "0" במקום כשל.
import { Sparkles } from "@/components/icons";
import type { AIOverviewView } from "@/lib/aiOverview";

const TONE: Record<"yellow" | "red", string> = { yellow: "var(--yellow)", red: "var(--red)" };

export default function AIUsageOverview({ state, view }: { state: "ok" | "missing" | "error"; view: AIOverviewView | null }) {
  return (
    <section className="card" style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "14px" }} data-ai-overview={state}>
      <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "15px", fontWeight: 700 }}>
        <Sparkles size={16} />
        שימוש ב-AI — השבוע
      </div>

      {state === "missing" && (
        <p style={{ fontSize: "14px", color: "var(--text-2)" }} data-ai-overview-missing="">עוד לא זמין: צריך להריץ את SQL 265 של bloc.</p>
      )}
      {state === "error" && (
        <p role="alert" style={{ fontSize: "14px", color: "var(--red)" }} data-ai-overview-error="">לא הצלחנו לטעון את השימוש ב-AI. רעננו את הדף.</p>
      )}

      {state === "ok" && view && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))", gap: "10px" }}>
            {[
              { k: "credits", label: "קרדיטים", value: view.thisWeek.credits },
              { k: "cost", label: "עלות ב-OpenAI", value: view.thisWeek.cost },
              { k: "calls", label: "קריאות", value: view.thisWeek.calls },
              { k: "buildings", label: "בניינים שהשתמשו", value: view.thisWeek.buildings },
            ].map((s) => (
              <div key={s.k} data-ai-overview-stat={s.k}>
                <div style={{ fontSize: "11px", color: "var(--text-3)", letterSpacing: ".04em" }}>{s.label}</div>
                <div style={{ fontSize: "18px", fontWeight: 700, color: "var(--text)", fontFamily: "var(--mono)" }} dir="ltr">{s.value}</div>
              </div>
            ))}
          </div>

          {view.trend.length > 0 && (
            <div>
              <div style={{ fontSize: "13px", fontWeight: 700, marginBottom: "6px" }}>השבועות האחרונים — עלות</div>
              <ul style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                {view.trend.map((w) => (
                  <li key={w.week} style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "13px" }} data-ai-overview-week={w.current ? "current" : w.week}>
                    <span style={{ width: "52px", flexShrink: 0, color: w.current ? "var(--text)" : "var(--text-3)", fontWeight: w.current ? 700 : 400 }}>{w.label}</span>
                    <span style={{ flex: 1, height: "6px", borderRadius: "999px", background: "var(--surface)", overflow: "hidden" }} aria-hidden>
                      <span style={{ display: "block", width: `${w.width}%`, height: "100%", background: w.current ? "var(--blue)" : "var(--text-3)" }} />
                    </span>
                    <span style={{ flexShrink: 0, fontFamily: "var(--mono)" }} dir="ltr">{w.cost}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <div style={{ fontSize: "13px", fontWeight: 700, marginBottom: "6px" }}>לבניין, השבוע — לפי מסלול (מבין הבניינים שהשתמשו)</div>
            <table style={{ width: "100%", fontSize: "13px", borderCollapse: "collapse" }} data-ai-overview-tiers="">
              <thead>
                <tr style={{ color: "var(--text-3)", textAlign: "right" }}>
                  <th style={{ fontWeight: 400, padding: "4px 0" }}>מסלול</th><th style={{ fontWeight: 400 }}>בניינים</th>
                  <th style={{ fontWeight: 400 }}>חציון</th><th style={{ fontWeight: 400 }}>אחוזון 90</th><th style={{ fontWeight: 400 }}>הגיעו לתקרה</th>
                </tr>
              </thead>
              <tbody>
                {view.tiers.map((t) => (
                  <tr key={t.tier} data-ai-overview-tier={t.tier} style={{ borderTop: "1px solid var(--border)" }}>
                    <td style={{ padding: "6px 0", fontWeight: 700 }} dir="ltr">{t.tier}</td>
                    <td style={{ fontFamily: "var(--mono)" }}>{t.buildings}</td>
                    <td style={{ fontFamily: "var(--mono)" }}>{t.p50}</td>
                    <td style={{ fontFamily: "var(--mono)" }}>{t.p90}</td>
                    <td style={{ fontFamily: "var(--mono)", color: t.atCeiling ? "var(--red)" : "var(--text)" }}>{t.atCeiling}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div>
            <div style={{ fontSize: "13px", fontWeight: 700, marginBottom: "6px" }}>קרובים לתקרה (80% ומעלה)</div>
            {view.namesFailed && (
              <p role="alert" style={{ fontSize: "13px", color: "var(--red)", marginBottom: "4px" }} data-ai-overview-names-failed="">שמות הבניינים לא נטענו. הקישור מוביל לכל בניין.</p>
            )}
            {view.near.length === 0
              ? <p style={{ fontSize: "13px", color: "var(--text-3)" }} data-ai-overview-near-none="">אף בניין לא קרוב לתקרה השבוע.</p>
              : (
                <ul style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "13px" }}>
                  {view.near.map((b) => (
                    <li key={b.id} style={{ display: "flex", justifyContent: "space-between", gap: "10px" }} data-ai-overview-near={b.tone}>
                      <a href={`/buildings/${b.id}`} style={{ color: "var(--text)" }}>{b.name}</a>
                      <span style={{ color: TONE[b.tone] }}>{b.line}</span>
                    </li>
                  ))}
                </ul>
              )}
          </div>

          {(view.features.length > 0 || view.models.length > 0) && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: "12px" }}>
              {view.features.length > 0 && (
                <ul style={{ display: "flex", flexDirection: "column", gap: "3px", fontSize: "13px" }} data-ai-overview-features="">
                  <li style={{ fontWeight: 700 }}>לאן הולכים הקרדיטים</li>
                  {view.features.map((f) => (
                    <li key={f.label} style={{ display: "flex", justifyContent: "space-between", gap: "10px" }}>
                      <span style={{ color: "var(--text-2)" }}>{f.label}</span><span style={{ fontFamily: "var(--mono)" }}>{f.credits}</span>
                    </li>
                  ))}
                </ul>
              )}
              {view.models.length > 0 && (
                <ul style={{ display: "flex", flexDirection: "column", gap: "3px", fontSize: "13px" }} data-ai-overview-models="">
                  <li style={{ fontWeight: 700 }}>עלות לפי מודל</li>
                  {view.models.map((m) => (
                    <li key={m.model} style={{ display: "flex", justifyContent: "space-between", gap: "10px" }}>
                      <span style={{ color: "var(--text-2)" }} dir="ltr">{m.model}</span><span style={{ fontFamily: "var(--mono)" }} dir="ltr">{m.cost}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <p style={{ fontSize: "12px", color: "var(--text-3)" }}>העלות לפי מחירון OpenAI לטוקנים שחזרו. השקלים בהערכה של ₪3.7 לדולר. בלי משתמשים ובלי תוכן — רק סכומים.</p>
        </>
      )}
    </section>
  );
}
