"use client";
// מסמכים — bloc LAUNCH-3a (שלב 11, החלטות 778–786). הקבלות שהוועדים הנפיקו (וביטוליהן), והחשבוניות שעסקים נתנו (ספק לתשלום, ועד
// להוצאה). כשמישהו מתלונן — מוצאים את המסמך: מספר, קוד אימות, סוג, מצב, תאריכים; לחיצה על בניין / חברה / ספק בשורה מסננת לפיו.
// ברשימה — בלי שמות של אנשים (הדירה בלבד), מספר עוסק מקוצר. "פתיחה" (מנהל וסופר-אדמין) — המסמך המלא / הקובץ, ונרשמת ביומן (ב-bloc
// לפני שהמסמך יוצא, ובפאנל). כשל — "לא נטען" עם המשפט של bloc, אף פעם לא "אין מסמכים".
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Eye, FileText, RefreshCw, Search, X } from "@/components/icons";
import {
  DOC_TYPE_LABEL, ISSUED_KINDS, KIND_FILTER_LABEL, KIND_LABEL, LEVEL_LABEL, METHOD_LABEL, SOURCE_LABEL, UPLOADER_LABEL, docQuery, formatCode, ilDate,
  isCancelKind, normalizeCode, shekels,
  type DocFilter, type IssuedItem, type ReceivedItem,
} from "@/lib/documents";
import type { DocListData, DocOpenData } from "@/lib/documentsServer";

type Opened = { key: string; data: DocOpenData | null; busy: boolean };

export default function DocumentsClient({ filter, canOpen }: { filter: DocFilter; canOpen: boolean }) {
  const router = useRouter();
  const [data, setData] = useState<DocListData | null>(null);
  const [loading, setLoading] = useState(true);
  const [opened, setOpened] = useState<Opened | null>(null);
  const seq = useRef(0);
  const q = docQuery(filter);

  const load = useCallback(async () => {
    const my = ++seq.current;
    setLoading(true);
    let next: DocListData;
    try {
      const r = await fetch(`/api/documents?${q}`, { credentials: "include", cache: "no-store" });
      const j = await r.json().catch(() => null);
      next = j && typeof j === "object" && "state" in j ? (j as DocListData) : { state: "error", message: "המסמכים לא נטענו" };
    } catch { next = { state: "error", message: "שגיאת רשת — המסמכים לא נטענו" }; }
    if (my !== seq.current) return;
    setData(next);
    setLoading(false);
  }, [q]);
  useEffect(() => { void load(); }, [load]);

  const go = useCallback((patch: Partial<DocFilter>) => {
    router.push(`/documents?${docQuery({ ...filter, ...patch })}`);
  }, [router, filter]);

  const open = useCallback(async (source: "issued" | "supplier" | "expense", id: string) => {
    const key = `${source}:${id}`;
    setOpened({ key, data: null, busy: true });
    let d: DocOpenData;
    try {
      const r = await fetch("/api/documents/one", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ source, id }) });
      const j = await r.json().catch(() => null);
      d = j && typeof j === "object" && "state" in j ? (j as DocOpenData) : { state: "error", status: r.status, message: "המסמך לא נפתח" };
    } catch { d = { state: "error", status: 0, message: "שגיאת רשת — המסמך לא נפתח" }; }
    setOpened({ key, data: d, busy: false });
  }, []);

  return <DocumentsView filter={filter} data={data} loading={loading} canOpen={canOpen} opened={opened} onGo={go} onRefresh={load} onOpen={open} onClose={() => setOpened(null)} />;
}

export type DocumentsViewProps = {
  filter: DocFilter; data: DocListData | null; loading: boolean; canOpen: boolean; opened: Opened | null
  onGo: (patch: Partial<DocFilter>) => void; onRefresh: () => void; onOpen: (source: "issued" | "supplier" | "expense", id: string) => void; onClose: () => void
};

const chip = { padding: "3px 10px", fontSize: 12 } as const;

function FilterChip({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <span className="badge" style={{ display: "inline-flex", gap: 6, alignItems: "center" }} data-doc-chip={label}>
      {label}
      <button type="button" onClick={onClear} aria-label={`הסרת הסינון ${label}`} style={{ display: "inline-flex" }}><X size={12} /></button>
    </span>
  );
}

