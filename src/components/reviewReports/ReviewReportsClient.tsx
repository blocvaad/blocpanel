"use client";
// reviewReports/ReviewReportsClient — bloc SUPPLIER-3 (SQL 275; החלטות 903–904): הבקשות של ספקים לבדוק ביקורת שנכתבה עליהם.
//   • התור (מ-/api/review-reports, לא ב-HTML): הספק, הסיבה וההערה שלו, העותק של הביקורת מרגע הבקשה, הביקורת עכשיו (נערכה / נמחקה מאז
//     — נאמר), ומי כתב בשם הבניין / החברה (בלי אנשים). בקשה שהוחלטה — מה הוחלט, מי ומתי.
//   • שתי החלטות (מנהל וסופר-אדמין): להסתיר (לא מוצגת, לא נספרת; הספק ומי שכתב מקבלים הודעה) או להשאיר (הספק מקבל הודעה). הערה ליומן
//     — לא חובה. הצלחה רק כש-bloc אישר; אחרת המשפט שלו.
//   • שלושה מצבים נפרדים לתור: טוען, כשל ("וזה לא אומר שאין בקשות"), ריק.
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { Banner, Tag, ghostBtn, solidBtn, textareaStyle } from "@/components/ui/panelKit";
import {
  RR_EMPTY_FILTERED_TEXT, RR_EMPTY_TEXT, RR_FAILED_TEXT, RR_NOTE_MAX, RR_REASON_LABEL, RR_RULES_TEXT, RR_SQL_MISSING_TEXT, RR_STATUS_LABEL,
  changedSince, parseRrList, reviewByText, rrApiUrl, rrDoneText, type RrAction, type RrFilter, type RrItem,
} from "@/lib/reviewReports";
import { agoText } from "@/lib/sla";
import type { RrQueueData } from "@/lib/reviewReportsServer";

type Queue = RrQueueData | { state: "loading" };
export const UNCLEAR_TEXT = "לא ברור אם הפעולה בוצעה. רעננו את הדף.";

/** תשובת /api/review-reports → מה שהתצוגה מקבלת. צורה לא מוכרת — כשל, לא "אין בקשות". */
export function queueFromReply(status: number, j: unknown): RrQueueData {
  const o = (j && typeof j === "object" ? j : {}) as Record<string, unknown>;
  if (o.state === "missing") return { state: "missing" };
  if (status >= 200 && status < 300 && o.state === "ok") {
    const l = parseRrList({ ok: true, items: o.items, open_total: o.openTotal, truncated: o.truncated });
    if (l) return { state: "ok", ...l };
  }
  return { state: "error", message: typeof o.message === "string" ? o.message : typeof o.error === "string" ? o.error : "" };
}

/** תשובת POST /api/review-reports → הצלחה רק כש-bloc אישר (ok: true); אחרת המשפט, ובלי משפט — "לא ברור אם בוצע". */
export function actionFromReply(ok: boolean, j: unknown, action: RrAction["action"]): { done: string } | { fail: string } {
  const o = (j && typeof j === "object" ? j : {}) as Record<string, unknown>;
  if (ok && o.ok === true) return { done: rrDoneText(action) };
  return { fail: typeof o.error === "string" && o.error ? o.error : UNCLEAR_TEXT };
}

const chip = (active: boolean): CSSProperties => ({
  display: "inline-flex", alignItems: "center", minHeight: "44px", padding: "0 14px", borderRadius: "99px", fontSize: "14px", fontWeight: 600,
  border: `1px solid ${active ? "var(--brand)" : "var(--border)"}`, background: active ? "var(--brand)" : "transparent", color: active ? "#FFFFFF" : "var(--text-2)",
  textDecoration: "none", whiteSpace: "nowrap",
});
const href = (status: RrFilter["status"]) => (status === "open" ? "/review-reports" : `/review-reports?status=${status}`);
// הכוכבים של bloc (הבעלים 02/12: "הכוכבים שנראים כמו סמל — תחליף אותם לכוכבים שלנו"), לא ★ כתו: מלא — IconStarFull של bloc
// (כחול, קו כהה, ברק תכלת), ריק — IconStar (קו בלבד, בצבע הטקסט המשני של הפאנל). מתמלאים מימין, כמו ב-bloc.
const FULL_STAR = "m24 7 5.2 10.6 11.6 1.7-8.4 8.2 2 11.6L24 33.6l-10.4 5.5 2-11.6-8.4-8.2 11.6-1.7L24 7Z";
const LINE_STAR = "m12 3.6 2.6 5.3 5.8.85-4.2 4.1 1 5.8L12 16.9l-5.2 2.75 1-5.8-4.2-4.1 5.8-.85z";
export function RrStars({ n, size = 18 }: { n: number; size?: number }) {
  const v = Math.max(0, Math.min(5, Math.round(Number(n) || 0)));
  return (
    <span role="img" aria-label={`${v} מתוך 5`} data-rr-stars={v} style={{ display: "inline-flex", gap: "2px", verticalAlign: "-3px" }}>
      {[1, 2, 3, 4, 5].map((i) => i <= v ? (
        <svg key={i} viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" data-star-fill="full">
          <path d={FULL_STAR} fill="#2563EB" stroke="#1E40AF" strokeWidth={1.4} strokeLinejoin="round"/>
          <path d="M20.6 19.4 24 12.6" stroke="#DDE9FF" strokeWidth={1.8} strokeLinecap="round"/>
        </svg>
      ) : (
        <svg key={i} viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" data-star-fill="empty" style={{ color: "var(--text-2)" }}>
          <path d={LINE_STAR} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round"/>
        </svg>
      ))}
    </span>
  );
}
/** העותק מרגע הבקשה ("★4 · טקסט" של bloc) → הכוכבים שלנו והטקסט. צורה אחרת — הטקסט כמו שהוא. */
const SNAP = /^★([1-5])(?: · ([\s\S]*))?$/;
export function RrSnapshot({ text }: { text: string }) {
  const m = SNAP.exec(text);
  if (!m) return <bdi>{text}</bdi>;
  return <><RrStars n={Number(m[1])} size={16}/>{m[2] ? <><br/><bdi>{m[2]}</bdi></> : null}</>;
}
const box: CSSProperties = { fontSize: "14.5px", lineHeight: 1.6, whiteSpace: "pre-wrap", overflowWrap: "anywhere", padding: "8px 10px", borderRadius: "8px", background: "var(--card)", marginTop: "6px" };

