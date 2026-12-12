"use client";
// המסמכים של חברת ניהול לפני האישור, בכרטיס שלה (bloc ENTRY-2, שלב 11; החלטות 1281–1287). נטען כשהכרטיס נפתח (בקשה שבבדיקה או שלא
// אושרה, ולמי שמחליט): שורה לכל מסמך שחובה / רשות / שצוות bloc ביקש — המצב, מי בדק, והקובץ ("צפייה", קישור של 5 דקות). מסמך שבבדיקה:
// "אישור" / "לא אושר" (עם סיבה לבעלים, 5 תווים לפחות — נשלחת במייל ובהודעה). "בקשת מסמך": סוג והסבר (ב"מסמך אחר" ההסבר חובה), ובקשה
// פתוחה עם "ביטול". בראש — כמה מהחובה אושרו; onReadiness מעדכן את הכרטיס (האישור של החברה נעול עד שהכל אושר, חוץ מאישור חריג).
// טעינה, כשל וריק — שלושה מצבים שונים. הכל דרך /api/management-companies/documents (→ bloc).
import { useCallback, useEffect, useState } from "react";
import { FileText, Check, Clock, AlertTriangle, ExternalLink } from "@/components/icons";
import { Banner, Tag, ghostBtn, solidBtn, textareaStyle, inputStyle } from "./panelKit";
import { whenText, fullWhen } from "@/lib/companies";
import {
  COMPANY_DOC_KINDS, COMPANY_DOC_NOTE_MAX, COMPANY_DOC_REASON_MIN, fileLine, kindLabel,
  type CompanyDocKind, type DocItem, type DocView, type Readiness,
} from "@/lib/companyDocuments";

export type PanelDoc = DocView & { reviewed_by_email: string | null; url: string | null };
export type PanelDocRequest = { id: string; kind: CompanyDocKind; note: string | null; status: string; requested_at: string; requested_by_email: string };
export type DocsReply = {
  company: { id: string; name: string; status: string }
  open: boolean
  items: DocItem[]
  readiness: Readiness
  docs: PanelDoc[]
  requests: PanelDocRequest[]
  canException: boolean
};

const STATE: Record<DocItem["state"], { tone: "ok" | "wait" | "danger" | "muted"; text: string; Icon: typeof Check; color: string }> = {
  approved: { tone: "ok", text: "אושר", Icon: Check, color: "var(--green)" },
  pending: { tone: "wait", text: "ממתין לבדיקה", Icon: Clock, color: "var(--yellow)" },
  rejected: { tone: "danger", text: "לא אושר", Icon: AlertTriangle, color: "var(--red)" },
  missing: { tone: "muted", text: "לא הועלה", Icon: FileText, color: "var(--text-3)" },
};

