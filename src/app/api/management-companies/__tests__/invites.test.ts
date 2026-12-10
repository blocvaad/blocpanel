// bloc MGMT-TRUST (שלב 11; החלטות 1231, 1236) — /api/management-companies/invites.
//   GET:  הפניות (פתוחות + מה שטופל ב-30 יום) וההזמנות (60 יום), בלי הטביעה של הקוד; viewer — בלי טלפון ומייל ובלי שמות; כשל — 503.
//   POST: הזמנה / ביטול / מצב פנייה — חתום ל-bloc; הקוד חוזר פעם אחת ולא נרשם ביומן; הפאנל לא כותב ל-DB.
import { describe, it, expect, beforeEach, vi } from "vitest";

let guardResult: any;
const calls: any[] = [];
const audits: any[] = [];
let blocAnswer: any;
const selects: Array<{ table: string; cols: string; filters: string[] }> = [];
let tables: Record<string, { data: any; error: any } | Array<{ data: any; error: any }>>;

vi.mock("@/lib/guard", () => ({ guard: async (opts: any) => (typeof guardResult === "function" ? guardResult(opts) : guardResult) }));
vi.mock("@/lib/auth", () => ({ auditLog: async (...a: any[]) => { audits.push(a); } }));
vi.mock("@/lib/blocApi", () => ({ callBloc: async (path: string, payload: any) => { calls.push({ path, payload }); return blocAnswer; } }));
vi.mock("@/lib/supabase", () => ({
  adminClient: {
    from: (table: string) => {
      const rec = { table, cols: "", filters: [] as string[] };
      const chain: any = {
        select: (cols: string) => { rec.cols = cols; selects.push(rec); return chain; },
        eq: (c: string, v: unknown) => { rec.filters.push(`eq ${c} ${v}`); return chain; },
        in: (c: string, v: unknown[]) => { rec.filters.push(`in ${c} ${v.join("|")}`); return chain; },
        gte: (c: string) => { rec.filters.push(`gte ${c}`); return chain; },
        order: (c: string) => { rec.filters.push(`order ${c}`); return chain; },
        limit: () => chain,
        then: (resolve: any) => {
          const t = tables[table];
          // כמה תשובות לאותה טבלה (פתוחות / מה שטופל) — לפי הסדר
          return resolve(Array.isArray(t) ? t.shift() ?? { data: [], error: null } : t ?? { data: [], error: null });
        },
        update: () => { throw new Error("the panel must not write here"); },
        insert: () => { throw new Error("the panel must not write here"); },
        delete: () => { throw new Error("the panel must not write here"); },
      };
      return chain;
    },
    rpc: async (fn: string) => { throw new Error(`the panel must not call ${fn}`); },
  },
}));

import { GET, POST } from "../invites/route";

const ADMIN = { id: "5b1f0a3c-8d2e-4f6a-9b7c-1e2d3f4a5b6c", email: "ops@bloc.co.il", role: "admin" };
// bloc ENTRY-1: הזמנה חדשה — סופר-אדמין בלבד
const SUPER = { ...ADMIN, role: "superadmin" };
const L1 = "11111111-1111-4111-8111-111111111111";
const L2 = "22222222-2222-4222-8222-222222222222";
const I1 = "33333333-3333-4333-8333-333333333333";
const req = (body: any): any => ({ json: async () => body, headers: { get: (h: string) => (h === "x-forwarded-for" ? "1.2.3.4" : null) } });

const leadRow = (o: Record<string, unknown> = {}) => ({
  id: L1, source: "committee", building_id: "b1", opened_by: "u1", company_name: "נווה ניהול", contact_name: "דנה", contact_phone: "0501234567",
  contact_email: "office@naveh.co.il", note: "מנהלים אותנו שנתיים", status: "new", status_note: null, status_by: null, status_at: null,
  created_at: "2026-12-01T08:00:00Z", buildings: { name: "השקד 4" }, ...o,
});
const inviteRow = (o: Record<string, unknown> = {}) => ({
  id: I1, company_name: "נווה ניהול", contact_name: "דנה", contact_phone: "0501234567", contact_email: "office@naveh.co.il", note: null,
  lead_id: L1, created_by_email: "ops@bloc.co.il", created_at: "2026-12-02T08:00:00Z", expires_at: "2026-12-16T08:00:00Z",
  used_at: null, company_id: null, revoked_at: null, ...o,
});

beforeEach(() => {
  guardResult = { ok: true, session: ADMIN };
  blocAnswer = { ok: true, status: 200, data: { ok: true } };
  calls.length = 0; audits.length = 0; selects.length = 0;
  tables = {};
});

