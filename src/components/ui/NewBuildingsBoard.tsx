"use client";
// לוח "בניינים חדשים" — bloc LAUNCH-2 (שלב 11, החלטות 774, 776). אין פיילוט סגור: כל בניין שנפתח ב-30 הימים האחרונים מופיע כאן
// לבד, עם מה שהוועד כבר עשה בחודש הראשון (הצעדים והצעד הבא — מה שהוועד רואה בבית), דיירים מול דירות, הפעילות האחרונה, המסלול
// והמשוב. "שקט" (7 ימים בלי פעילות) — למעלה, כי שם צריך להתקשר. מתחת — ניסיון שנגמר בתוך 14 יום (MG-S1337).
// חלק שלא נטען — "לא נטען", אף פעם 0 או "אין"; רענון שנכשל כשיש לוח על המסך — אומרים שהוא לא רוענן (review #15).
// panel 66 (הבעלים 12/12: "מבנה חדש לגמרי"): הדופק אומר כמה נפתחו ומי שקט; המונים הם העובדות שלו. הבניינים — רשימה על קווים
// (לא קופסאות): השם, היום בחודש הראשון, ההתקדמות כפס, הצעד הבא ושורת עובדות עם אייקונים אפורים. בניין שקט מודגש בצהוב רך.
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Clock, RefreshCw, Sparkles, Star, Users, Briefcase } from "@/components/icons";
import { agoLabel } from "@/lib/ops";
import { fetchWithTimeout } from "@/lib/clientFetch";
import {
  activityLine, checkoutLabel, dayLabel, FAILED_LABEL, progressMissingLabel, progressPct, SKIPPED_LABEL, STATE_BADGE, STATE_FILTERS,
  STATE_LABEL, TONE_BADGE, trialLabel,
  type CardState, type NewBuildingCard, type NewBuildingsResponse,
} from "@/lib/newBuildings";
import { Blank, Pulse, Quiet, Rows, Sec } from "./kit";
import { Seg, type SegItem } from "./kitClient";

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
      const r = await fetchWithTimeout("/api/new-buildings", { credentials: "include", cache: "no-store" });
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

/** "משוב אחד · דירוג 2" / "3 משובים · ממוצע 4.5" / "עוד אין משוב" / "משוב: לא נטען" */
export function feedbackLine(f: NewBuildingCard["feedback"]): string {
  if (f === null) return "משוב: לא נטען";
  if (f.count === 0) return "עוד אין משוב";
  if (f.count === 1) return `משוב אחד${f.avg !== null ? ` · דירוג ${f.avg}` : ""}`;
  return `${f.count} משובים${f.avg !== null ? ` · ממוצע ${f.avg}` : ""}`;
}

/** השורה שמתחת לכותרת של הדופק: מי שקט (שם צריך להתקשר), ואיך בניין נכנס ללוח. */
export function nbSub(s: NonNullable<NewBuildingsResponse["snapshot"]>["summary"]): string {
  if (!s) return "הבניינים עצמם, אם נטענו, למטה.";
  if (s.total === 0) return "בניין שייפתח יופיע כאן לבד.";
  return s.quiet === 0 ? "כולם בתנועה." : s.quiet === 1 ? "אחד שקט כבר שבוע, שווה להתקשר." : `${s.quiet} שקטים כבר שבוע, שווה להתקשר.`;
}