async function postDocs(body: Record<string, unknown>): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; error: string }> {
  try {
    const r = await fetch("/api/management-companies/documents", {
      method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return { ok: false, error: typeof j.error === "string" ? j.error : "הפעולה נכשלה. נסו שוב." };
    return { ok: true, data: j as Record<string, unknown> };
  } catch {
    return { ok: false, error: "אין חיבור לשרת. בדקו את החיבור ונסו שוב." };
  }
}

function DocLine({ item, doc, busy, open, onReview }: {
  item: DocItem; doc: PanelDoc | null; busy: boolean
  /** לפני ההחלטה על החברה — אפשר לבדוק; אחרי — רק המצב. */
  open: boolean
  onReview: (doc: PanelDoc, decision: "approve" | "reject", note: string | null) => Promise<boolean>
}) {
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const st = STATE[item.state];
  const reasonOk = note.trim().length >= COMPANY_DOC_REASON_MIN;
  return (
    <li style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "12px 0", borderTop: "1px solid var(--border)" }} data-pdoc-item={item.kind} data-pdoc-state={item.state}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: "10px" }}>
        <span aria-hidden style={{ width: "32px", height: "32px", borderRadius: "50%", background: `color-mix(in srgb, ${st.color} 9%, transparent)`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <st.Icon size={16} color={st.color} />
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <b style={{ fontSize: "14.5px", color: "var(--text)" }}>{item.label}</b>
            <Tag tone={st.tone}>{st.text}</Tag>
            {!item.required && <Tag tone="muted">רשות</Tag>}
          </div>
          {item.request && (
            <p style={{ fontSize: "13px", color: "var(--brand)", marginTop: "3px" }} data-pdoc-request="">
              {item.request.note ? `ביקשנו: ${item.request.note}` : "ביקשנו את המסמך הזה"}
            </p>
          )}
          {doc && (
            <p style={{ fontSize: "13px", color: "var(--text-2)", marginTop: "3px" }}>
              {fileLine(doc.content_type, doc.size_bytes)}, הועלה <span title={fullWhen(doc.created_at)}>{whenText(doc.created_at)}</span>
              {doc.reviewed_by_email && <>, נבדק בידי <bdi>{doc.reviewed_by_email}</bdi></>}
            </p>
          )}
          {doc?.review_note && <p style={{ fontSize: "13px", color: item.state === "rejected" ? "var(--red)" : "var(--text-2)", marginTop: "2px" }} data-pdoc-note="">{item.state === "rejected" ? "הסיבה לחברה: " : "הערה: "}{doc.review_note}</p>}
          {doc && !doc.file && <p style={{ fontSize: "12.5px", color: "var(--text-3)", marginTop: "2px" }}>הקובץ כבר נמחק (נשמר רק הרישום).</p>}
        </div>
        {doc?.url && (
          <a href={doc.url} target="_blank" rel="noopener noreferrer" data-pdoc-open={doc.id}
            style={{ ...ghostBtn, minHeight: "40px", display: "inline-flex", alignItems: "center", gap: "6px", textDecoration: "none", flexShrink: 0 }}>
            <ExternalLink size={14} /> צפייה
          </a>
        )}
      </div>
      {open && doc && item.state === "pending" && doc.file && !rejecting && (
        <div style={{ display: "flex", gap: "8px", paddingInlineStart: "42px" }}>
          <button type="button" disabled={busy} onClick={() => void onReview(doc, "approve", null)} data-pdoc-approve={doc.id}
            style={{ ...solidBtn("var(--green)"), minHeight: "40px", flex: 1, opacity: busy ? 0.5 : 1 }}>אישור המסמך</button>
          <button type="button" disabled={busy} onClick={() => setRejecting(true)} data-pdoc-reject={doc.id}
            style={{ ...ghostBtn, minHeight: "40px", flex: 1, color: "var(--red)", borderColor: "var(--red-line)" }}>לא אושר</button>
        </div>
      )}
      {open && doc && rejecting && (
        <div style={{ display: "flex", flexDirection: "column", gap: "6px", paddingInlineStart: "42px" }} data-pdoc-reject-form={doc.id}>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={COMPANY_DOC_NOTE_MAX} style={{ ...textareaStyle, minHeight: "64px" }}
            placeholder="למשל: הצילום מטושטש, וחסרה החותמת של רו״ח." aria-label="הסיבה לחברה" data-pdoc-reason="" />
          <div style={{ display: "flex", gap: "8px" }}>
            <button type="button" onClick={() => { setRejecting(false); setNote(""); }} disabled={busy} style={{ ...ghostBtn, minHeight: "40px", flex: 1 }}>חזרה</button>
            <button type="button" disabled={busy || !reasonOk} data-pdoc-reject-send={doc.id}
              onClick={async () => { if (await onReview(doc, "reject", note.trim())) { setRejecting(false); setNote(""); } }}
              style={{ ...solidBtn("var(--red)"), minHeight: "40px", flex: 2, opacity: busy || !reasonOk ? 0.5 : 1 }}>שליחה לחברה</button>
          </div>
        </div>
      )}
    </li>
  );
}

/**
 * הכרטיס עצמו, pure (נבדק ב-renderToStaticMarkup): טעינה / כשל / מוכן, השורות, הבקשות הפתוחות, ו"בקשת מסמך". act — הפעולה מול השרת
 * (true כשהצליחה); onRetry — טעינה מחדש.
 */
