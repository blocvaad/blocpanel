"use client";
// לוח "בניינים חדשים" — bloc LAUNCH-2 (שלב 11, החלטות 774, 776). אין פיילוט סגור: כל בניין שנפתח ב-30 הימים האחרונים מופיע כאן
// לבד, עם מה שהוועד כבר עשה בחודש הראשון (הצעדים והצעד הבא — מה שהוועד רואה בבית), דיירים מול דירות, הפעילות האחרונה, המסלול
// והמשוב. "שקט" (7 ימים בלי פעילות) — למעלה, כי שם צריך להתקשר. מתחת — ניסיון שנגמר בתוך 14 יום (MG-S1337).
// חלק שלא נטען — "לא נטען", אף פעם 0 או "אין"; רענון שנכשל כשיש לוח על המסך — אומרים שהוא לא רוענן (review #15).
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Building2, Clock, RefreshCw, Sparkles, Star, Users } from "@/components/icons";
import { agoLabel } from "@/lib/ops";
import {
  activityLine, checkoutLabel, dayLabel, FAILED_LABEL, progressMissingLabel, progressPct, SKIPPED_LABEL, STATE_BADGE, STATE_FILTERS,
  STATE_LABEL, TONE_BADGE, trialLabel,
  type CardState, type NewBuildingCard, type NewBuildingsResponse,
} from "@/lib/newBuildings";

export type BoardFilter = "all" | CardState;

/** canExtend — bloc PANEL-OPS-1 (החלטה 919): מי שרשאי להאריך ניסיון (trial.extend) מקבל קישור "הארכת ניסיון" לכרטיס בדף הבניין. */
export default function NewBuildingsBoard({ canExtend = false }: { canExtend?: boolean } = {}) {
  const [data, setData] = useState<NewBuildingsResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<BoardFilter>("all");
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch("/api/new-buildings", { credentials: "include", cache: "no-store" });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j) setLoadError((j && j.error) || "הלוח לא נטען");
      else { setData(j as NewBuildingsResponse); setLoadError(null); }
    } catch { setLoadError("שגיאת רשת — הלוח לא נטען"); }
    setLoading(false);
    setNow(Date.now());
  }, []);
  useEffect(() => { load(); }, [load]);

  return <NewBuildingsBoardView data={data} loadError={loadError} loading={loading} now={now} filter={filter} onFilter={setFilter} onRefresh={load} canExtend={canExtend} />;
}

export type NewBuildingsBoardViewProps = {
  data: NewBuildingsResponse | null; loadError: string | null; loading: boolean; now: number;
  filter: BoardFilter; onFilter: (f: BoardFilter) => void; onRefresh: () => void;
};

function Stat({ label, value, tone }: { label: string; value: number | null; tone?: string }) {
  return (
    <div className="card-sm" style={{ padding: "10px 14px", minWidth: 120, flex: "1 1 120px" }} data-nb-stat={label}>
      <div style={{ fontSize: 22, fontWeight: 700, color: tone ?? "var(--text)" }}>{value === null ? "—" : value}</div>
      <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 2 }}>{label}</div>
    </div>
  );
}

/** "משוב אחד · דירוג 2" / "3 משובים · ממוצע 4.5" / "עוד אין משוב" / "משוב: לא נטען" */
export function feedbackLine(f: NewBuildingCard["feedback"]): string {
  if (f === null) return "משוב: לא נטען";
  if (f.count === 0) return "עוד אין משוב";
  if (f.count === 1) return `משוב אחד${f.avg !== null ? ` · דירוג ${f.avg}` : ""}`;
  return `${f.count} משובים${f.avg !== null ? ` · ממוצע ${f.avg}` : ""}`;
}

