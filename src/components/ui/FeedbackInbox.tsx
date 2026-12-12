"use client";
// תיבת המשוב — bloc LAUNCH-2 (שלב 11, החלטה 775). מה שמשתמשים כותבים מההגדרות באפליקציה ("משוב על bloc"), בלי שמות: הפרצוף,
// המילים, התפקיד, הבניין, מתי והגרסה. למעלה — 30 הימים האחרונים: כמה, ממוצע וההתפלגות לפי פרצוף. לצוות (admin וסופר-אדמין):
// "נקרא" / "טופל" / "חזרה לחדש" והערה פנימית — ביומן הפעולות. משוב שלא נטען — "לא נטען", לא "אין משוב".
// כל תצוגה (פתוחים / חדשים / דירוג נמוך / עם מילים / טופלו / הכל) מסוננת ונספרת במסד (review #4); "הצגת עוד" — עד 900.
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, CheckCheck, Feedback, MessageCircle, Pencil, RefreshCw } from "@/components/icons";
import { Blank, Pulse, Quiet, Rows, Sec } from "./kit";
import { Seg, type SegItem } from "./kitClient";
import { agoLabel } from "@/lib/ops";
import {
  face, FACES, FEEDBACK_FILTERS, FEEDBACK_LIST_LIMIT, FEEDBACK_LIST_MAX, ROLE_LABEL, STAFF_NOTE_MAX, STATUS_BADGE, STATUS_LABEL,
  type FeedbackAction, type FeedbackFilter, type FeedbackResponse, type FeedbackRow,
} from "@/lib/feedback";

export default function FeedbackInbox() {
  const [data, setData] = useState<FeedbackResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FeedbackFilter>("open");
  const [size, setSize] = useState(FEEDBACK_LIST_LIMIT);
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<{ id: string; text: string } | null>(null);
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [now, setNow] = useState(() => Date.now());

  // כמה בקשות באוויר (מעבר מהיר בין תצוגות): רק התשובה של האחרונה נכנסת למסך.
  const seq = useRef(0);
  const load = useCallback(async (view: FeedbackFilter, n: number) => {
    const my = ++seq.current;
    setLoading(true);
    let next: FeedbackResponse | null = null;
    let err: string | null = null;
    try {
      const r = await fetch(`/api/feedback?view=${view}&size=${n}`, { credentials: "include", cache: "no-store" });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j) err = (j && j.error) || "המשוב לא נטען";
      else next = j as FeedbackResponse;
    } catch { err = "שגיאת רשת — המשוב לא נטען"; }
    if (my !== seq.current) return;
    if (next) { setData(next); setLoadError(null); } else setLoadError(err);
    setLoading(false);
    setNow(Date.now());
  }, []);
  useEffect(() => { load(filter, size); }, [load, filter, size]);
  const onFilter = useCallback((f: FeedbackFilter) => { setFilter(f); setSize(FEEDBACK_LIST_LIMIT); }, []);
  const onMore = useCallback(() => setSize((n) => Math.min(FEEDBACK_LIST_MAX, n + FEEDBACK_LIST_LIMIT)), []);

  const act = useCallback(async (a: FeedbackAction) => {
    setBusy(a.id); setActionError(null);
    try {
      const r = await fetch("/api/feedback", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(a) });
      const j = await r.json().catch(() => null);
      if (!r.ok) { setActionError({ id: a.id, text: (j && j.error) || "השינוי לא נשמר" }); setBusy(null); return; }
      if (a.action === "note") setEditing(null);
      await load(filter, size);
    } catch { setActionError({ id: a.id, text: "שגיאת רשת — השינוי לא נשמר" }); }
    setBusy(null);
  }, [load, filter, size]);

  return (
    <FeedbackInboxView data={data} loadError={loadError} loading={loading} now={now} filter={filter} onFilter={onFilter}
      onRefresh={() => load(filter, size)} onMore={onMore} onAction={act} busy={busy} actionError={actionError} editing={editing} onEdit={setEditing} />
  );
}

export type FeedbackInboxViewProps = {
  data: FeedbackResponse | null; loadError: string | null; loading: boolean; now: number;
  filter: FeedbackFilter; onFilter: (f: FeedbackFilter) => void; onRefresh: () => void; onMore: () => void;
  onAction: (a: FeedbackAction) => void; busy: string | null; actionError: { id: string; text: string } | null;
  editing: { id: string; text: string } | null; onEdit: (e: { id: string; text: string } | null) => void;
};