export function CompanyDocumentsView({ data, loadError, busy, actionError, act, onRetry }: {
  data: DocsReply | null
  loadError: string | null
  busy: boolean
  actionError: string | null
  act: (body: Record<string, unknown>) => Promise<boolean>
  onRetry: () => void
}) {
  const [asking, setAsking] = useState(false);
  const [askKind, setAskKind] = useState<CompanyDocKind>("signatory");
  const [askNote, setAskNote] = useState("");

  if (loadError) {
    return (
      <div data-pdocs="failed">
        <Banner tone="error" action={<button type="button" onClick={onRetry} style={ghostBtn} data-pdocs-retry="">נסו שוב</button>}>{loadError}</Banner>
      </div>
    );
  }
  if (!data) return <p style={{ fontSize: "13.5px", color: "var(--text-3)" }} data-pdocs="loading">טוען את המסמכים…</p>;

  const r = data.readiness;
  const docOf = (i: DocItem) => (i.doc ? data.docs.find((d) => d.id === i.doc!.id) ?? null : null);
  const openReqs = data.requests.filter((q) => q.status === "open");
  const askOk = askKind !== "other" || askNote.trim().length > 0;
  return (
    <section style={{ display: "flex", flexDirection: "column", gap: "4px" }} data-pdocs="ready" data-pdocs-ready={r.ready ? "yes" : "no"} aria-label="המסמכים של החברה">
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "10px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "var(--text-3)" }}><FileText size={14} /> המסמכים</div>
        <b style={{ fontSize: "13.5px", color: r.ready ? "var(--green)" : "var(--text)" }} data-pdocs-count="">
          {r.ready ? "כל מה שחובה אושר" : `${r.approved} מתוך ${r.required} אושרו`}
        </b>
      </div>
      {!r.ready && <p style={{ fontSize: "13px", color: "var(--text-2)" }} data-pdocs-missing="">חסר לאישור: {r.missing.join(", ")}</p>}
      <ul style={{ listStyle: "none", padding: 0, margin: 0 }} data-pdocs-list="">
        {data.items.map((i) => <DocLine key={i.kind} item={i} doc={docOf(i)} busy={busy} open={data.open}
          onReview={(doc, decision, note) => act({ action: "review", doc_id: doc.id, decision, note })} />)}
      </ul>
      {openReqs.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: "6px", paddingTop: "8px", borderTop: "1px solid var(--border)" }} data-pdocs-requests="">
          {openReqs.map((q) => (
            <div key={q.id} style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "var(--text-2)" }} data-pdoc-open-request={q.id}>
              <span style={{ flex: 1 }}>בקשה פתוחה: {kindLabel(q.kind)}{q.note ? `, ${q.note}` : ""} (<bdi>{q.requested_by_email}</bdi>, {whenText(q.requested_at)})</span>
              {data.open && <button type="button" disabled={busy} onClick={() => void act({ action: "cancel_request", request_id: q.id })} data-pdoc-cancel-request={q.id}
                style={{ ...ghostBtn, minHeight: "36px" }}>ביטול הבקשה</button>}
            </div>
          ))}
        </div>
      )}
      {data.open && !asking && (
        <button type="button" onClick={() => setAsking(true)} disabled={busy} data-pdocs-ask=""
          style={{ ...ghostBtn, minHeight: "44px", alignSelf: "flex-start", marginTop: "6px" }}>בקשת מסמך מהחברה</button>
      )}
      {data.open && asking && (
        <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: "6px", padding: "10px 12px", borderRadius: "16px", border: "1px solid var(--border)" }} data-pdocs-ask-form="">
          <select value={askKind} onChange={(e) => setAskKind(e.target.value as CompanyDocKind)} aria-label="איזה מסמך" data-pdocs-ask-kind=""
            style={{ ...inputStyle, minHeight: "44px" }}>
            {COMPANY_DOC_KINDS.map((k) => <option key={k} value={k}>{k === "other" ? "מסמך אחר" : kindLabel(k)}</option>)}
          </select>
          <input value={askNote} onChange={(e) => setAskNote(e.target.value)} maxLength={COMPANY_DOC_NOTE_MAX} data-pdocs-ask-note=""
            placeholder={askKind === "other" ? "איזה מסמך צריך (חובה)" : "מה בדיוק (רשות): למשל, עותק ברור יותר"} aria-label="מה בדיוק" style={{ ...inputStyle, minHeight: "44px" }} />
          <div style={{ display: "flex", gap: "8px" }}>
            <button type="button" onClick={() => { setAsking(false); setAskNote(""); }} disabled={busy} style={{ ...ghostBtn, minHeight: "44px", flex: 1 }}>חזרה</button>
            <button type="button" disabled={busy || !askOk} data-pdocs-ask-send=""
              onClick={async () => { if (await act({ action: "request", kind: askKind, note: askNote.trim() || null })) { setAsking(false); setAskNote(""); } }}
              style={{ ...solidBtn("var(--blue)"), minHeight: "44px", flex: 2, opacity: busy || !askOk ? 0.5 : 1 }}>שליחת הבקשה לחברה</button>
          </div>
        </div>
      )}
      {actionError && <Banner tone="error">{actionError}</Banner>}
    </section>
  );
}

export default function CompanyDocumentsBox({ companyId, onReadiness }: {
  companyId: string
  /** מה המצב עכשיו — לכרטיס (האישור של החברה). null — לא נטען. */
  onReadiness?: (r: (Readiness & { canException: boolean }) | null) => void
}) {
  const [data, setData] = useState<DocsReply | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const r = await fetch(`/api/management-companies/documents?company=${encodeURIComponent(companyId)}`, { credentials: "include" });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !Array.isArray(j.items)) { setLoadError(typeof j.error === "string" ? j.error : "טעינת המסמכים נכשלה."); onReadiness?.(null); return; }
      setData(j as DocsReply);
      onReadiness?.({ ...(j as DocsReply).readiness, canException: !!j.canException });
    } catch {
      setLoadError("אין חיבור לשרת. בדקו את החיבור ונסו שוב."); onReadiness?.(null);
    }
  }, [companyId, onReadiness]);

  useEffect(() => { void load(); }, [load]);

  const act = async (body: Record<string, unknown>): Promise<boolean> => {
    setBusy(true); setActionError(null);
    const r = await postDocs({ company_id: companyId, ...body });
    setBusy(false);
    if (!r.ok) { setActionError(r.error); return false; }
    await load();
    return true;
  };

  return <CompanyDocumentsView data={data} loadError={loadError} busy={busy} actionError={actionError} act={act} onRetry={() => void load()} />;
}