export function RrRow({ i, now, canManage, onDone }: { i: RrItem; now: number; canManage: boolean; onDone: (m: string) => void }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<RrAction["action"] | null>(null);
  const [fail, setFail] = useState<string | null>(null);
  const changed = changedSince(i);
  const act = async (action: RrAction["action"]) => {
    if (busy) return;
    setBusy(action); setFail(null);
    try {
      const r = await fetch("/api/review-reports", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, id: i.id, ...(note.trim() ? { note: note.trim() } : {}) }) });
      const j = await r.json().catch(() => null);
      const res = actionFromReply(r.ok, j, action);
      if ("done" in res) { onDone(res.done); return; }
      setFail(res.fail);
    } catch { setFail("אין חיבור. לא ברור אם הפעולה בוצעה. רעננו את הדף."); }
    finally { setBusy(null); }
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "10px", padding: "14px", borderRadius: "20px", border: "1px solid var(--border)" }}
      data-rr-row={i.status}>
      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
        <Tag tone={i.status === "open" ? "wait" : i.status === "hidden" ? "danger" : "ok"}>{RR_STATUS_LABEL[i.status]}</Tag>
        <Tag tone="info">{RR_REASON_LABEL[i.reason]}</Tag>
        {i.review?.hidden && i.status !== "hidden" && <Tag tone="danger">הביקורת מוסתרת</Tag>}
      </div>
      <div style={{ fontSize: "15px", lineHeight: 1.5 }}>
        <div style={{ fontWeight: 700 }} data-rr-supplier=""><bdi>{i.supplier.name}</bdi></div>
        <div style={{ color: "var(--text-2)", fontSize: "14px" }} data-rr-when="">ביקש לבדוק {agoText(i.created_at, now)}</div>
      </div>
      {i.note && (
        <div>
          <p style={{ fontSize: "13px", color: "var(--text-2)", fontWeight: 600 }}>מה הספק כתב</p>
          <p style={box} data-rr-note=""><bdi>{i.note}</bdi></p>
        </div>
      )}
      <div>
        <p style={{ fontSize: "13px", color: "var(--text-2)", fontWeight: 600 }}>הביקורת ברגע הבקשה</p>
        <p style={box} data-rr-snapshot=""><RrSnapshot text={i.snapshot}/></p>
      </div>
      <div data-rr-review="">
        <p style={{ fontSize: "13px", color: "var(--text-2)", fontWeight: 600 }}>
          הביקורת עכשיו{changed === "edited" ? " · נערכה אחרי הבקשה" : ""}
        </p>
        {i.review ? (
          <div style={box}>
            <RrStars n={i.review.rating}/>
            {i.review.comment && <><br/><bdi>{i.review.comment}</bdi></>}
            <br/><span style={{ color: "var(--text-2)", fontSize: "13.5px" }} data-rr-by=""><bdi>{reviewByText(i.review)}</bdi></span>
          </div>
        ) : (
          <p style={{ fontSize: "14px", color: "var(--text-2)" }} data-rr-gone="">הביקורת נמחקה מאז הבקשה (מי שכתב אותה מחק). אפשר להשאיר כדי לסגור את הבקשה.</p>
        )}
      </div>
      {i.status !== "open" && (
        <p style={{ fontSize: "13.5px", color: "var(--text-2)" }} data-rr-decided="">
          {RR_STATUS_LABEL[i.status]}{i.decided_by ? ` · ${i.decided_by}` : ""}{i.decided_at ? ` · ${agoText(i.decided_at, now)}` : ""}
          {i.decision_note && <><br/>&quot;<bdi>{i.decision_note}</bdi>&quot;</>}
        </p>
      )}
      {canManage && i.status === "open" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }} data-rr-actions="">
          <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "13.5px", color: "var(--text-2)" }}>
            סיבה / הערה ליומן (לא חובה; הספק ומי שכתב לא רואים אותה)
            <textarea value={note} onChange={(e) => setNote(e.target.value.slice(0, RR_NOTE_MAX))} rows={2} maxLength={RR_NOTE_MAX} style={textareaStyle} data-rr-note-input=""/>
          </label>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            {i.review && !i.review.hidden && (
              <button type="button" onClick={() => { void act("hide") }} disabled={!!busy} style={solidBtn("var(--red)")} data-rr-hide="">
                {busy === "hide" ? "…" : "להסתיר (מפרה את הכללים)"}
              </button>
            )}
            <button type="button" onClick={() => { void act("keep") }} disabled={!!busy} style={ghostBtn} data-rr-keep="">
              {busy === "keep" ? "…" : i.review ? "עומדת בכללים, להשאיר" : "לסגור את הבקשה"}
            </button>
          </div>
          {fail && <Banner tone="error">{fail}</Banner>}
        </div>
      )}
    </div>
  );
}