function Card({ b, now }: { b: NewBuildingCard; now: number }) {
  const pct = progressPct(b.progress);
  return (
    <li className="card" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10, background: b.state === "quiet" ? "var(--yellow-soft)" : undefined, borderColor: b.state === "quiet" ? "var(--yellow-line)" : undefined }} data-nb-card={b.id} data-nb-state={b.state}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}>
        <div style={{ minWidth: 0 }}>
          <Link href={`/buildings/${encodeURIComponent(b.id)}`} style={{ fontSize: 16, fontWeight: 700, color: "var(--text)", textDecoration: "none" }} data-nb-name="">{b.name}</Link>
          <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 2 }}>{[b.city, dayLabel(b.day)].filter(Boolean).join(" · ")}</div>
        </div>
        <span className={`badge ${STATE_BADGE[b.state]}`} data-nb-state-badge="">{b.progressSkipped ? SKIPPED_LABEL : STATE_LABEL[b.state]}</span>
      </div>

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        <span className={`badge ${TONE_BADGE[b.plan.tone]}`} data-nb-plan={b.plan.tone}>{b.plan.label}</span>
      </div>

      {b.progress ? (
        <div data-nb-progress="">
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 6 }}>
            <span style={{ fontWeight: 600 }}>{`${b.progress.done} מתוך ${b.progress.total} צעדים`}</span>
            <span style={{ color: "var(--text-3)" }}>{pct !== null ? `${pct}%` : ""}</span>
          </div>
          <div style={{ height: 6, borderRadius: 99, background: "var(--border)", overflow: "hidden" }} aria-hidden>
            <div style={{ width: `${pct ?? 0}%`, height: "100%", background: b.state === "done" ? "var(--green)" : "var(--blue)" }} />
          </div>
          <div style={{ fontSize: 13, color: "var(--text-2)", marginTop: 6 }} data-nb-next="">
            {b.progress.next ? `הצעד הבא: ${b.progress.next}` : "כל הצעדים הושלמו"}
          </div>
        </div>
      ) : (
        <div style={{ fontSize: 13, color: "var(--text-3)" }} data-nb-progress-missing={b.progressSkipped ? "skipped" : "failed"}>
          {progressMissingLabel(b.progressSkipped)}
        </div>
      )}

      <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: 4, fontSize: 13, color: "var(--text-2)" }}>
        <li style={{ display: "flex", alignItems: "center", gap: 6 }} data-nb-people="">
          <Users size={13} />{b.progress ? `${b.progress.residents} דיירים · ${b.progress.units} דירות ברשימה` : b.progressSkipped ? "דיירים: לא נבדק" : "דיירים: לא נטען"}
        </li>
        <li style={{ display: "flex", alignItems: "center", gap: 6 }} data-nb-activity="">
          <Clock size={13} />{activityLine(b, now)}
        </li>
        <li style={{ display: "flex", alignItems: "center", gap: 6 }} data-nb-feedback="">
          <Star size={13} />{feedbackLine(b.feedback)}
        </li>
        {b.company && <li style={{ display: "flex", alignItems: "center", gap: 6 }}><Building2 size={13} />{`חברת ניהול: ${b.company}`}</li>}
      </ul>
    </li>
  );
}