function Item({ b, now }: { b: NewBuildingCard; now: number }) {
  const pct = progressPct(b.progress);
  const quiet = b.state === "quiet";
  return (
    <li className={quiet ? "item flag" : "item"} style={quiet ? { background: "var(--yellow-soft)", borderColor: "var(--yellow-line)" } : undefined} data-nb-card={b.id} data-nb-state={b.state}>
      <div className="item-head">
        <div style={{ minWidth: 0 }}>
          <Link href={`/buildings/${encodeURIComponent(b.id)}`} className="item-name" data-nb-name="">{b.name}</Link>
          <div className="item-sub">{[b.city, dayLabel(b.day)].filter(Boolean).join(" · ")}</div>
        </div>
        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", justifyContent: "flex-end", flexShrink: 0 }}>
          <span className={`badge ${STATE_BADGE[b.state]}`} data-nb-state-badge="">{b.progressSkipped ? SKIPPED_LABEL : STATE_LABEL[b.state]}</span>
          <span className={`badge ${TONE_BADGE[b.plan.tone]}`} data-nb-plan={b.plan.tone}>{b.plan.label}</span>
        </div>
      </div>

      {b.progress ? (
        <div data-nb-progress="">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "10px", fontSize: "14px", marginBottom: "7px" }}>
            <span style={{ fontWeight: 700 }}>{`${b.progress.done} מתוך ${b.progress.total} צעדים`}</span>
            <span style={{ color: "var(--text-3)", fontWeight: 700 }}>{pct !== null ? `${pct}%` : ""}</span>
          </div>
          <div className="meter" aria-hidden>
            <i style={{ width: `${pct ?? 0}%`, background: b.state === "done" ? "var(--green)" : "var(--brand)" }} />
          </div>
          <div style={{ fontSize: "13.5px", color: "var(--text-2)", marginTop: "7px" }} data-nb-next="">
            {b.progress.next ? `הצעד הבא: ${b.progress.next}` : "כל הצעדים הושלמו"}
          </div>
        </div>
      ) : (
        <div style={{ fontSize: "13.5px", color: "var(--text-3)" }} data-nb-progress-missing={b.progressSkipped ? "skipped" : "failed"}>
          {progressMissingLabel(b.progressSkipped)}
        </div>
      )}

      <div className="item-facts">
        <span data-nb-people=""><Users size={16} />{b.progress ? `${b.progress.residents} דיירים · ${b.progress.units} דירות ברשימה` : b.progressSkipped ? "דיירים: לא נבדק" : "דיירים: לא נטען"}</span>
        <span data-nb-activity=""><Clock size={16} />{activityLine(b, now)}</span>
        <span data-nb-feedback=""><Star size={16} />{feedbackLine(b.feedback)}</span>
        {b.company && <span><Briefcase size={16} />{`חברת ניהול: ${b.company}`}</span>}
      </div>
    </li>
  );
}