export function ReviewReportsView({ data, filter, now, canManage, onRetry, onDone, message }: {
  data: Queue; filter: RrFilter; now: number; canManage: boolean; onRetry?: () => void; onDone: (m: string) => void; message?: string | null
}) {
  const head = (
    <div>
      <h1 style={{ fontSize: "22px", fontWeight: 800 }}>ביקורות על ספקים</h1>
      <p style={{ fontSize: "14px", color: "var(--text-2)", marginTop: "4px", lineHeight: 1.6 }} data-rr-rules="">
        בקשות של ספקים לבדוק ביקורת שנכתבה עליהם. {RR_RULES_TEXT}
      </p>
    </div>
  );
  if (data.state === "missing") return <>{head}<Banner tone="warn">{RR_SQL_MISSING_TEXT}</Banner></>;
  const tabs = (
    <nav aria-label="מצב" style={{ display: "flex", gap: "8px", flexWrap: "wrap" }} data-rr-tabs="">
      {(["open", "closed", "all"] as const).map((s) => (
        <a key={s} href={href(s)} style={chip(filter.status === s)} aria-current={filter.status === s ? "page" : undefined}>
          {s === "open" ? `פתוחות${data.state === "ok" && data.openTotal !== null ? ` (${data.openTotal})` : ""}` : s === "closed" ? "שהוחלטו" : "הכל"}
        </a>
      ))}
    </nav>
  );
  return (
    <>
      {head}
      {tabs}
      {message && <Banner tone="ok">{message}</Banner>}
      {data.state === "loading" && <p style={{ fontSize: "14px", color: "var(--text-2)" }} data-rr-loading="">טוענים…</p>}
      {data.state === "error" && <Banner tone="error" action={onRetry ? <button type="button" onClick={onRetry} style={ghostBtn}>נסו שוב</button> : undefined}>{data.message || RR_FAILED_TEXT}</Banner>}
      {data.state === "ok" && data.items.length === 0 && <p style={{ fontSize: "15px", color: "var(--text-2)" }} data-rr-empty="">{filter.status !== "open" ? RR_EMPTY_FILTERED_TEXT : RR_EMPTY_TEXT}</p>}
      {data.state === "ok" && data.items.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }} data-rr-list={data.items.length}>
          {data.items.map((i) => <RrRow key={i.id} i={i} now={now} canManage={canManage} onDone={onDone}/>)}
          {data.truncated && <p style={{ fontSize: "13px", color: "var(--text-2)" }}>מוצגות 200 הבקשות הראשונות. החליטו על אלה, והשאר יופיעו.</p>}
        </div>
      )}
    </>
  );
}

export default function ReviewReportsClient({ filter, canManage }: { filter: RrFilter; canManage: boolean }) {
  const [data, setData] = useState<Queue>({ state: "loading" });
  const [now, setNow] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const url = rrApiUrl(filter);
  const load = useCallback(async (signal?: AbortSignal) => {
    setData({ state: "loading" });
    try {
      const r = await fetch(url, { credentials: "include", cache: "no-store", signal });
      const j = await r.json().catch(() => null);
      setNow(Date.now());
      setData(queueFromReply(r.status, j));
    } catch (e) {
      if ((e as { name?: string })?.name === "AbortError") return;
      setData({ state: "error", message: "אין חיבור." });
    }
  }, [url]);
  useEffect(() => {
    const c = new AbortController();
    void load(c.signal);
    return () => c.abort();
  }, [load]);
  return <ReviewReportsView data={data} filter={filter} now={now} canManage={canManage} message={message}
    onRetry={() => { void load() }} onDone={(m) => { setMessage(m); void load() }}/>;
}