// מה שבמסמך שנפתח — שורות קריאות (התווית והערך), כמו שהמסמך נראה; הנתונים כפי שנשמרו — מקופלים, לבדיקה.
type Row = [string, string];
const own = (m: Record<string, string>, k: unknown) => (typeof k === "string" && Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null);
const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
function issuedRows(d: Record<string, unknown>): Row[] {
  const p = (d.payload && typeof d.payload === "object" ? d.payload : {}) as Record<string, any>;
  const rows: Row[] = [];
  const put = (k: string, v: unknown) => { const t = typeof v === "number" ? String(v) : text(v); if (t) rows.push([k, t]); };
  // bloc 284: בבניין מנוהל — חברת הניהול מנפיקה בשם הנציגות
  put("מנפיק", p.issuer?.by === "company" && text(p.issuer?.company) ? `${p.issuer.company}${text(p.issuer.company_tax_id) ? ` (ח.פ. ${p.issuer.company_tax_id})` : ""}, בשם ${p.issuer?.name ?? "הנציגות"}` : p.issuer?.name);
  put("כתובת", p.issuer?.address);
  if (typeof d.kind === "string" && (d.kind.startsWith("work_order") || d.kind.startsWith("supplier_payment"))) {
    // הזמנת עבודה / אישור תשלום לספק (bloc 284)
    put("הספק", [text(p.supplier?.name), text(p.supplier?.tax_id) ? `ע.מ./ח.פ. ${p.supplier.tax_id}` : null].filter(Boolean).join(" · "));
    put("העבודה", p.for);
    put("פירוט", p.work?.description);
    if (typeof p.replaces?.number === "number") put("מחליפה את", `הזמנה #${p.replaces.number}`);
    if (typeof p.work_order?.number === "number") put("הזמנת עבודה", `#${p.work_order.number}`);
    if (d.kind === "supplier_payment") {
      put("אמצעי התשלום", own(METHOD_LABEL, p.method?.kind) ?? p.method?.kind);
      put("אסמכתה", p.method?.reference);
      put("שולם ב-", ilDate(text(d.received_on) ?? text(p.paid_on)));
    }
    if (typeof p.cancels?.number === "number") put("מבטל את", `${d.kind === "work_order_cancel" ? "הזמנה" : "אישור"} #${p.cancels.number}`);
    put("הסיבה", p.reason);
    if (p.late === true) put("הונפק", "באיחור (אחרי המסירה / התשלום)");
    if (typeof d.cancelled_by_number === "number") put("בוטל", `ביטול #${d.cancelled_by_number}${d.cancelled_at ? ` · ${ilDate(String(d.cancelled_at))}` : ""}`);
    return rows;
  }
  put(d.kind === "receipt" ? "התקבל מאת" : "המשלם", p.payer?.name);
  put("דירה", text(d.unit_label) ?? p.payer?.unit);
  put("עבור", p.for);
  if (d.kind === "receipt") {
    put("אמצעי התשלום", own(METHOD_LABEL, p.method?.kind) ?? p.method?.kind);
    put("אסמכתה", p.method?.reference);
    put("באמצעות", p.company);
    put("הכסף התקבל", ilDate(text(d.received_on)));
    put("אימות", [own(LEVEL_LABEL, p.level) ?? text(p.level), text(p.verified_by)].filter(Boolean).join(" · "));
  } else {
    if (typeof p.cancels?.number === "number") put("מבטל את", `קבלה #${p.cancels.number}`);
    put("הסיבה", p.reason);
    put("ביטל", p.verified_by);
  }
  put("הערה", p.note);
  if (typeof d.cancelled_by_number === "number") put("בוטלה", `ביטול #${d.cancelled_by_number}${d.cancelled_at ? ` · ${ilDate(String(d.cancelled_at))}` : ""}`);
  return rows;
}
function receivedRows(d: Record<string, unknown>): Row[] {
  const rows: Row[] = [];
  const put = (k: string, v: unknown) => { const t = text(v); if (t) rows.push([k, t]); };
  put("שם העסק", d.vendor);
  if (d.source === "expense") put("ההוצאה מ-", ilDate(text(d.spent_at)));
  if (d.source === "expense" && text(d.voided_at)) put("ההוצאה", `בוטלה ${ilDate(text(d.voided_at))}`);
  if (d.source === "expense" && !text(d.document_type)) put("פרטי החשבונית", "לא נרשמו");
  if (d.file === "legacy_link") put("הקובץ", "קבלה ישנה שנשמרה כקישור — אין קובץ שמור לפתוח");
  put("סוג המסמך", own(DOC_TYPE_LABEL, d.document_type) ?? d.document_type);
  put("מספר המסמך", d.number);
  put("התאריך שעל המסמך", ilDate(text(d.document_date)));
  put("מספר עוסק", d.business_id);
  put("מספר הקצאה", d.allocation_number);
  if (typeof d.amount_agorot === "number") put("סכום כולל", shekels(d.amount_agorot));
  put("צורף", [ilDate(text(d.created_at)), own(UPLOADER_LABEL, d.uploaded_role) ? `ע״י ${own(UPLOADER_LABEL, d.uploaded_role)}` : null].filter(Boolean).join(" "));
  return rows;
}

