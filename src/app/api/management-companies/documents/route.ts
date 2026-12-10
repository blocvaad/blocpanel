// src/app/api/management-companies/documents/route.ts — bloc ENTRY-2 (שלב 11; החלטות 1281–1286): המסמכים של חברת ניהול לפני האישור.
//
// GET ?company=<id> — מה חובה (לפי סוג העסק), מה הועלה ובאיזה מצב, הבקשות הפתוחות, האם אפשר לאשר (readiness), וקישור חתום לכל קובץ
//   שעוד קיים (5 דקות, דרך bloc — panel-db, PANEL_BUCKETS). הקריאה דרך bloc (בלי מפתח למסד). לפני SQL 298 — 503, לא רשימה ריקה.
// POST — אישור / "לא אושר" (עם סיבה לבעלים) / בקשת מסמך / ביטול בקשה: נחתם ונשלח ל-bloc (/api/internal/management-company-documents),
//   שבודק שוב, כותב, ושולח לבעלים הודעה ומייל ("לא אושר" ובקשה). כל פעולה גם ביומן הפאנל. bloc לא ענה בזמן — נרשם שלא ידוע.
// הרשאה: management.approve (admin, סופר-אדמין) — את הקבצים עצמם רואה רק מי שמחליט על חברות. canException — האם המשתמש יכול לאשר
// בחריגה (management.exception, סופר-אדמין בלבד).
import { NextResponse } from "next/server";
import { z } from "zod";
import { guard } from "@/lib/guard";
import { auditLog } from "@/lib/auth";
import { adminClient } from "@/lib/supabase";
import { callBloc } from "@/lib/blocApi";
import { can } from "@/lib/permissions";
import { parseBody } from "@/lib/validation";
import { businessKind } from "@/lib/companies";
import {
  COMPANY_DOC_BUCKET, COMPANY_DOC_KINDS, COMPANY_DOC_NOTE_MAX, docItems, docsOpen, readiness, toDocView,
  type CompanyDocKind, type CompanyDocRow, type DocRequestRow,
} from "@/lib/companyDocuments";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LINK_SECONDS = 300;
const NO_STORE = { "Cache-Control": "no-store" };
const missingTable = (e: unknown) => ["42P01", "PGRST205", "42703", "PGRST204"].includes(String((e as { code?: string } | null)?.code ?? ""));

type DocRow = CompanyDocRow & { bucket: string; path: string; reviewed_by_email: string | null };
type ReqRow = DocRequestRow & { requested_by_email: string; closed_at: string | null; closed_by_email: string | null };

export async function GET(req: Request) {
  const g = await guard({ permission: "management.approve" });
  if (!g.ok) return g.response;
  const id = new URL(req.url).searchParams.get("company");
  if (!id || !UUID.test(id)) return NextResponse.json({ error: "מזהה לא תקין" }, { status: 400 });

  const [c, d, r] = await Promise.all([
    (adminClient as any).from("management_companies").select("id, name, status, tax_id").eq("id", id).maybeSingle(),
    (adminClient as any).from("management_company_documents")
      .select("id, kind, bucket, path, content_type, size_bytes, status, review_note, reviewed_by_email, reviewed_at, withdrawn_at, file_removed_at, created_at")
      .eq("company_id", id).order("created_at", { ascending: false }).limit(200),
    (adminClient as any).from("management_company_doc_requests")
      .select("id, kind, note, status, requested_at, requested_by_email, closed_at, closed_by_email")
      .eq("company_id", id).order("requested_at", { ascending: false }).limit(100),
  ]);
  if (c.error || d.error || r.error) {
    if (missingTable(d.error) || missingTable(r.error)) {
      return NextResponse.json({ error: "המסמכים יהיו זמינים אחרי עדכון המסד של bloc (SQL 298).", code: "SQL_MISSING" }, { status: 503 });
    }
    console.error("[management-companies documents GET]", (c.error ?? d.error ?? r.error)?.code ?? "error");
    return NextResponse.json({ error: "טעינת המסמכים נכשלה. נסו שוב." }, { status: 500 });
  }
  if (!c.data) return NextResponse.json({ error: "החברה לא נמצאה" }, { status: 404 });

  const docs = (d.data ?? []) as DocRow[];
  const requests = (r.data ?? []) as ReqRow[];
  const items = docItems(businessKind(c.data.tax_id), docs, requests);

  // קישור לצפייה רק לקובץ שעוד קיים (לא בוטל, לא נמחק בניקוי). כשל בחתימה — בלי קישור (המסמך עדיין מופיע).
  const withFile = docs.filter((x) => x.status !== "withdrawn" && !x.file_removed_at && x.bucket === COMPANY_DOC_BUCKET && x.path);
  const urls: Record<string, string> = {};
  if (withFile.length) {
    try {
      const { data: signed } = await adminClient.storage.from(COMPANY_DOC_BUCKET).createSignedUrls(withFile.map((x) => x.path), LINK_SECONDS);
      for (const s of signed ?? []) if (s.path && s.signedUrl && !s.error) urls[s.path] = s.signedUrl;
    } catch { /* בלי קישורים */ }
  }

  return NextResponse.json({
    company: { id: c.data.id, name: c.data.name, status: c.data.status },
    open: docsOpen(c.data.status),
    items,
    readiness: readiness(items),
    docs: docs.filter((x) => x.status !== "withdrawn").map((x) => ({ ...toDocView(x), reviewed_by_email: x.reviewed_by_email, url: urls[x.path] ?? null })),
    requests: requests.map((q) => ({ id: q.id, kind: q.kind, note: q.note, status: q.status, requested_at: q.requested_at, requested_by_email: q.requested_by_email })),
    canException: can(g.session.role, "management.exception"),
  }, { headers: NO_STORE });
}

