// bloc ENTRY-2 — /api/management-companies/exception (החלטה 1287; הבעלים 10/12 21:03): אישור חריג של חברה בלי כל המסמכים.
//   management.exception (סופר-אדמין בלבד). send: רק כשבאמת חסר משהו, רק לבקשה פתוחה; קוד במייל עם שם החברה ומה חסר; נשמר רק HMAC קשור
//   לחברה. approve: קוד של חברה אחרת / שגוי / פג — לא מגיע ל-bloc; קוד נכון — פעם אחת (CAS), ואז אישור ל-bloc עם docs_exception והסיבה;
//   יומן הפאנל (נשלח / ננעל / אישור חריג).
import { describe, it, expect, beforeEach, vi } from "vitest";

let guardResult: any;
const calls: any[] = [];
const audits: any[] = [];
const mails: any[] = [];
let blocAnswer: any;
let tables: Record<string, { data: any; error: any }>;
let admin: { otp_code: string | null; otp_expires: string | null };
let triesLeft: number;
let sendLimit: "ok" | "over" | "down";

vi.mock("@/lib/guard", () => ({ guard: async (opts: any) => (typeof guardResult === "function" ? guardResult(opts) : guardResult) }));
vi.mock("@/lib/auth", () => ({ auditLog: async (...a: any[]) => { audits.push(a); } }));
vi.mock("@/lib/blocApi", () => ({ callBloc: async (path: string, payload: any) => { calls.push({ path, payload }); return blocAnswer; } }));
vi.mock("@/lib/email", () => ({ sendExceptionCode: async (to: string, p: any) => { mails.push({ to, ...p }); return { ok: true }; } }));
vi.mock("@/lib/ratelimit", () => ({
  otpRatelimit: { limit: async () => { if (sendLimit === "down") throw new Error("redis down"); return { success: sendLimit === "ok" }; } },
  otpTriesRatelimit: { limit: async () => { triesLeft -= 1; return { success: triesLeft >= 0, remaining: Math.max(0, triesLeft) }; } },
}));
vi.mock("@/lib/panelSecret", () => ({ panelSubkey: () => Buffer.from("k".repeat(32)) }));
vi.mock("@/lib/supabase", () => ({
  adminClient: {
    from: (table: string) => {
      if (table === "panel_admins") {
        let patch: any = null; const filters: Array<[string, unknown]> = [];
        const chain: any = {
          select: () => chain,
          update: (p: any) => { patch = p; return chain; },
          eq: (c: string, v: unknown) => { filters.push([c, v]); return chain; },
          maybeSingle: async () => ({ data: { ...admin }, error: null }),
          then: (resolve: any) => {
            if (!patch) return resolve({ data: [], error: null });
            const match = filters.every(([c, v]) => c === "id" || (c === "otp_code" && admin.otp_code === v));
            if (match) Object.assign(admin, patch);
            return resolve({ data: match ? [{ id: "a" }] : [], error: null });
          },
        };
        return chain;
      }
      const chain: any = {
        select: () => chain, eq: () => chain, limit: () => chain,
        maybeSingle: async () => tables[table] ?? { data: null, error: null },
        then: (resolve: any) => resolve(tables[table] ?? { data: [], error: null }),
      };
      return chain;
    },
  },
}));

let POST: any;
const SUPER = { id: "5b1f0a3c-8d2e-4f6a-9b7c-1e2d3f4a5b6c", email: "tal@bloc.co.il", role: "superadmin" };
const C = "11111111-1111-4111-8111-111111111111";
const C2 = "12111111-1111-4111-8111-111111111111";
const SEEN = "2026-10-18T09:12:13.456789+00:00";
const CHECKS = { registry: true, signatory: true, phone: true, terms: true, insurance: false, references: false };
const VER = { checks: CHECKS, registry_name: null, note: null };
const REASON = "הבעלים הציג את המקור בפגישה, הסריקה מחר";
const req = (body: any): any => ({ json: async () => body, headers: { get: () => null } });
const approve = (code: string, extra: any = {}) => ({ action: "approve", id: C, code, reason: REASON, expected_status: "pending_approval", seen_details_at: SEEN, verification: VER, ...extra });

async function sendAndGetCode(id = C): Promise<string> {
  const r = await POST(req({ action: "send", id }));
  expect(r.status).toBe(200);
  return mails.at(-1).otp;
}

beforeEach(async () => {
  ({ POST } = await import("../exception/route"));
  guardResult = { ok: true, session: SUPER };
  calls.length = 0; audits.length = 0; mails.length = 0;
  admin = { otp_code: null, otp_expires: null };
  triesLeft = 5;
  sendLimit = "ok";
  blocAnswer = { ok: true, status: 200, data: { ok: true, company_name: "אלון ניהול", previous_status: "pending_approval", status: "active", notified: true, email: "sent", docs_exception: { missing: ["אישור זכויות חתימה"] } } };
  tables = {
    management_companies: { data: { id: C, name: "אלון ניהול", status: "pending_approval", tax_id: "515555555" }, error: null },
    management_company_documents: { data: [{ id: "d1", kind: "incorporation", status: "approved", content_type: "application/pdf", size_bytes: 1, review_note: null, reviewed_at: "r", file_removed_at: null, created_at: "2026-12-10T10:00:00.000Z" }], error: null },
    management_company_doc_requests: { data: [], error: null },
  };
});