describe("GET — leads and invites", () => {
  it("admin: the open leads and the handled ones (30 days), the invites (60 days), the building name and who opened the lead; no code hash asked", async () => {
    tables = {
      management_company_leads: [{ data: [leadRow()], error: null }, { data: [leadRow({ id: L2, status: "closed", status_note: "לא ברשם", status_by: "ops@bloc.co.il", status_at: "2026-12-05T08:00:00Z" })], error: null }],
      management_company_invites: { data: [inviteRow()], error: null },
      profiles: { data: [{ id: "u1", full_name: "יוסי לוי" }], error: null },
    };
    const r = await GET();
    expect(r.status).toBe(200);
    const d = await r.json();
    expect([d.canDecide, d.canInvite]).toEqual([true, false]);       // an admin handles leads and revokes; a new invite is the super-admin's
    expect(d.leads.map((l: any) => l.id)).toEqual([L1, L2]);
    expect(d.leads[0]).toEqual({
      id: L1, source: "committee", status: "new", created_at: "2026-12-01T08:00:00Z", building: { id: "b1", name: "השקד 4" },
      company_name: "נווה ניהול", contact_name: "דנה", contact_phone: "0501234567", contact_email: "office@naveh.co.il", note: "מנהלים אותנו שנתיים",
      status_note: null, status_by: null, status_at: null, opened_by_name: "יוסי לוי",
    });
    expect(d.leads[1]).toMatchObject({ status: "closed", status_note: "לא ברשם", status_by: "ops@bloc.co.il" });
    expect(d.invites[0]).toMatchObject({ id: I1, created_by_email: "ops@bloc.co.il", lead_id: L1 });
    const leadSel = selects.filter((s) => s.table === "management_company_leads");
    expect(leadSel[0].filters).toEqual(["in status new|contacted", "order created_at"]);
    expect(leadSel[1].filters).toEqual(["in status invited|closed", "gte status_at", "order status_at"]);
    expect(leadSel[0].cols).toContain("buildings(name)");
    const invSel = selects.find((s) => s.table === "management_company_invites")!;
    expect(invSel.cols).not.toContain("code_hash");
    expect(invSel.filters).toEqual(["gte created_at", "order created_at"]);
    expect(r.headers.get("Cache-Control")).toBe("no-store");
  });
  it("a viewer: the rows, with phone and email hidden, no names of who opened / who handled / who created; no people query", async () => {
    guardResult = { ok: true, session: { ...ADMIN, role: "viewer" } };
    tables = {
      management_company_leads: [{ data: [leadRow()], error: null }, { data: [], error: null }],
      management_company_invites: { data: [inviteRow()], error: null },
    };
    const d = await (await GET()).json();
    expect([d.canDecide, d.canInvite]).toEqual([false, false]);
    expect(d.leads[0]).toMatchObject({ contact_phone: "•••4567", contact_email: "o•••@naveh.co.il", opened_by_name: null, status_by: null });
    expect(d.invites[0]).toMatchObject({ contact_phone: "•••4567", contact_email: "o•••@naveh.co.il", created_by_email: null });
    expect(selects.map((s) => s.table)).not.toContain("profiles");
  });
  it("a failed read (294 not run) — 503 that points at SQL 294, never an empty list as if there were none", async () => {
    tables = { management_company_leads: [{ data: null, error: { code: "42P01", message: "relation does not exist" } }, { data: [], error: null }] };
    const r = await GET();
    expect(r.status).toBe(503);
    const d = await r.json();
    expect(d.error).toContain("SQL 294");
    expect(d.leads).toEqual([]);
  });
  it("bloc ENTRY-1: the super-admin may invite (canInvite)", async () => {
    guardResult = { ok: true, session: SUPER };
    tables = { management_company_leads: [{ data: [], error: null }, { data: [], error: null }], management_company_invites: { data: [], error: null } };
    const d = await (await GET()).json();
    expect([d.canDecide, d.canInvite]).toEqual([true, true]);
  });
});