const Id = z.string().uuid();
const Kind = z.enum(COMPANY_DOC_KINDS as unknown as [CompanyDocKind, ...CompanyDocKind[]]);
const Note = z.string().trim().max(COMPANY_DOC_NOTE_MAX, `עד ${COMPANY_DOC_NOTE_MAX} תווים`).optional().nullable();
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("review"), company_id: Id, doc_id: Id, decision: z.enum(["approve", "reject"]), note: Note }).strict(),
  z.object({ action: z.literal("request"), company_id: Id, kind: Kind, note: Note }).strict(),
  z.object({ action: z.literal("cancel_request"), company_id: Id, request_id: Id }).strict(),
]);
type Action = z.infer<typeof Body>;

const auditOf = (b: Action): string =>
  b.action === "review" ? (b.decision === "approve" ? "MANAGEMENT_DOC_APPROVE" : "MANAGEMENT_DOC_REJECT")
    : b.action === "request" ? "MANAGEMENT_DOC_REQUEST" : "MANAGEMENT_DOC_REQUEST_CANCEL";
const detailsOf = (b: Action): Record<string, unknown> =>
  b.action === "review" ? { doc_id: b.doc_id, decision: b.decision, ...(b.note ? { note: b.note } : {}) }
    : b.action === "request" ? { kind: b.kind, ...(b.note ? { note: b.note } : {}) } : { request_id: b.request_id };
const firstIp = (h: string | null) => (h ? h.split(",")[0]?.trim() || undefined : undefined);

export async function POST(req: Request) {
  const g = await guard({ permission: "management.approve" });
  if (!g.ok) return g.response;
  const s = g.session;
  const p = await parseBody(req, Body);
  if (!p.ok) return p.response;
  const body = p.data;
  const ip = firstIp(req.headers.get("x-forwarded-for"));

  const r = await callBloc("/api/internal/management-company-documents", { ...body, actor: { id: s.id, email: s.email, role: s.role } });
  if (!r.ok) {
    if (r.code === "TIMEOUT" || r.code === "NETWORK") {
      await auditLog(s, "MANAGEMENT_DOC_UNKNOWN", "management_company", body.company_id, { action: body.action, ...detailsOf(body), error: r.code }, ip);
    }
    return NextResponse.json({ error: r.error, code: r.code }, { status: r.status });
  }
  await auditLog(s, auditOf(body), "management_company", body.company_id, {
    ...detailsOf(body), notified: r.data.notified ?? null, email: r.data.email ?? null,
  }, ip);
  return NextResponse.json({ ok: true, ...r.data }, { headers: NO_STORE });
}
