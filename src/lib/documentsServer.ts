// src/lib/documentsServer.ts — bloc LAUNCH-3a (שלב 11, החלטות 782, 786): הקריאות של מסך "מסמכים" (שרת בלבד) — דרך bloc החתום
// (/api/internal/documents), עם איש הצוות (actor) שבודקים שם שוב. לפני SQL 264 — "missing"; כשל — "error" עם המשפט שהצוות רואה (אף
// פעם לא "אין מסמכים"). מסמך שנפתח — שורה גם ביומן הפאנל (DOCUMENT_VIEW / RECEIVED_DOCUMENT_VIEW), נוסף על היומן של bloc.
import { callBloc } from "@/lib/blocApi";
import { actorOf } from "@/lib/moneyActions";
import { auditLog, type PanelAdmin } from "@/lib/auth";
import {
  DOCS_BAD_SHAPE_TEXT, docFailure, docListBody, parseIssuedList, parseReceivedList,
  type DocFilter, type IssuedItem, type ReceivedItem, type ReceivedSource,
} from "@/lib/documents";

type Call = typeof callBloc;
export type DocListData =
  | { state: "ok"; tab: "issued"; items: IssuedItem[]; truncated: boolean; failures7d: number | null }
  | { state: "ok"; tab: "received"; items: ReceivedItem[]; truncated: boolean }
  | { state: "missing" }
  | { state: "error"; message: string };

export async function loadDocuments(session: PanelAdmin, f: DocFilter, call: Call = callBloc): Promise<DocListData> {
  const r = await call("/api/internal/documents", { actor: actorOf(session), ...docListBody(f) });
  if (!r.ok) {
    if (r.code === "sql_missing") return { state: "missing" };
    return { state: "error", message: docFailure(r, "read").error };
  }
  if (f.tab === "issued") {
    const l = parseIssuedList(r.data);
    return l ? { state: "ok", tab: "issued", ...l } : { state: "error", message: DOCS_BAD_SHAPE_TEXT };
  }
  const l = parseReceivedList(r.data);
  return l ? { state: "ok", tab: "received", ...l } : { state: "error", message: DOCS_BAD_SHAPE_TEXT };
}

export type DocOpenData =
  | { state: "ok"; document: Record<string, unknown>; building?: unknown; company?: unknown; url?: string | null }
  | { state: "not_found" }
  | { state: "missing" }
  | { state: "error"; status: number; message: string };

/** פתיחה: "issued" — קבלה / ביטול; "supplier" / "expense" — חשבונית שהתקבלה (עם קישור לקובץ). */
export async function openDocument(session: PanelAdmin, p: { source: "issued" | ReceivedSource; id: string; ip?: string },
  o: { call?: Call; log?: typeof auditLog } = {}): Promise<DocOpenData> {
  const body = p.source === "issued"
    ? { actor: actorOf(session), action: "one", id: p.id }
    : { actor: actorOf(session), action: "received_one", source: p.source, id: p.id };
  const r = await (o.call ?? callBloc)("/api/internal/documents", body);
  if (!r.ok) {
    if (r.status === 404 && r.code === "not_found") return { state: "not_found" };
    if (r.code === "sql_missing") return { state: "missing" };
    const f = docFailure(r, "open");
    return { state: "error", status: f.status, message: f.error };
  }
  const d = r.data as Record<string, unknown>;
  const doc = d && typeof d.document === "object" && d.document ? (d.document as Record<string, unknown>) : null;
  if (d?.ok !== true || !doc) return { state: "error", status: 502, message: DOCS_BAD_SHAPE_TEXT };
  await (o.log ?? auditLog)(session, p.source === "issued" ? "DOCUMENT_VIEW" : "RECEIVED_DOCUMENT_VIEW", p.source === "issued" ? "issued_document" : `${p.source}_document`, p.id,
    { source: p.source, kind: doc.kind ?? doc.document_type ?? null, number: doc.number ?? null }, p.ip);
  return p.source === "issued"
    ? { state: "ok", document: doc, building: d.building, company: d.company }
    : { state: "ok", document: doc, url: typeof d.url === "string" ? d.url : null };
}
