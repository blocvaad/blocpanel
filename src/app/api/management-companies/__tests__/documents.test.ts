// bloc ENTRY-2 — /api/management-companies/documents (שלב 11; החלטות 1281–1286).
//   GET: management.approve; המסמכים, הבקשות והמוכנות (אותו חישוב כמו ב-bloc), קישור חתום של 5 דקות רק לקובץ שעוד קיים, canException;
//        לפני SQL 298 — 503, לא רשימה ריקה.
//   POST: נחתם ונשלח ל-bloc עם איש הצוות; יומן הפאנל אחרי הצלחה; bloc לא ענה — נרשם שלא ידוע; הפאנל לא כותב ל-DB.
import { describe, it, expect, beforeEach, vi } from "vitest";

let guardResult: any;
const calls: any[] = [];
const audits: any[] = [];
const signs: Array<{ bucket: string; paths: string[]; ttl: number }> = [];
let blocAnswer: any;
let tables: Record<string, { data: any; error: any }>;

vi.mock("@/lib/guard", () => ({ guard: async (opts: any) => (typeof guardResult === "function" ? guardResult(opts) : guardResult) }));
vi.mock("@/lib/auth", () => ({ auditLog: async (...a: any[]) => { audits.push(a); } }));
vi.mock("@/lib/blocApi", () => ({ callBloc: async (path: string, payload: any) => { calls.push({ path, payload }); return blocAnswer; } }));
vi.mock("@/lib/supabase", () => ({
  adminClient: {
    from: (table: string) => {
      const chain: any = {
        select: () => chain, eq: () => chain, order: () => chain, limit: () => chain,
        maybeSingle: async () => tables[table] ?? { data: null, error: null },
        then: (resolve: any) => resolve(tables[table] ?? { data: [], error: null }),
        update: () => { throw new Error("the panel must not write here"); },
        insert: () => { throw new Error("the panel must not write here"); },
      };
      return chain;
    },
    storage: { from: (bucket: string) => ({ createSignedUrls: async (paths: string[], ttl: number) => {
      signs.push({ bucket, paths, ttl });
      return { data: paths.map((p) => ({ path: p, signedUrl: `https://s.test/${p}?t=${ttl}`, error: null })), error: null };
    } }) },
  },
}));

let GET: any, POST: any;
const ADMIN = { id: "5b1f0a3c-8d2e-4f6a-9b7c-1e2d3f4a5b6c", email: "ops@bloc.co.il", role: "admin" };
const C = "11111111-1111-4111-8111-111111111111";
const D1 = "21111111-1111-4111-8111-111111111111";
const D2 = "22111111-1111-4111-8111-111111111111";
const getReq = (q: string) => new Request(`https://panel.blocvaad.co.il/api/management-companies/documents${q}`);
const req = (body: any): any => ({ json: async () => body, headers: { get: (h: string) => (h === "x-forwarded-for" ? "1.2.3.4" : null) } });
const doc = (o: any) => ({ id: D1, kind: "incorporation", bucket: "company-docs", path: `${C}/${"a".repeat(32)}.pdf`, content_type: "application/pdf", size_bytes: 1000,
  status: "pending", review_note: null, reviewed_by_email: null, reviewed_at: null, withdrawn_at: null, file_removed_at: null, created_at: "2026-12-10T10:00:00.000Z", ...o });

beforeEach(async () => {
  ({ GET, POST } = await import("../documents/route"));
  guardResult = { ok: true, session: ADMIN };
  calls.length = 0; audits.length = 0; signs.length = 0;
  blocAnswer = { ok: true, status: 200, data: { ok: true, company_id: C, notified: true, email: "sent", readiness: { ready: false } } };
  tables = {
    management_companies: { data: { id: C, name: "אלון ניהול", status: "pending_approval", tax_id: "515555555" }, error: null },
    management_company_documents: { data: [doc({}), doc({ id: D2, kind: "signatory", status: "approved", reviewed_at: "r", reviewed_by_email: "a@bloc.co.il", path: `${C}/${"b".repeat(32)}.jpg`, content_type: "image/jpeg" }),
      doc({ id: "w", kind: "insurance", status: "withdrawn", withdrawn_at: "w", path: `${C}/${"c".repeat(32)}.pdf` }),
      doc({ id: "gone", kind: "insurance", status: "rejected", review_note: "ישן", reviewed_at: "r", reviewed_by_email: "a@bloc.co.il", file_removed_at: "x", path: `${C}/${"d".repeat(32)}.pdf` })], error: null },
    management_company_doc_requests: { data: [{ id: "r1", kind: "insurance", note: "בתוקף", status: "open", requested_at: "2026-12-10T09:00:00.000Z", requested_by_email: "ops@bloc.co.il" }], error: null },
  };
});