/** המסך עצמו — pure (הבדיקות מציירות אותו בשרת עם הצורה ש-/api/new-buildings מחזיר). */
export function NewBuildingsBoardView({ data, loadError, loading, now, filter, onFilter, onRefresh, canExtend = false }: NewBuildingsBoardViewProps & { canExtend?: boolean }) {
  const snap = data?.snapshot ?? null;
  const list = snap?.buildings ?? null;
  const shown = list ? (filter === "all" ? list : list.filter((b) => b.state === filter)) : null;
  const sum = snap?.summary ?? null;
  const title = !sum ? <><b>—</b> הסיכום לא נטען</>
    : sum.total === 0 ? "עוד לא נפתח בניין ב-30 יום"
    : sum.total === 1 ? "בניין אחד נפתח ב-30 יום"
    : <><span>{sum.total.toLocaleString("he-IL")}</span> בניינים נפתחו ב-30 יום</>;
  const v = (n: number | undefined) => (sum ? (n ?? 0).toLocaleString("he-IL") : "—");
  const FILTERS: SegItem<BoardFilter>[] = STATE_FILTERS.map((f) => {
    const n = f.key === "all" ? sum?.total : sum?.[f.key];
    return { key: f.key, label: f.label, count: typeof n === "number" ? n : null, data: { "data-nb-filter": f.key } };
  });
  const refresh = (
    <button type="button" className="pulse-btn" onClick={onRefresh} disabled={loading} data-nb-refresh="">
      <RefreshCw size={17} />{loading ? "טוען…" : "רענון"}
    </button>
  );

  return (
    <div className="stack" data-nb-board="">
      {snap ? (
        <Pulse kicker="בניינים חדשים, 30 הימים האחרונים"
          title={<span data-nb-stat="נפתחו ב-30 יום">{title}</span>}
          sub={nbSub(sum)}
          data={{ "data-nb-summary": "" }}
          facts={[
            { label: "שקטים (7 ימים)", value: v(sum?.quiet), tone: sum?.quiet ? "alert" : undefined, onClick: () => onFilter("quiet"), data: { "data-nb-stat": "שקטים (7 ימים)" } },
            { label: "חדשים לגמרי", value: v(sum?.fresh), onClick: () => onFilter("fresh"), data: { "data-nb-stat": "חדשים לגמרי" } },
            { label: "מתקדמים", value: v(sum?.moving), onClick: () => onFilter("moving"), data: { "data-nb-stat": "מתקדמים" } },
            { label: "השלימו את הצעדים", value: v(sum?.done), onClick: () => onFilter("done"), data: { "data-nb-stat": "השלימו את הצעדים" } },
          ]}
          actions={<>{refresh}<span style={{ alignSelf: "center", fontSize: "13px", color: "rgba(255,255,255,.82)" }}>{`עודכן ${agoLabel(snap.generatedAt, now)}`}</span></>} />
      ) : !data && !loadError ? (
        <Blank icon={<Sparkles size={30} />} title="טוען את הבניינים החדשים…" />
      ) : null}

      {loadError && !data && (
        <div role="alert" data-nb-load-error="">
          <Blank icon={<Sparkles size={30} />} title="בניינים חדשים">
            {loadError}
            <div style={{ marginTop: "14px" }}><button type="button" className="btn btn-ghost" onClick={onRefresh} disabled={loading} data-nb-refresh="">
              <RefreshCw size={17} />{loading ? "טוען…" : "נסו שוב"}</button></div>
          </Blank>
        </div>
      )}
      {loadError && data && (
        <Rows><Quiet bad data={{ "data-nb-stale": "" }}>
          {`הלוח לא רוענן (${loadError}). מה שמוצג — מהטעינה הקודמת${snap ? `, ${agoLabel(snap.generatedAt, now)}` : ""}.`}
        </Quiet></Rows>
      )}
      {data && !snap && (
        <div role="alert" data-nb-snapshot-error="">
          <Blank icon={<Sparkles size={30} />} title="בניינים חדשים">
            {`הלוח לא נטען מ-bloc${data.snapshotError ? ` — ${data.snapshotError}` : ""}`}
            <div style={{ marginTop: "14px" }}><button type="button" className="btn btn-ghost" onClick={onRefresh} disabled={loading}>
              <RefreshCw size={17} />{loading ? "טוען…" : "נסו שוב"}</button></div>
          </Blank>
        </div>
      )}

      {snap && (
        <>
          {snap.failed.length > 0 && (
            <Rows><Quiet bad data={{ "data-nb-failed": "" }}>{`לא נטען: ${snap.failed.map((f) => FAILED_LABEL[f] ?? f).join(", ")}`}</Quiet></Rows>
          )}

          <Sec title="הבניינים" count={shown ? shown.length : null} hint="נכנסים לכאן אוטומטית, בלי רשימה ידנית. השקטים למעלה: 7 ימים בלי פעילות.">
            {list && list.length > 0 && <div className="toolbar" style={{ marginBottom: "4px" }}><Seg items={FILTERS} value={filter} onChange={onFilter} label="סינון לפי מצב" /></div>}
            {shown === null ? (
              <Rows><Quiet bad data={{ "data-nb-list-missing": "" }}>רשימת הבניינים לא נטענה</Quiet></Rows>
            ) : shown.length === 0 ? (
              <Rows><Quiet icon={null} data={{ "data-nb-empty": "" }}>
                {list && list.length === 0 ? "עוד לא נפתח בניין ב-30 הימים האחרונים." : "אין בניינים בסינון הזה."}
              </Quiet></Rows>
            ) : (
              <ul className="items two" data-nb-list="">
                {shown.map((b) => <Item key={b.id} b={b} now={now} />)}
              </ul>
            )}
          </Sec>

          <Sec title="ניסיון שנגמר בקרוב" count={snap.trialsEnding?.length || null} data={{ "data-nb-trials": "" }}
            hint={<span data-nb-checkout={snap.checkout ?? "unknown"}>{checkoutLabel(snap.checkout, snap.trialsEnding?.length ?? 0)}</span>}>
            {snap.trialsEnding === null ? (
              <Rows><Quiet bad>לא נטען</Quiet></Rows>
            ) : snap.trialsEnding.length === 0 ? (
              <Rows><Quiet data={{ "data-nb-trials-empty": "" }}>אין בניין שהניסיון שלו נגמר ב-14 הימים הקרובים.</Quiet></Rows>
            ) : (
              <ul className="items">
                {snap.trialsEnding.map((t) => (
                  <li key={t.id} className="item" style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: "10px", padding: "12px 4px" }} data-nb-trial={t.id}>
                    <Link href={`/buildings/${encodeURIComponent(t.id)}`} className="item-name" style={{ flex: "1 1 160px", fontSize: "15.5px" }}>
                      {t.name}{t.city ? <span style={{ color: "var(--text-3)", fontWeight: 500 }}>{` · ${t.city}`}</span> : null}
                    </Link>
                    <span className={`badge ${t.daysLeft <= 3 ? "badge-red" : "badge-yellow"}`}>{trialLabel(t)}</span>
                    {t.managed && <span className="badge badge-muted" data-nb-trial-managed="">חברת ניהול</span>}
                    {canExtend && !t.managed && (
                      <Link href={`/buildings/${encodeURIComponent(t.id)}#trial`} data-nb-trial-extend="" className="sec-link" style={{ minHeight: "44px" }}>הארכת ניסיון</Link>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Sec>
        </>
      )}
    </div>
  );
}