function Item({ r, p }: { r: FeedbackRow; p: FeedbackInboxViewProps }) {
  const f = face(r.rating);
  const names = p.data ? p.data.buildings : {};
  const b = r.building_id && names ? names[r.building_id] : null;
  const canManage = !!p.data?.canManage;
  const isBusy = p.busy === r.id;
  const editing = p.editing?.id === r.id ? p.editing : null;
  return (
    <li className="card" style={{ padding: 16, display: "flex", gap: 14, background: r.rating !== null && r.rating <= 2 ? "var(--red-soft)" : undefined, borderColor: r.rating !== null && r.rating <= 2 ? "var(--red-line)" : undefined }}
      data-fb-item={r.id} data-fb-status={r.status}>
      <div style={{ width: 60, flexShrink: 0, textAlign: "center" }} data-fb-face={r.rating ?? "none"}>
        <div style={{ fontSize: 30, lineHeight: 1 }} aria-hidden>{f ? f.emoji : "💬"}</div>
        <div style={{ fontSize: 12, fontWeight: 600, marginTop: 4 }}>{f ? `${r.rating}/5` : "בלי דירוג"}</div>
        {f && <div style={{ fontSize: 11, color: "var(--text-3)" }}>{f.label}</div>}
      </div>
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 8 }}>
        {r.message
          ? <p dir="auto" style={{ fontSize: 15, lineHeight: 1.55, whiteSpace: "pre-wrap", wordBreak: "break-word" }} data-fb-message="">{r.message}</p>
          : <p style={{ fontSize: 13, color: "var(--text-3)" }} data-fb-no-words="">בלי מילים, רק דירוג</p>}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center", fontSize: 12, color: "var(--text-3)" }} data-fb-meta="">
          <span className={`badge ${STATUS_BADGE[r.status]}`}>{STATUS_LABEL[r.status]}</span>
          <span>{ROLE_LABEL[r.role] ?? "משתמש/ת"}</span>
          <span aria-hidden>·</span>
          {r.building_id
            ? <Link href={`/buildings/${encodeURIComponent(r.building_id)}`} style={{ color: "var(--text-2)" }} data-fb-building="">
                {names === null ? "שם הבניין לא נטען" : `${b?.name?.trim() || "בניין"}${b?.city ? ` · ${b.city}` : ""}`}
              </Link>
            : <span data-fb-no-building="">בלי בניין</span>}
          <span aria-hidden>·</span>
          <span>{agoLabel(r.created_at, p.now)}</span>
          {r.app_version && <><span aria-hidden>·</span><span>{`גרסה ${r.app_version}`}</span></>}
        </div>
        {r.staff_note && !editing && (
          <div className="card-sm" style={{ padding: "8px 10px", fontSize: 13, color: "var(--text-2)" }} data-fb-note="">
            <strong style={{ fontWeight: 600 }}>הערה: </strong>{r.staff_note}
          </div>
        )}
        {r.handled_by_email && r.status !== "new" && (
          <div style={{ fontSize: 12, color: "var(--text-3)" }} data-fb-handled="">{`${STATUS_LABEL[r.status]} ע״י ${r.handled_by_email}${r.handled_at ? ` · ${agoLabel(r.handled_at, p.now)}` : ""}`}</div>
        )}
        {editing && (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }} data-fb-note-editor="">
            <textarea value={editing.text} maxLength={STAFF_NOTE_MAX} rows={3} onChange={(e) => p.onEdit({ id: r.id, text: e.target.value })} aria-label="הערה פנימית לצוות"
              placeholder="מה עשינו עם זה? (פנימי, רק לצוות)" className="input" style={{ width: "100%", resize: "vertical" }} />
            <div style={{ display: "flex", gap: 6 }}>
              <button type="button" className="btn btn-primary" style={{ padding: "5px 12px" }} disabled={isBusy}
                onClick={() => p.onAction({ action: "note", id: r.id, note: editing.text })} data-fb-note-save="">{isBusy ? "שומר…" : "שמירה"}</button>
              <button type="button" className="btn btn-ghost" style={{ padding: "5px 12px" }} onClick={() => p.onEdit(null)}>ביטול</button>
            </div>
          </div>
        )}
        {p.actionError?.id === r.id && <div role="alert" style={{ color: "var(--red)", fontSize: 13 }} data-fb-error="">{p.actionError.text}</div>}
        {canManage && !editing && (
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }} data-fb-actions="">
            {r.status === "new" && <button type="button" className="btn btn-ghost" style={{ padding: "5px 10px" }} disabled={isBusy}
              onClick={() => p.onAction({ action: "status", id: r.id, status: "read" })} data-fb-read=""><Check size={13} />נקרא</button>}
            {r.status !== "done" && <button type="button" className="btn btn-ghost" style={{ padding: "5px 10px" }} disabled={isBusy}
              onClick={() => p.onAction({ action: "status", id: r.id, status: "done" })} data-fb-done=""><CheckCheck size={13} />טופל</button>}
            {r.status !== "new" && <button type="button" className="btn btn-ghost" style={{ padding: "5px 10px" }} disabled={isBusy}
              onClick={() => p.onAction({ action: "status", id: r.id, status: "new" })} data-fb-reopen="">חזרה לחדש</button>}
            <button type="button" className="btn btn-ghost" style={{ padding: "5px 10px" }} disabled={isBusy}
              onClick={() => p.onEdit({ id: r.id, text: r.staff_note ?? "" })} data-fb-edit-note=""><Pencil size={13} />{r.staff_note ? "עריכת הערה" : "הערה"}</button>
          </div>
        )}
      </div>
    </li>
  );
}