function OpenedPanel({ o, onClose }: { o: Opened; onClose: () => void }) {
  const d = o.data;
  return (
    <div className="card-sm" style={{ padding: "12px 14px", display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }} data-doc-opened={o.key}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <strong style={{ fontSize: 13 }}>{o.busy ? "פותחים…" : "המסמך המלא (הפתיחה נרשמה ביומן)"}</strong>
        <button type="button" className="btn btn-ghost" style={chip} onClick={onClose} data-doc-close="">סגירה</button>
      </div>
      {d?.state === "error" && <div role="alert" style={{ color: "var(--red)", fontSize: 13 }} data-doc-open-error="">{d.message}</div>}
      {d?.state === "not_found" && <div role="alert" style={{ color: "var(--red)", fontSize: 13 }}>המסמך לא נמצא.</div>}
      {d?.state === "missing" && <div role="alert" style={{ color: "var(--yellow)", fontSize: 13 }}>המסמכים יהיו זמינים אחרי עדכון המסד של bloc.</div>}
      {d?.state === "ok" && (
        <>
          {typeof d.url === "string" && (
            <a href={d.url} target="_blank" rel="noopener noreferrer" className="btn btn-primary" style={{ ...chip, alignSelf: "flex-start" }} data-doc-file="">
              <Eye size={13} />הקובץ (5 דקות)
            </a>
          )}
          <dl style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "6px 12px", margin: 0, fontSize: 13 }} data-doc-fields="">
            {(o.key.startsWith("issued:") ? issuedRows(d.document) : receivedRows(d.document)).map(([k, v]) => (
              <div key={k} style={{ display: "contents" }}>
                <dt style={{ color: "var(--text-3)" }}>{k}</dt>
                <dd style={{ margin: 0, fontWeight: 600, overflowWrap: "anywhere" }}>{v}</dd>
              </div>
            ))}
          </dl>
          <details style={{ fontSize: 12 }}>
            <summary style={{ cursor: "pointer", color: "var(--text-3)" }}>הנתונים כפי שנשמרו</summary>
            <pre dir="ltr" style={{ fontSize: 12, whiteSpace: "pre-wrap", wordBreak: "break-word", margin: "6px 0 0", color: "var(--text-2)", textAlign: "left" }} data-doc-json="">
              {JSON.stringify(d.document, null, 2)}
            </pre>
          </details>
        </>
      )}
    </div>
  );
}