describe("GET — the documents of one company", () => {
  it("needs management.approve, and a valid id", async () => {
    let asked: any;
    guardResult = (o: any) => { asked = o; return { ok: false, response: new Response(null, { status: 403 }) }; };
    expect((await GET(getReq(`?company=${C}`))).status).toBe(403);
    expect(asked).toEqual({ permission: "management.approve" });
    guardResult = { ok: true, session: ADMIN };
    expect((await GET(getReq("?company=x"))).status).toBe(400);
  });
  it("the lines and readiness like bloc; links of 5 minutes only for files that still exist; no withdrawn; canException for an admin false", async () => {
    const j = await (await GET(getReq(`?company=${C}`))).json();
    expect(j.items.map((i: any) => [i.kind, i.state, i.required])).toEqual([["incorporation", "pending", true], ["signatory", "approved", true], ["insurance", "rejected", true]]);
    expect(j.readiness).toEqual({ ready: false, missing: ["תעודת התאגדות או נסח חברה", "אישור ביטוח אחריות מקצועית"], approved: 1, required: 3 });
    expect(signs).toEqual([{ bucket: "company-docs", paths: [`${C}/${"a".repeat(32)}.pdf`, `${C}/${"b".repeat(32)}.jpg`], ttl: 300 }]);
    expect(j.docs.map((d: any) => [d.id, d.url ? "link" : null])).toEqual([[D1, "link"], [D2, "link"], ["gone", null]]);
    expect(j.docs[1].reviewed_by_email).toBe("a@bloc.co.il");
    expect(JSON.stringify(j.docs)).not.toContain('"path"');
    expect(j.requests).toEqual([{ id: "r1", kind: "insurance", note: "בתוקף", status: "open", requested_at: "2026-12-10T09:00:00.000Z", requested_by_email: "ops@bloc.co.il" }]);
    expect(j.canException).toBe(false);
    expect(j.open).toBe(true);
  });
  it("a superadmin may approve in exception", async () => {
    guardResult = { ok: true, session: { ...ADMIN, role: "superadmin" } };
    expect((await (await GET(getReq(`?company=${C}`))).json()).canException).toBe(true);
  });
  it("before SQL 298: 503 with what to run (not an empty list); the company gone: 404", async () => {
    tables.management_company_documents = { data: null, error: { code: "42P01", message: "relation does not exist" } };
    const r = await GET(getReq(`?company=${C}`));
    expect(r.status).toBe(503);
    expect((await r.json()).code).toBe("SQL_MISSING");
    tables.management_company_documents = { data: [], error: null };
    tables.management_companies = { data: null, error: null };
    expect((await GET(getReq(`?company=${C}`))).status).toBe(404);
  });
});

describe("POST — to bloc, signed", () => {
  it("needs management.approve too (a viewer cannot review or request); nothing reaches bloc without it", async () => {
    let asked: any;
    guardResult = (o: any) => { asked = o; return { ok: false, response: new Response(null, { status: 403 }) }; };
    expect((await POST(req({ action: "review", company_id: C, doc_id: D1, decision: "approve" }))).status).toBe(403);
    expect(asked).toEqual({ permission: "management.approve" });
    expect(calls).toEqual([]);
  });
  it("review: the actor goes with it; the panel log after success, with what went out", async () => {
    const r = await POST(req({ action: "review", company_id: C, doc_id: D1, decision: "reject", note: "הצילום מטושטש" }));
    expect(r.status).toBe(200);
    expect(calls).toEqual([{ path: "/api/internal/management-company-documents", payload: {
      action: "review", company_id: C, doc_id: D1, decision: "reject", note: "הצילום מטושטש", actor: { id: ADMIN.id, email: ADMIN.email, role: "admin" } } }]);
    expect(audits[0].slice(1, 5)).toEqual(["MANAGEMENT_DOC_REJECT", "management_company", C, { doc_id: D1, decision: "reject", note: "הצילום מטושטש", notified: true, email: "sent" }]);
  });
  it("request and cancel: their own log lines; an unknown kind: 400 before bloc", async () => {
    await POST(req({ action: "request", company_id: C, kind: "other", note: "ייפוי כוח" }));
    await POST(req({ action: "cancel_request", company_id: C, request_id: D2 }));
    expect(audits.map((a) => a[1])).toEqual(["MANAGEMENT_DOC_REQUEST", "MANAGEMENT_DOC_REQUEST_CANCEL"]);
    const bad = await POST(req({ action: "request", company_id: C, kind: "passport" }));
    expect(bad.status).toBe(400);
    expect(calls).toHaveLength(2);
  });
  it("bloc refuses: its status and words, no log; bloc did not answer: logged as unknown", async () => {
    blocAnswer = { ok: false, status: 409, code: "LOCKED", error: "אחרי ההחלטה על החברה אי אפשר לשנות את המסמכים." };
    let r = await POST(req({ action: "review", company_id: C, doc_id: D1, decision: "approve" }));
    expect(r.status).toBe(409);
    expect(await r.json()).toEqual({ error: "אחרי ההחלטה על החברה אי אפשר לשנות את המסמכים.", code: "LOCKED" });
    expect(audits).toHaveLength(0);
    blocAnswer = { ok: false, status: 504, code: "TIMEOUT", error: "bloc לא ענה" };
    r = await POST(req({ action: "review", company_id: C, doc_id: D1, decision: "approve" }));
    expect(audits[0][1]).toBe("MANAGEMENT_DOC_UNKNOWN");
  });
});