describe("who and when", () => {
  it("management.exception only (superadmin)", async () => {
    let asked: any;
    guardResult = (o: any) => { asked = o; return { ok: false, response: new Response(null, { status: 403 }) }; };
    expect((await POST(req({ action: "send", id: C }))).status).toBe(403);
    expect(asked).toEqual({ permission: "management.exception" });
  });
  it("send: nothing missing — 409 (approve normally); a decided company — 409; no code, no mail", async () => {
    tables.management_company_documents.data.push({ id: "d2", kind: "signatory", status: "approved", content_type: "application/pdf", size_bytes: 1, review_note: null, reviewed_at: "r", file_removed_at: null, created_at: "2026-12-10T10:00:00.000Z" });
    let r = await POST(req({ action: "send", id: C }));
    expect(r.status).toBe(409);
    expect((await r.json()).code).toBe("not_needed");
    tables.management_companies.data.status = "active";
    r = await POST(req({ action: "send", id: C }));
    expect((await r.json()).code).toBe("not_open");
    expect(mails).toEqual([]);
    expect(admin.otp_code).toBeNull();
  });
  it("send too often: 429; the limiter down: refused too (closed, not open); no code, no mail", async () => {
    sendLimit = "over";
    let r = await POST(req({ action: "send", id: C }));
    expect(r.status).toBe(429);
    expect((await r.json()).code).toBe("rate_limited");
    sendLimit = "down";
    r = await POST(req({ action: "send", id: C }));
    expect(r.status).toBe(429);
    expect(mails).toEqual([]);
    expect(admin.otp_code).toBeNull();
  });
});

describe("the code, then bloc", () => {
  it("send: a mail to the superadmin with the company and what is missing; only an HMAC kept (purpose exception); logged", async () => {
    const r = await POST(req({ action: "send", id: C }));
    const j = await r.json();
    expect(j).toMatchObject({ ok: true, missing: ["אישור זכויות חתימה"] });
    expect(mails[0]).toMatchObject({ to: "tal@bloc.co.il", company: "אלון ניהול", missing: ["אישור זכויות חתימה"] });
    expect(mails[0].otp).toMatch(/^\d{6}$/);
    expect(admin.otp_code).toMatch(/^o1\.exception\.[0-9a-f]{64}$/);
    expect(admin.otp_code).not.toContain(mails[0].otp);
    expect(audits[0].slice(1, 5)).toEqual(["MANAGEMENT_EXCEPTION_CODE_SENT", "management_company", C, { missing: ["אישור זכויות חתימה"] }]);
  });
  it("the right code: once to bloc as an approval with docs_exception and the reason; the code is gone; logged with what was missing", async () => {
    const code = await sendAndGetCode();
    const r = await POST(req(approve(code, { note: "אומת בטלפון" })));
    expect(r.status).toBe(200);
    expect(calls).toEqual([{ path: "/api/internal/management-companies", payload: {
      action: "approve", company_id: C, expected_status: "pending_approval", seen_details_at: SEEN, verification: VER, panel_note: "אומת בטלפון",
      docs_exception: { reason: REASON }, actor: { id: SUPER.id, email: SUPER.email, role: "superadmin" } } }]);
    expect(admin.otp_code).toBeNull();
    const last = audits.at(-1);
    expect(last[1]).toBe("MANAGEMENT_APPROVE_EXCEPTION");
    expect(last[4]).toMatchObject({ reason: REASON, missing: ["אישור זכויות חתימה"], exception: true, to: "active" });
    // again with the same code: used
    const again = await POST(req(approve(code)));
    expect(again.status).toBe(400);
    expect(calls).toHaveLength(1);
  });
  it("two approvals with the same code at once: one reaches bloc, the other is told the code was used (CAS)", async () => {
    const code = await sendAndGetCode();
    const [a, b] = await Promise.all([POST(req(approve(code))), POST(req(approve(code)))]);
    expect([a.status, b.status].sort()).toEqual([200, 400]);
    expect((await (a.status === 400 ? a : b).json()).code).toBe("used");
    expect(calls).toHaveLength(1);
  });
  it("a code sent for another company does not approve this one; nothing reaches bloc", async () => {
    tables.management_companies.data.id = C2;
    const code = await sendAndGetCode(C2);
    tables.management_companies.data.id = C;
    const r = await POST(req(approve(code)));
    expect(r.status).toBe(400);
    expect((await r.json()).code).toBe("wrong");
    expect(calls).toEqual([]);
  });
  it("a wrong code: the tries count down; out of tries — the code is deleted and logged as locked", async () => {
    const code = await sendAndGetCode();
    const wrong = code === "000000" ? "111111" : "000000";
    triesLeft = 2;
    let r = await POST(req(approve(wrong)));
    expect(r.status).toBe(400);
    r = await POST(req(approve(wrong)));
    expect((await r.json()).code).toBe("wrong");
    expect(admin.otp_code).toBeNull();
    expect(audits.at(-1)[1]).toBe("MANAGEMENT_EXCEPTION_LOCKED");
    expect(calls).toEqual([]);
  });
  it("no code sent, or expired: refused before bloc; a short reason: 400", async () => {
    let r = await POST(req(approve("123456")));
    expect((await r.json()).code).toBe("none");
    const code = await sendAndGetCode();
    admin.otp_expires = "2020-01-01T00:00:00.000Z";
    r = await POST(req(approve(code)));
    expect((await r.json()).code).toBe("expired");
    r = await POST(req(approve(code, { reason: "קצר" })));
    expect(r.status).toBe(400);
    expect(calls).toEqual([]);
  });
  it("bloc refuses after the code (e.g. the checklist): its words; no exception logged", async () => {
    const code = await sendAndGetCode();
    blocAnswer = { ok: false, status: 400, code: "CHECKS_MISSING", error: "כדי לאשר צריך לסמן את כל הבדיקות שחובה" };
    const r = await POST(req(approve(code)));
    expect(r.status).toBe(400);
    expect(audits.map((a) => a[1])).not.toContain("MANAGEMENT_APPROVE_EXCEPTION");
  });
});