function IssuedRow({ it, p }: { it: IssuedItem; p: DocumentsViewProps }) {
  const key = `issued:${it.id}`;
  return (
    <li className="card" style={{ padding: "12px 14px", display: "flex", flexDirection: "column", gap: 6 }} data-doc-issued={it.id}>
      <div style={{ display: "flex", gap: 10, alignItems: "baseline", flexWrap: "wrap" }}>
        <strong style={{ fontSize: 15 }}>{`${KIND_LABEL[it.kind]} #${it.number}`}</strong>
        <span style={{ fontSize: 15, fontWeight: 700 }} dir="ltr">{`${isCancelKind(it.kind) ? "−" : ""}${shekels(it.amount_agorot)}`}</span>
        {it.cancelled && <span className="badge badge-red" data-doc-cancelled="">בוטלה</span>}
        {it.late && <span className="badge" data-doc-late="">הונפקה באיחור</span>}
        {it.cancels_number !== null && <span style={{ fontSize: 12, color: "var(--text-3)" }}>{`מבטל את #${it.cancels_number}`}</span>}
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", fontSize: 12, color: "var(--text-3)", alignItems: "center" }}>
        <button type="button" onClick={() => p.onGo({ building: it.building.id })} style={{ color: "var(--text-2)" }} data-doc-building={it.building.id}>
          {`${it.building.name?.trim() || "בניין"}${it.building.city ? ` · ${it.building.city}` : ""}`}
        </button>
        {it.company && <><span aria-hidden>·</span><button type="button" onClick={() => p.onGo({ company: it.company!.id })} style={{ color: "var(--text-2)" }} data-doc-company="">{it.company.name ?? "חברת ניהול"}</button></>}
        {it.unit_label && <><span aria-hidden>·</span><span>{`דירה ${it.unit_label}`}</span></>}
        <span aria-hidden>·</span><span>{`הונפקה ${ilDate(it.issued_at)}`}</span>
        {it.received_on && <><span aria-hidden>·</span><span>{`התקבל ${ilDate(it.received_on)}`}</span></>}
        {it.method && <><span aria-hidden>·</span><span>{METHOD_LABEL[it.method] ?? it.method}</span></>}
        {it.level && <><span aria-hidden>·</span><span>{LEVEL_LABEL[it.level] ?? it.level}</span></>}
        <span aria-hidden>·</span><span dir="ltr" data-doc-code="">{formatCode(it.verify_code)}</span>
      </div>
      {p.canOpen && (p.opened?.key === key ? <OpenedPanel o={p.opened} onClose={p.onClose} /> : (
        <button type="button" className="btn btn-ghost" style={{ ...chip, alignSelf: "flex-start" }} onClick={() => p.onOpen("issued", it.id)} data-doc-open="">פתיחה (נרשמת ביומן)</button>
      ))}
    </li>
  );
}

function ReceivedRow({ it, p }: { it: ReceivedItem; p: DocumentsViewProps }) {
  const key = `${it.source}:${it.id}`;
  return (
    <li className="card" style={{ padding: "12px 14px", display: "flex", flexDirection: "column", gap: 6, background: it.allocation_missing ? "var(--yellow-soft)" : undefined, borderColor: it.allocation_missing ? "var(--yellow-line)" : undefined }} data-doc-received={it.id}>
      <div style={{ display: "flex", gap: 10, alignItems: "baseline", flexWrap: "wrap" }}>
        <strong style={{ fontSize: 15 }}>{`${own(DOC_TYPE_LABEL, it.document_type) ?? (it.source === "expense" ? "קבלה של הוצאה" : "מסמך")}${it.number ? ` ${it.number}` : ""}`}</strong>
        {it.source === "expense" && !it.document_type && <span className="badge" data-doc-no-details="">בלי הפרטים שעל החשבונית</span>}
        {it.amount_agorot !== null && <span style={{ fontSize: 15, fontWeight: 700 }} dir="ltr">{shekels(it.amount_agorot)}</span>}
        {it.allocation_missing && <span className="badge badge-yellow" data-doc-no-allocation="">בלי מספר הקצאה</span>}
        {it.has_allocation && <span className="badge" data-doc-allocation="">יש מספר הקצאה</span>}
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", fontSize: 12, color: "var(--text-3)", alignItems: "center" }}>
        <span>{SOURCE_LABEL[it.source]}</span>
        {it.supplier
          ? <><span aria-hidden>·</span><button type="button" onClick={() => p.onGo({ supplier: it.supplier!.id })} style={{ color: "var(--text-2)" }} data-doc-supplier={it.supplier.id}>{it.supplier.name ?? "ספק"}</button></>
          : it.vendor ? <><span aria-hidden>·</span><span>{it.vendor}</span></> : null}
        {it.business_id_masked && <><span aria-hidden>·</span><span dir="ltr">{`ע.מ ${it.business_id_masked}`}</span></>}
        <span aria-hidden>·</span>
        <button type="button" onClick={() => p.onGo({ building: it.building.id })} style={{ color: "var(--text-2)" }} data-doc-building={it.building.id}>
          {`${it.building.name?.trim() || "בניין"}${it.building.city ? ` · ${it.building.city}` : ""}`}
        </button>
        {it.company && <><span aria-hidden>·</span><button type="button" onClick={() => p.onGo({ company: it.company!.id })} style={{ color: "var(--text-2)" }}>{it.company.name ?? "חברת ניהול"}</button></>}
        {it.document_date && <><span aria-hidden>·</span><span>{`על המסמך ${ilDate(it.document_date)}`}</span></>}
        <span aria-hidden>·</span><span>{`צורף ${ilDate(it.created_at)} ע״י ${UPLOADER_LABEL[it.uploaded_role] ?? "משתמש"}`}</span>
      </div>
      {p.canOpen && (p.opened?.key === key ? <OpenedPanel o={p.opened} onClose={p.onClose} /> : (
        <button type="button" className="btn btn-ghost" style={{ ...chip, alignSelf: "flex-start" }} onClick={() => p.onOpen(it.source, it.id)} data-doc-open="">פתיחה והקובץ (נרשמת ביומן)</button>
      ))}
    </li>
  );
}