/** המסך עצמו — pure (הבדיקות מציירות אותו בשרת עם הצורה ש-/api/new-buildings מחזיר). */
export function NewBuildingsBoardView({ data, loadError, loading, now, filter, onFilter, onRefresh, canExtend = false }: NewBuildingsBoardViewProps & { canExtend?: boolean }) {
  const snap = data?.snapshot ?? null;
  const list = snap?.buildings ?? null;
  const shown = list ? (filter === "all" ? list : list.filter((b) => b.state === filter)) : null;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }} data-nb-board="">
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, letterSpacing: "-.03em", display: "flex", alignItems: "center", gap: 8 }}><Sparkles size={20} />בניינים חדשים</h1>
          <p style={{ fontSize: 13, color: "var(--text-3)", marginTop: 4 }}>
            כל בניין שנפתח ב-30 הימים האחרונים, אוטומטית, בלי רשימה ידנית. מה הוועד כבר עשה, מי שקט, ומה המשוב.
          </p>
        </div>
        <button type="button" className="btn btn-ghost" onClick={onRefresh} disabled={loading} data-nb-refresh="">
          <RefreshCw size={14} />{loading ? "טוען…" : "רענון"}
        </button>
      </div>

      {loadError && !data && <div role="alert" className="card" style={{ padding: "12px 16px", color: "var(--red)", borderColor: "var(--red-line)" }} data-nb-load-error="">{loadError}</div>}
      {loadError && data && (
        <div role="status" className="card-sm" style={{ padding: "8px 12px", fontSize: 13, color: "var(--yellow)", display: "flex", gap: 6, alignItems: "center" }} data-nb-stale="">
          <AlertTriangle size={14} />{`הלוח לא רוענן (${loadError}). מה שמוצג — מהטעינה הקודמת${snap ? `, ${agoLabel(snap.generatedAt, now)}` : ""}.`}
        </div>
      )}
      {data && !snap && <div role="alert" className="card" style={{ padding: "12px 16px", color: "var(--red)" }} data-nb-snapshot-error="">{`הלוח לא נטען מ-bloc${data.snapshotError ? ` — ${data.snapshotError}` : ""}`}</div>}

      {snap && (
        <>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }} data-nb-summary="">
            <Stat label="נפתחו ב-30 יום" value={snap.summary ? snap.summary.total : null} />
            <Stat label="שקטים (7 ימים)" value={snap.summary ? snap.summary.quiet : null} tone={snap.summary?.quiet ? "var(--yellow)" : undefined} />
            <Stat label="חדשים לגמרי" value={snap.summary ? snap.summary.fresh : null} />
            <Stat label="מתקדמים" value={snap.summary ? snap.summary.moving : null} />
            <Stat label="השלימו את הצעדים" value={snap.summary ? snap.summary.done : null} tone={snap.summary?.done ? "var(--green)" : undefined} />
          </div>

          {snap.failed.length > 0 && (
            <div className="card-sm" style={{ padding: "8px 12px", fontSize: 13, color: "var(--yellow)", display: "flex", gap: 6, alignItems: "center" }} data-nb-failed="">
              <AlertTriangle size={14} />{`לא נטען: ${snap.failed.map((f) => FAILED_LABEL[f] ?? f).join(", ")}`}
            </div>
          )}

          <div role="group" aria-label="סינון" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {STATE_FILTERS.map((f) => {
              const n = f.key === "all" ? snap.summary?.total : snap.summary?.[f.key];
              return (
                <button key={f.key} type="button" onClick={() => onFilter(f.key)} aria-pressed={filter === f.key} data-nb-filter={f.key}
                  className={`btn ${filter === f.key ? "btn-primary" : "btn-ghost"}`} style={{ padding: "5px 12px" }}>
                  {`${f.label}${typeof n === "number" ? ` (${n})` : ""}`}
                </button>
              );
            })}
          </div>

          {shown === null ? (
            <p style={{ color: "var(--text-3)", fontSize: 13 }} data-nb-list-missing="">רשימת הבניינים לא נטענה</p>
          ) : shown.length === 0 ? (
            <p style={{ color: "var(--text-3)", fontSize: 14 }} data-nb-empty="">
              {list && list.length === 0 ? "עוד לא נפתח בניין ב-30 הימים האחרונים." : "אין בניינים בסינון הזה."}
            </p>
          ) : (
            <ul style={{ listStyle: "none", display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 300px), 1fr))", gap: 12 }} data-nb-list="">
              {shown.map((b) => <Card key={b.id} b={b} now={now} />)}
            </ul>
          )}

          <section className="card" style={{ padding: 18 }} data-nb-trials="">
            <h2 style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 15, fontWeight: 700, marginBottom: 6 }}><Clock size={16} />ניסיון שנגמר בקרוב (14 יום)</h2>
            <p style={{ fontSize: 12, color: "var(--text-3)", marginBottom: 10 }} data-nb-checkout={snap.checkout ?? "unknown"}>{checkoutLabel(snap.checkout, snap.trialsEnding?.length ?? 0)}</p>
            {snap.trialsEnding === null ? (
              <p style={{ color: "var(--text-3)", fontSize: 13 }}>לא נטען</p>
            ) : snap.trialsEnding.length === 0 ? (
              <p style={{ color: "var(--text-2)", fontSize: 13 }} data-nb-trials-empty="">אין בניין שהניסיון שלו נגמר ב-14 הימים הקרובים.</p>
            ) : (
              <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: 6 }}>
                {snap.trialsEnding.map((t) => (
                  <li key={t.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 0", borderBottom: "1px solid var(--border)", flexWrap: "wrap" }} data-nb-trial={t.id}>
                    <Link href={`/buildings/${encodeURIComponent(t.id)}`} style={{ fontWeight: 600, fontSize: 14, color: "var(--text)", textDecoration: "none", flex: "1 1 160px" }}>
                      {t.name}{t.city ? <span style={{ color: "var(--text-3)", fontWeight: 400 }}>{` · ${t.city}`}</span> : null}
                    </Link>
                    <span className={`badge ${t.daysLeft <= 3 ? "badge-red" : "badge-yellow"}`}>{trialLabel(t)}</span>
                    {t.managed && <span className="badge badge-muted" data-nb-trial-managed="">חברת ניהול</span>}
                    {canExtend && !t.managed && (
                      <Link href={`/buildings/${encodeURIComponent(t.id)}#trial`} data-nb-trial-extend=""
                        style={{ fontSize: 13.5, color: "var(--blue)", textDecoration: "none", minHeight: 44, display: "inline-flex", alignItems: "center" }}>הארכת ניסיון</Link>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <p style={{ fontSize: 12, color: "var(--text-3)" }}>{`עודכן ${agoLabel(snap.generatedAt, now)}`}</p>
        </>
      )}
    </div>
  );
}
