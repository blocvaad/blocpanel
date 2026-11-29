// bloc LAUNCH-3a (שלב 11, החלטות 778–786): "מסמכים" בפאנל — דרך bloc החתום בלבד.
//   • הרשימה: documents.read; הסינון מהכתובת ל-bloc; no-store; לפני SQL 264 — 503; כשל — 502 עם המשפט (לא "אין מסמכים").
//   • פתיחה: documents.open; POST; ביומן הפאנל רק כש-bloc נתן את המסמך; מזהה / מקור לא תקינים — 400 לפני bloc.
//   • הבדיקה של מה ש-bloc מחזיר: שורה בלי בניין / סוג לא מוכר — נזרקת.
import { describe, it, expect, beforeEach, vi } from "vitest";

let guardResult: any;
let guardArgs: any[] = [];
const calls: Array<{ path: string; payload: any }> = [];
const audits: any[][] = [];
let blocAnswer: any;

vi.mock("@/lib/guard", () => ({ guard: async (...a: any[]) => { guardArgs = a; return guardResult; } }));
vi.mock("@/lib/auth", () => ({ auditLog: async (...a: any[]) => { audits.push(a); } }));
vi.mock("@/lib/blocApi", () => ({ callBloc: async (path: string, payload: any) => { calls.push({ path, payload }); return blocAnswer; } }));
vi.mock("@/lib/supabase", () => ({ adminClient: { from: () => { throw new Error("no direct db"); } } }));

import { GET } from "../route";
import { POST as ONE } from "../one/route";

const B1 = "c0f1cb42-8e52-4a4e-a8d7-5563c10d6a2e";
const D1 = "1d000000-0000-4000-8000-000000000001";
const req = (body: any): any => ({ json: async () => body, headers: { get: () => "1.2.3.4, 5.6.7.8" } });
const getReq = (qs: string): any => ({ nextUrl: new URL(`https://panel.local/api/documents${qs}`), headers: { get: () => null } });
const as = (role: string) => ({ id: "44444444-4444-4444-8444-444444444444", email: "tal@bloc.co.il", full_name: "טל", role, auth_level: "mfa" });
const ISSUED = { id: D1, kind: "receipt", number: 7, building: { id: B1, name: "הרצל 12", city: "רמת גן" }, company: null, amount_agorot: 35000,
  issued_at: "2026-11-28T08:00:00Z", received_on: "2026-11-27", unit_label: "4", cancelled: false, cancels_number: null, method: "cash", level: "committee_checked", verify_code: "K7P3QM9X2D", late: false };

beforeEach(() => {
  guardResult = { ok: true, session: as("viewer") };
  guardArgs = []; calls.length = 0; audits.length = 0;
  blocAnswer = { ok: true, status: 200, data: { ok: true, items: [ISSUED], truncated: false, failures_7d: 0 } };
});