/** המסך — pure (הבדיקות מציירות אותו בשרת עם הצורה ש-/api/documents מחזיר). */
export function DocumentsView(p: DocumentsViewProps) {
  const { filter: f, data, loading } = p;
  const [num, setNum] = useState(f.number !== null ? String(f.number) : "");
  const [code, setCode] = useState(f.code ?? "");
  const [codeError, setCodeError] = useState<string | null>(null);
  const issued = f.tab === "issued";
  const ok = data && data.state === "ok" && data.tab === f.tab ? data : null;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, maxWidth: 1000 }} data-docs="" data-docs-tab={f.tab}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, letterSpacing: "-.03em", display: "flex", alignItems: "center", gap: 8 }}><FileText size={20} />מסמכים</h1>
          <p style={{ fontSize: 13, color: "var(--text-3)", marginTop: 4 }}>
            הקבלות שהוועדים נתנו לדיירים, והחשבוניות שעסקים נתנו לבניינים. ברשימה — בלי שמות של אנשים; פתיחה של מסמך מלא נרשמת ביומן.
          </p>
        </div>
        <button type="button" className="btn btn-ghost" onClick={p.onRefresh} disabled={loading} data-docs-refresh=""><RefreshCw size={14} />{loading ? "טוען…" : "רענון"}</button>
      </div>

      <div role="tablist" aria-label="סוג המסמכים" style={{ display: "flex", gap: 6 }}>
        <button type="button" role="tab" aria-selected={issued} className={`btn ${issued ? "btn-primary" : "btn-ghost"}`} onClick={() => p.onGo({ tab: "issued" })} data-docs-tab-issued="">קבלות של ועדים</button>
        <button type="button" role="tab" aria-selected={!issued} className={`btn ${!issued ? "btn-primary" : "btn-ghost"}`} onClick={() => p.onGo({ tab: "received" })} data-docs-tab-received="">חשבוניות שהתקבלו</button>
      </div>

      <div className="card" style={{ padding: "12px 14px", display: "flex", flexDirection: "column", gap: 10 }} data-docs-filters="">
        {issued ? (<>
          <form style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }} onSubmit={(e) => {
            e.preventDefault();
            const n = Number(num);
            const typed = code.trim();
            const c = typed ? normalizeCode(typed) : null;
            if (typed && !c) { setCodeError("קוד אימות: 10 תווים, בלי 0, O, 1 ו-I (כמו שמודפס על הקבלה)."); return; }
            setCodeError(null);
            p.onGo({ number: num && Number.isInteger(n) && n > 0 ? n : null, code: c });
          }}>
            <input className="input" value={num} onChange={(e) => setNum(e.target.value.replace(/\D/g, "").slice(0, 9))} placeholder="מספר מסמך" aria-label="מספר מסמך" style={{ width: 120 }} inputMode="numeric" data-docs-number="" />
            <input className="input" value={code} onChange={(e) => setCode(e.target.value.slice(0, 14))} placeholder="קוד אימות" aria-label="קוד אימות" dir="ltr" style={{ width: 150 }} data-docs-code="" />
            <button type="submit" className="btn btn-primary" style={{ padding: "6px 12px" }} data-docs-search=""><Search size={14} />חיפוש</button>
            <select className="input" value={f.kind ?? ""} onChange={(e) => p.onGo({ kind: (e.target.value || null) as DocFilter["kind"] })} aria-label="סוג" data-docs-kind="">
              <option value="">כל הסוגים</option>
              {ISSUED_KINDS.map((k) => <option key={k} value={k}>{KIND_FILTER_LABEL[k]}</option>)}
            </select>
            <select className="input" value={f.status} onChange={(e) => p.onGo({ status: e.target.value as DocFilter["status"] })} aria-label="מצב" data-docs-status="">
              <option value="all">בתוקף ובוטלו</option><option value="valid">בתוקף</option><option value="cancelled">בוטלו</option>
            </select>
          </form>
          {codeError && <p role="alert" style={{ color: "var(--red)", fontSize: 13, margin: 0 }} data-docs-code-error="">{codeError}</p>}
        </>) : (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <select className="input" value={f.source ?? ""} onChange={(e) => p.onGo({ source: (e.target.value || null) as DocFilter["source"] })} aria-label="מאיפה" data-docs-source="">
              <option value="">ספקים והוצאות</option><option value="supplier">ספק צירף לתשלום</option><option value="expense">ועד צירף להוצאה</option>
            </select>
            <select className="input" value={f.type ?? ""} onChange={(e) => p.onGo({ type: e.target.value || null })} aria-label="סוג המסמך" data-docs-type="">
              <option value="">כל הסוגים</option>
              {Object.entries(DOC_TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <label style={{ display: "inline-flex", gap: 6, alignItems: "center", fontSize: 13 }}>
              <input type="checkbox" checked={f.noAllocation} onChange={(e) => p.onGo({ noAllocation: e.target.checked })} data-docs-noalloc="" />
              רק בלי מספר הקצאה
            </label>
          </div>
        )}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", fontSize: 13 }}>
          <label>מ-<input type="date" className="input" value={f.from ?? ""} onChange={(e) => p.onGo({ from: e.target.value || null })} data-docs-from="" /></label>
          <label>עד <input type="date" className="input" value={f.to ?? ""} onChange={(e) => p.onGo({ to: e.target.value || null })} data-docs-to="" /></label>
          {f.building && <FilterChip label="בניין אחד" onClear={() => p.onGo({ building: null })} />}
          {f.company && <FilterChip label="חברת ניהול אחת" onClear={() => p.onGo({ company: null })} />}
          {f.supplier && !issued && <FilterChip label="ספק אחד" onClear={() => p.onGo({ supplier: null })} />}
          {(f.number !== null || f.code) && issued && <FilterChip label="מספר / קוד" onClear={() => { setNum(""); setCode(""); p.onGo({ number: null, code: null }); }} />}
        </div>
      </div>

      {ok?.tab === "issued" && ok.failures7d !== null && ok.failures7d > 0 && (
        <div role="status" className="card-sm" style={{ padding: "8px 12px", fontSize: 13, color: "var(--yellow)", display: "flex", gap: 6, alignItems: "center" }} data-docs-failures="">
          <AlertTriangle size={14} />{`${ok.failures7d} כשלי הנפקה ב-7 הימים האחרונים. הבדיקה הלילית מנפיקה מה שחסר; אם זה חוזר — לבדוק את document_issue_failures.`}
        </div>
      )}

      {!data || (loading && !ok) ? <p style={{ color: "var(--text-3)", fontSize: 14 }} data-docs-loading="">טוען…</p>
        : data.state === "missing" ? <p role="status" style={{ color: "var(--yellow)", fontSize: 14 }} data-docs-missing="">המסמכים יהיו זמינים אחרי עדכון המסד של bloc (SQL 264).</p>
        : data.state === "error" ? <p role="alert" style={{ color: "var(--red)", fontSize: 14 }} data-docs-error="">{data.message}</p>
        : !ok ? <p style={{ color: "var(--text-3)", fontSize: 14 }}>טוען…</p>
        : ok.items.length === 0 ? <p style={{ color: "var(--text-3)", fontSize: 14 }} data-docs-empty="">אין מסמכים בסינון הזה.</p>
        : (
          <>
            <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: 10 }} data-docs-list="">
              {ok.tab === "issued"
                ? ok.items.map((it) => <IssuedRow key={it.id} it={it} p={p} />)
                : ok.items.map((it) => <ReceivedRow key={`${it.source}:${it.id}`} it={it} p={p} />)}
            </ul>
            {ok.truncated && <p style={{ fontSize: 12, color: "var(--text-3)", textAlign: "center" }} data-docs-truncated="">מוצגים 200 האחרונים. צמצמו לפי בניין, תאריכים או מספר.</p>}
          </>
        )}
      <p style={{ fontSize: 12, color: "var(--text-3)" }}>
        bloc לא מנפיקה מסמכי מס: הקבלה של ועד בית אינה מסמך מס, וחשבונית מס מנפיק העסק עצמו. <Link href="/logs" style={{ color: "var(--text-2)" }}>יומן הפעולות</Link>
      </p>
    </div>
  );
}