describe("POST — to bloc, signed", () => {
  it("needs management.approve; a viewer never reaches bloc", async () => {
    let asked: any;
    guardResult = (opts: any) => { asked = opts; return { ok: false, response: { status: 403 } }; };
    const r = await POST(req({ action: "revoke", invite_id: I1 }));
    expect(r.status).toBe(403);
    expect(asked).toEqual({ permission: "management.approve" });
    expect(calls).toHaveLength(0);
  });
  it("bloc ENTRY-1: create by an admin — 403 SUPERADMIN_ONLY, nothing sent to bloc and nothing logged; revoke by an admin still goes", async () => {
    const r = await POST(req({ action: "create", company_name: "נווה ניהול", contact_phone: "050-1234567" }));
    expect(r.status).toBe(403);
    expect(await r.json()).toEqual({ error: "רק סופר-אדמין שולח הזמנה לחברת ניהול.", code: "SUPERADMIN_ONLY" });
    expect(calls).toHaveLength(0);
    expect(audits).toHaveLength(0);
    await POST(req({ action: "revoke", invite_id: I1 }));
    expect(calls.map((c) => c.payload.action)).toEqual(["revoke"]);
  });
  it("create: the fields and the actor to bloc; the code and the link back once; the log without the code", async () => {
    guardResult = { ok: true, session: SUPER };
    blocAnswer = { ok: true, status: 200, data: { ok: true, code: "INV-ABCD-EFGH", url: "https://www.blocvaad.co.il/login?invite=INV-ABCD-EFGH", invite_id: I1, expires_at: "2026-12-23T08:00:00Z" } };
    const r = await POST(req({ action: "create", company_name: "  נווה ניהול ", contact_name: "דנה", contact_phone: "050-1234567", contact_email: null, note: "מפנייה", lead_id: L1, days: 14 }));
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true, code: "INV-ABCD-EFGH", url: "https://www.blocvaad.co.il/login?invite=INV-ABCD-EFGH", invite_id: I1, expires_at: "2026-12-23T08:00:00Z" });
    expect(r.headers.get("Cache-Control")).toBe("no-store");
    expect(calls).toEqual([{ path: "/api/internal/management-invites", payload: {
      action: "create", company_name: "נווה ניהול", contact_name: "דנה", contact_phone: "050-1234567", contact_email: null, note: "מפנייה", lead_id: L1, days: 14, actor: SUPER,
    } }]);
    expect(audits).toHaveLength(1);
    expect(audits[0].slice(1, 4)).toEqual(["MANAGEMENT_INVITE_CREATED", "management_invite", I1]);
    expect(audits[0][4]).toEqual({ company: "נווה ניהול", lead_id: L1, expires_at: "2026-12-23T08:00:00Z", contact: { phone: true, email: false } });
    expect(JSON.stringify(audits)).not.toContain("INV-ABCD-EFGH");
  });
  it("create: no name, too long a stay, or an extra field — 400, nothing sent", async () => {
    for (const b of [
      { action: "create", company_name: "x" },
      { action: "create", company_name: "נווה", days: 61 },
      { action: "create", company_name: "נווה", code: "INV-AAAA-BBBB" },
      { action: "lead", lead_id: L1, status: "invited" },
      { action: "revoke", invite_id: "x" },
      { action: "delete", invite_id: I1 },
    ]) expect((await POST(req(b))).status).toBe(400);
    expect(calls).toHaveLength(0);
  });
  it("create: bloc did not answer in time — the code would be lost: say to check the list and revoke; logged as unknown (without a code)", async () => {
    guardResult = { ok: true, session: SUPER };
    blocAnswer = { ok: false, status: 504, code: "TIMEOUT", error: "bloc לא ענה בזמן" };
    const r = await POST(req({ action: "create", company_name: "נווה ניהול", contact_email: "office@naveh.co.il" }));
    expect(r.status).toBe(504);
    expect((await r.json()).error).toBe("לא התקבלה תשובה מ-bloc. ייתכן שההזמנה נוצרה בלי שקיבלנו את הקוד: רעננו, ואם היא ברשימה, בטלו אותה וצרו חדשה.");
    expect(audits[0][1]).toBe("MANAGEMENT_INVITE_UNKNOWN");
    expect(audits[0][4]).toMatchObject({ action: "create", outcome: "unknown", company: "נווה ניהול" });
  });
  it("a refusal of bloc: its words, its code and the field; nothing logged", async () => {
    guardResult = { ok: true, session: SUPER };
    blocAnswer = { ok: false, status: 400, code: "INVALID", error: "מספר הטלפון לא נראה תקין", data: { field: "contact_phone" } };
    const r = await POST(req({ action: "create", company_name: "נווה ניהול", contact_phone: "12" }));
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ error: "מספר הטלפון לא נראה תקין", code: "INVALID", field: "contact_phone" });
    expect(audits).toHaveLength(0);
  });
  it("revoke and lead status — to bloc with the actor, logged by entity", async () => {
    await POST(req({ action: "revoke", invite_id: I1 }));
    expect(calls[0].payload).toEqual({ action: "revoke", invite_id: I1, actor: ADMIN });
    expect(audits[0].slice(1, 4)).toEqual(["MANAGEMENT_INVITE_REVOKED", "management_invite", I1]);
    await POST(req({ action: "lead", lead_id: L1, status: "closed", status_note: "  לא ברשם  " }));
    expect(calls[1].payload).toEqual({ action: "lead", lead_id: L1, status: "closed", status_note: "לא ברשם", actor: ADMIN });
    expect(audits[1].slice(1, 5)).toEqual(["MANAGEMENT_LEAD_STATUS", "management_lead", L1, { status: "closed", note: "לא ברשם" }]);
    await POST(req({ action: "lead", lead_id: L1, status: "contacted" }));
    expect(audits[2][4]).toEqual({ status: "contacted" });
  });
});