describe("GET /api/documents", () => {
  it("documents.read; the issued list with the filter from the address; no-store", async () => {
    const res: any = await GET(getReq(`?tab=issued&building=${B1}&number=7&code=k7p3-qm9x-2d&status=cancelled&from=2026-11-01&to=nope&kind=x`));
    expect(guardArgs[0]).toEqual({ permission: "documents.read" });
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(calls[0]).toEqual({ path: "/api/internal/documents", payload: { actor: expect.objectContaining({ role: "viewer" }), action: "list", status: "cancelled",
      building_id: B1, from: "2026-11-01", number: 7, code: "K7P3QM9X2D" } });
    const body = await res.json();
    expect(body).toMatchObject({ state: "ok", tab: "issued", failures7d: 0 });
    expect(body.items[0]).toMatchObject({ id: D1, number: 7, unit_label: "4", verify_code: "K7P3QM9X2D" });
  });
  it("the received list asks for received_list with its own filters", async () => {
    blocAnswer = { ok: true, status: 200, data: { ok: true, items: [], truncated: false } };
    await GET(getReq(`?tab=received&supplier=${B1}&type=tax_invoice&noalloc=1&source=supplier`));
    expect(calls[0].payload).toEqual({ actor: expect.any(Object), action: "received_list", supplier_id: B1, source: "supplier", type: "tax_invoice", allocation_missing: true });
  });
  it("before SQL 264 — 503; a failure — 502 with the sentence; a shape bloc does not speak — 502", async () => {
    blocAnswer = { ok: false, status: 503, code: "sql_missing", error: "x" };
    expect(((await GET(getReq(""))) as any).status).toBe(503);
    blocAnswer = { ok: false, status: 503, code: "read_failed", error: "x" };
    const res: any = await GET(getReq(""));
    expect(res.status).toBe(502);
    expect((await res.json()).message).toBe("bloc לא הצליח לקרוא כרגע. נסו שוב בעוד רגע.");
    blocAnswer = { ok: true, status: 200, data: { ok: true, items: "nope" } };
    expect(((await GET(getReq(""))) as any).status).toBe(502);
  });
  it("rows bloc sends without a building or with an unknown kind are dropped", async () => {
    blocAnswer = { ok: true, status: 200, data: { ok: true, items: [ISSUED, { ...ISSUED, id: "x", building: null }, { ...ISSUED, id: "y", kind: "invoice" }], truncated: false } };
    expect((await ((await GET(getReq(""))) as any).json()).items.map((i: any) => i.id)).toEqual([D1]);
  });
  it("stopped by the guard — no bloc call", async () => {
    guardResult = { ok: false, response: new Response(JSON.stringify({ error: "x" }), { status: 403 }) };
    expect(((await GET(getReq(""))) as any).status).toBe(403);
    expect(calls).toEqual([]);
  });
});

describe("POST /api/documents/one", () => {
  it("documents.open; the full document; the panel log row only after bloc gave it", async () => {
    guardResult = { ok: true, session: as("admin") };
    blocAnswer = { ok: true, status: 200, data: { ok: true, document: { id: D1, kind: "receipt", number: 7, payload: { payer: { name: "דנה כהן" } } }, building: { id: B1, name: "הרצל 12" }, company: null } };
    const res: any = await ONE(req({ source: "issued", id: D1 }));
    expect(guardArgs[0]).toEqual({ permission: "documents.open" });
    expect(calls[0]).toEqual({ path: "/api/internal/documents", payload: { actor: expect.objectContaining({ role: "admin" }), action: "one", id: D1 } });
    expect((await res.json()).document.payload.payer.name).toBe("דנה כהן");
    expect(audits[0]).toEqual([expect.objectContaining({ role: "admin" }), "DOCUMENT_VIEW", "issued_document", D1, { source: "issued", kind: "receipt", number: 7 }, "1.2.3.4"]);
  });
  it("a received document — received_one with its source, and the short link", async () => {
    guardResult = { ok: true, session: as("admin") };
    blocAnswer = { ok: true, status: 200, data: { ok: true, document: { id: D1, document_type: "tax_invoice", number: "INV-1" }, url: "https://signed" } };
    const body = await ((await ONE(req({ source: "supplier", id: D1 }))) as any).json();
    expect(calls[0].payload).toEqual({ actor: expect.any(Object), action: "received_one", source: "supplier", id: D1 });
    expect(body.url).toBe("https://signed");
    expect(audits[0][1]).toBe("RECEIVED_DOCUMENT_VIEW");
  });
  it("not found — 404, no log; the log in bloc failed — 503 with the sentence, no log; bad body — 400 before bloc", async () => {
    guardResult = { ok: true, session: as("admin") };
    blocAnswer = { ok: false, status: 404, code: "not_found", error: "x" };
    expect(((await ONE(req({ source: "issued", id: D1 }))) as any).status).toBe(404)
    blocAnswer = { ok: false, status: 503, code: "write_failed", error: "x" };
    const res: any = await ONE(req({ source: "issued", id: D1 }));
    expect(res.status).toBe(503);
    expect((await res.json()).message).toContain("לא נרשמה ביומן");
    expect(audits).toEqual([]);
    calls.length = 0;
    expect(((await ONE(req({ source: "issued", id: "nope" }))) as any).status).toBe(400);
    expect(((await ONE(req({ source: "bank", id: D1 }))) as any).status).toBe(400);
    expect(calls).toEqual([]);
  });
});