/** המסך עצמו — pure (הבדיקות מציירות אותו בשרת עם הצורה ש-/api/feedback מחזיר). */
export function FeedbackInboxView(p: FeedbackInboxViewProps) {
  const { data, loadError, loading, filter, onFilter, onRefresh, onMore } = p;
  // הרשימה שייכת לתצוגה שנבחרה רק כשהתשובה היא שלה (בזמן מעבר — "טוען…", לא הרשימה של התצוגה הקודמת)
  const current = data && data.view === filter ? data : null;
  const rows = current ? current.rows : null;
  const viewCount = data ? data.counts[filter] : null;
  const s = data?.summary ?? null;
  const max = s ? Math.max(1, ...s.dist) : 1;
  const newCount = data ? data.counts.new : null;
  return (
    <div className="stack" style={{ gap: 20 }} data-fb-inbox="">
      {/* panel 66: הדופק (כמה חדשים ופתוחים; לחיצה מסננת), סיכום 30 הימים על קווים, סינון בגלולות */}
      <Pulse kicker="משוב על bloc, מכל האפליקציות"
        title={newCount === null ? "משוב על bloc" : newCount === 0 ? "אין משוב חדש" : newCount === 1 ? "משוב חדש אחד" : `${newCount} משובים חדשים`}
        sub="מה דיירים, ועדים, חברות ניהול וספקים כותבים מההגדרות באפליקציה. בלי שמות: התפקיד והבניין."
        data={{ "data-fb-pulse": "" }}
        facts={data ? FEEDBACK_FILTERS.filter((f) => f.key === "open" || f.key === "low" || f.key === "words").map((f) => ({
          label: f.label, value: data.counts[f.key] === null ? "—" : String(data.counts[f.key]), tone: f.key === "low" && (data.counts.low ?? 0) > 0 ? ("alert" as const) : undefined,
          onClick: () => onFilter(f.key),
        })) : undefined}
        actions={<button type="button" className="pulse-btn" onClick={onRefresh} disabled={loading} data-fb-refresh=""><RefreshCw size={17} />{loading ? "טוען…" : "רענון"}</button>} />

      {loadError && !data && <div role="alert" className="card" style={{ padding: "12px 16px", color: "var(--red)", borderColor: "var(--red-line)" }} data-fb-load-error="">{loadError}</div>}
      {loadError && current && (
        <div role="status" className="card-sm" style={{ padding: "8px 12px", fontSize: 13, color: "var(--yellow)" }} data-fb-stale="">
          {`התיבה לא רועננה (${loadError}). מה שמוצג — מהטעינה הקודמת.`}
        </div>
      )}

      {data && (
        <div className="fb-summary" data-fb-summary="">
          <div style={{ minWidth: 160 }}>
            <div style={{ fontSize: 12, color: "var(--text-3)" }}>30 הימים האחרונים</div>
            <div style={{ fontSize: 26, fontWeight: 700 }} data-fb-avg="">{s ? (s.avg !== null ? s.avg : "—") : "לא נטען"}</div>
            <div style={{ fontSize: 12, color: "var(--text-2)" }} data-fb-count="">{s ? `${s.count === 1 ? "משוב אחד" : `${s.count} משובים`} · ${s.words} עם מילים` : ""}</div>
          </div>
          {s && (
            <div role="group" aria-label="ההתפלגות לפי פרצוף" style={{ display: "flex", gap: 8, alignItems: "flex-end", height: 72 }} data-fb-dist="">
              {([1, 2, 3, 4, 5] as const).map((v) => (
                <div key={v} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, width: 34 }} data-fb-dist-bar={v}>
                  <span style={{ fontSize: 11, color: "var(--text-2)" }}>{s.dist[v - 1]}</span>
                  <div style={{ width: 18, height: Math.max(3, Math.round((s.dist[v - 1] / max) * 36)), borderRadius: 4, background: v <= 2 ? "var(--red)" : v === 3 ? "var(--yellow)" : "var(--green)" }} />
                  <span role="img" aria-label={FACES[v].label} style={{ fontSize: 16 }}>{FACES[v].emoji}</span>
                </div>
              ))}
            </div>
          )}
          <div style={{ marginInlineStart: "auto", textAlign: "center" }} data-fb-new="">
            <div style={{ fontSize: 26, fontWeight: 700, color: newCount ? "var(--blue)" : "var(--text)" }}>{newCount === null ? "—" : newCount}</div>
            <div style={{ fontSize: 12, color: "var(--text-3)" }}>{newCount === null ? "חדשים: לא נטען" : "חדשים"}</div>
          </div>
        </div>
      )}

      {data && (
        <Seg items={FEEDBACK_FILTERS.map((f): SegItem<typeof f.key> => ({ key: f.key, label: f.label, count: data.counts[f.key], data: { "data-fb-filter": f.key } }))}
          value={filter} onChange={onFilter} label="סינון" />
      )}

      {data && (!current ? (
        loading || !loadError
          ? <Rows><Quiet icon={null} data={{ "data-fb-list-loading": "" }}>טוען…</Quiet></Rows>
          : <Rows><Quiet bad data={{ "data-fb-rows-error": "" }}>{loadError}</Quiet></Rows>
      ) : rows === null ? (
        <Rows><Quiet bad data={{ "data-fb-rows-error": "" }}>{current.error ?? "המשוב לא נטען"}</Quiet></Rows>
      ) : rows.length === 0 ? (
        data.counts.all === 0
          ? <Blank icon={<Feedback size={44} />} title="עוד אין משוב" data={{ "data-fb-empty": "" }}>הוא יופיע כאן כשמישהו ישלח מההגדרות באפליקציה.</Blank>
          : <Rows><Quiet icon={<MessageCircle size={22} />} data={{ "data-fb-empty": "" }}>אין משוב בסינון הזה.</Quiet></Rows>
      ) : (
        <>
          <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: 10 }} data-fb-list="">
            {rows.map((r) => <Item key={r.id} r={r} p={p} />)}
          </ul>
          {viewCount !== null && viewCount > rows.length && (current.size < FEEDBACK_LIST_MAX && rows.length >= current.size ? (
            <button type="button" className="btn btn-ghost" style={{ alignSelf: "center" }} onClick={onMore} disabled={loading} data-fb-more="">
              {loading ? "טוען…" : `מוצגים ${rows.length} מתוך ${viewCount} · הצגת עוד`}
            </button>
          ) : (
            <p style={{ fontSize: 12, color: "var(--text-3)", textAlign: "center" }} data-fb-capped="">
              {`מוצגים ${rows.length} האחרונים מתוך ${viewCount}.${filter === "open" || filter === "new" ? " מה שמטופל יוצא מהתור, והבאים בתור עולים." : ""}`}
            </p>
          ))}
        </>
      ))}
    </div>
  );
}
