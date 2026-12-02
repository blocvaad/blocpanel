// bloc PANEL-OPS-1 (החלטה 918; ביקורת הפאנל #9, #18): הזמנה לצוות בקישור חד-פעמי — סופר-אדמין עם קוד אישור; במסד רק הטביעה;
// מייל שכבר יש לו חשבון — 409; הזמנה חדשה מבטלת את הפתוחה; ביטול. והקבלה הציבורית: קישור אחד, פעם אחת, סיסמה של 12+, bcrypt,
// החזרה כשהחשבון לא נוצר, ובלי הודעות גולמיות.
import { describe, it, expect, beforeEach, vi } from "vitest";

const SUPER = { id: "11111111-1111-4111-8111-111111111111", email: "owner@bloc.test", full_name: "בעלים", role: "superadmin", auth_level: "mfa" };
let guardArgs: any[] = [];
let guardResult: any;
let stepUpOk = true;
const audits: any[][] = [];
const mails: any[] = [];
type Op = { table: string; kind: string; payload?: any; filters: any[][]; select?: string };
const ops: Op[] = [];
let answer: (op: Op) => any = () => ({ data: null, error: null });
let limited = false;

vi.mock("@/lib/guard", () => ({ guard: async (...a: any[]) => { guardArgs = a; return guardResult; } }));
vi.mock("@/lib/auth", () => ({ auditLog: async (...a: any[]) => { audits.push(a); } }));
vi.mock("@/lib/stepUp", () => ({ requireStepUp: () => (stepUpOk ? { ok: true } : { ok: false, response: Response.json({ error: "קוד", code: "stepup_required" }, { status: 403 }) }) }));
vi.mock("@/lib/email", () => ({ sendInviteEmail: async (to: string, p: any) => { mails.push({ to, p }); return { ok: true }; } }));
vi.mock("@/lib/ratelimit", () => ({ loginRatelimit: { limit: async () => ({ success: !limited }) } }));
vi.mock("bcryptjs", () => ({ default: { hash: async (pw: string) => `bcrypt(${pw.length})` } }));
vi.mock("@/lib/supabase", () => ({
  adminClient: {
    from(table: string) {
      const op: Op = { table, kind: "select", filters: [] };
      const b: any = {
        select(s: string) { op.select = s; return b; },
        insert(v: any) { op.kind = "insert"; op.payload = v; return b; },
        update(v: any) { op.kind = "update"; op.payload = v; return b; },
        eq(c: string, v: any) { op.filters.push(["eq", c, v]); return b; },
        is(c: string, v: any) { op.filters.push(["is", c, v]); return b; },
        gt(c: string, v: any) { op.filters.push(["gt", c, v]); return b; },
        order() { return b; }, limit() { return b; },
        single() { ops.push(op); return Promise.resolve(answer(op)); },
        maybeSingle() { ops.push(op); return Promise.resolve(answer(op)); },
        then(res: any, rej: any) { ops.push(op); return Promise.resolve(answer(op)).then(res, rej); },
      };
      return b;
    },
  },
}));

import { GET, POST, DELETE } from "../route";
import { POST as ACCEPT } from "../../../auth/invite/route";
import { inviteHash } from "@/lib/invites";

const req = (body: any): any => ({ url: "https://panel.vercel.app/api/settings/invites", json: async () => body, headers: { get: (n: string) => (n === "x-forwarded-for" ? "1.2.3.4" : null) } });
const INVITE = { email: "Dana@Example.com", full_name: " דנה ", role: "support" };
const TOKEN = "A".repeat(43);
const future = () => new Date(Date.now() + 3600e3).toISOString();

beforeEach(() => {
  guardArgs = []; guardResult = { ok: true, session: SUPER }; stepUpOk = true; limited = false;
  audits.length = 0; mails.length = 0; ops.length = 0; answer = () => ({ data: null, error: null });
  delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
});

describe("create (superadmin + code)", () => {
  it("superadmin only; the body before the code; the code before anything is written", async () => {
    answer = (op) => (op.kind === "insert" ? { data: { id: "i1" }, error: null } : { data: null, error: null });
    await POST(req(INVITE));
    expect(guardArgs[0]).toEqual({ role: "superadmin" });
    for (const body of [{ ...INVITE, role: "superadmin" }, { ...INVITE, email: "x" }, { ...INVITE, full_name: "" }, { ...INVITE, password: "x" }]) {
      expect((await POST(req(body))).status, JSON.stringify(body)).toBe(400);
    }
    ops.length = 0; stepUpOk = false;
    expect((await POST(req(INVITE))).status).toBe(403);
    expect(ops).toHaveLength(0);
  });
  it("an existing staff email → 409 (change the role in the list), nothing written", async () => {
    answer = (op) => (op.table === "panel_admins" ? { data: { id: "a" }, error: null } : { data: null, error: null });
    const r = await POST(req(INVITE));
    expect(r.status).toBe(409);
    expect(ops.some((o) => o.kind !== "select")).toBe(false);
  });
  it("revokes the open one, writes only the hash (72h), mails the link, shows it once, logs without the link", async () => {
    answer = (op) => (op.kind === "insert" ? { data: { id: "i1" }, error: null } : { data: null, error: null });
    const r = await POST(req(INVITE));
    expect(r.status).toBe(200);
    const j = await r.json();
    expect(j.link).toMatch(/^https:\/\/panel\.vercel\.app\/invite\/[A-Za-z0-9_-]{43}$/);
    expect(j.emailed).toBe(true);
    const token = j.link.split("/invite/")[1];
    const revoke = ops.find((o) => o.kind === "update")!;
    expect(revoke.payload).toHaveProperty("revoked_at");
    expect(revoke.filters).toEqual([["eq", "email", "dana@example.com"], ["is", "accepted_at", null], ["is", "revoked_at", null]]);
    const ins = ops.find((o) => o.kind === "insert")!;
    expect(ins.payload).toMatchObject({ email: "dana@example.com", full_name: "דנה", role: "support", token_hash: inviteHash(token), created_by_email: SUPER.email });
    expect(JSON.stringify(ins.payload)).not.toContain(token);
    expect(Date.parse(ins.payload.expires_at) - Date.now()).toBeGreaterThan(71 * 3600e3);
    expect(mails[0]).toMatchObject({ to: "dana@example.com", p: { name: "דנה", roleLabel: "תמיכה", link: j.link } });
    expect(audits[0].slice(1, 5)).toEqual(["INVITE_CREATED", "panel_admin_invite", "i1", { email: "dana@example.com", role: "support", emailed: true }]);
    expect(JSON.stringify(audits)).not.toContain(token);
  });
  it("the production domain in the link when Vercel gives one; a DB failure → a fixed sentence (#18), never the raw error", async () => {
    process.env.VERCEL_PROJECT_PRODUCTION_URL = "panel.example.co.il";
    answer = (op) => (op.kind === "insert" ? { data: { id: "i1" }, error: null } : { data: null, error: null });
    expect((await (await POST(req(INVITE))).json()).link).toMatch(/^https:\/\/panel\.example\.co\.il\/invite\//);
    answer = (op) => (op.kind === "insert" ? { data: null, error: { code: "23514", message: 'new row violates check constraint "panel_admin_invites_values"' } } : { data: null, error: null });
    const r = await POST(req(INVITE));
    expect(r.status).toBe(503);
    expect(JSON.stringify(await r.json())).not.toContain("constraint");
  });
});

describe("list and revoke", () => {
  it("the list has states and no hash; revoke only an open one", async () => {
    answer = () => ({ data: [{ id: "i1", email: "a@b.co", full_name: "א", role: "admin", expires_at: future(), created_by_email: "o", created_at: "c", accepted_at: null, revoked_at: null, token_hash: "f".repeat(64) }], error: null });
    const j = await (await GET()).json();
    expect(j.invites[0].state).toBe("open");
    expect(j.invites[0]).not.toHaveProperty("token_hash");
    answer = () => ({ data: [{ email: "a@b.co", role: "admin" }], error: null });
    const id = "55555555-5555-4555-8555-555555555555";
    expect((await DELETE(req({ id }))).status).toBe(200);
    expect(audits[0][1]).toBe("INVITE_REVOKED");
    answer = () => ({ data: [], error: null });
    expect((await DELETE(req({ id }))).status).toBe(409);
  });
});

describe("accept (public)", () => {
  const open = (o: any = {}) => ({ id: "i1", email: "dana@example.com", full_name: "דנה", role: "support", expires_at: future(), created_by_email: "owner@bloc.test", created_at: "c", accepted_at: null, revoked_at: null, ...o });
  const acc = (body: any) => ACCEPT(req(body));
  it("a bad link / short password → 400; rate limited → 429", async () => {
    expect((await acc({ token: "short", password: "x".repeat(12) })).status).toBe(400);
    expect((await acc({ token: TOKEN, password: "x".repeat(11) })).status).toBe(400);
    limited = true;
    expect((await acc({ token: TOKEN, password: "x".repeat(12) })).status).toBe(429);
  });
  it("unknown / expired / accepted / revoked → the same 404", async () => {
    for (const inv of [null, open({ expires_at: new Date(Date.now() - 1000).toISOString() }), open({ accepted_at: "t" }), open({ revoked_at: "t" })]) {
      answer = (op) => (op.table === "panel_admin_invites" && op.kind === "select" ? { data: inv, error: null } : { data: null, error: null });
      const r = await acc({ token: TOKEN, password: "x".repeat(12) });
      expect(r.status).toBe(404);
      expect((await r.json()).code).toBe("gone");
    }
  });
  it("found by the hash; marked accepted first (conditioned); the account with bcrypt; logged as the new admin", async () => {
    answer = (op) => {
      if (op.table === "panel_admin_invites" && op.kind === "select") return { data: open(), error: null };
      if (op.table === "panel_admins" && op.kind === "select") return { data: null, error: null };
      if (op.table === "panel_admin_invites" && op.kind === "update") return { data: [{ id: "i1" }], error: null };
      if (op.table === "panel_admins" && op.kind === "insert") return { data: { id: "a9", email: "dana@example.com", full_name: "דנה", role: "support" }, error: null };
      return { data: null, error: null };
    };
    const r = await acc({ token: TOKEN, password: "a-long-password!" });
    expect(r.status).toBe(200);
    expect(ops[0].filters).toEqual([["eq", "token_hash", inviteHash(TOKEN)]]);
    const mark = ops.find((o) => o.kind === "update")!;
    expect(mark.filters.slice(0, 3)).toEqual([["eq", "id", "i1"], ["is", "accepted_at", null], ["is", "revoked_at", null]]);
    expect(mark.filters[3][0]).toBe("gt");
    const ins = ops.find((o) => o.kind === "insert")!;
    expect(ins.payload).toEqual({ email: "dana@example.com", full_name: "דנה", role: "support", password_hash: "bcrypt(16)" });
    expect(ops.indexOf(mark)).toBeLessThan(ops.indexOf(ins));
    expect(audits[0].slice(1, 5)).toEqual(["INVITE_ACCEPTED", "panel_admin", "a9", { invite_id: "i1", role: "support", invited_by: "owner@bloc.test" }]);
  });
  it("two clicks at once: the second finds it already marked → 404, no second account", async () => {
    answer = (op) => {
      if (op.table === "panel_admin_invites" && op.kind === "select") return { data: open(), error: null };
      if (op.table === "panel_admin_invites" && op.kind === "update") return { data: [], error: null };
      return { data: null, error: null };
    };
    expect((await acc({ token: TOKEN, password: "a-long-password!" })).status).toBe(404);
    expect(ops.some((o) => o.kind === "insert")).toBe(false);
  });
  it("the account failed → the invite goes back to open (only if our mark is still there); already exists → 409", async () => {
    answer = (op) => {
      if (op.table === "panel_admin_invites" && op.kind === "select") return { data: open(), error: null };
      if (op.table === "panel_admin_invites" && op.kind === "update" && op.payload.accepted_at) return { data: [{ id: "i1" }], error: null };
      if (op.table === "panel_admins" && op.kind === "insert") return { data: null, error: { code: "23505" } };
      return { data: null, error: null };
    };
    const r = await acc({ token: TOKEN, password: "a-long-password!" });
    expect(r.status).toBe(409);
    const back = ops.filter((o) => o.kind === "update")[1];
    expect(back.payload).toEqual({ accepted_at: null });
    expect(back.filters[1][0]).toBe("eq");
    expect(back.filters[1][1]).toBe("accepted_at");
    expect(audits).toHaveLength(0);
  });
  it("an existing staff email at accept time → 409, nothing marked", async () => {
    answer = (op) => {
      if (op.table === "panel_admin_invites" && op.kind === "select") return { data: open(), error: null };
      if (op.table === "panel_admins" && op.kind === "select") return { data: { id: "x" }, error: null };
      return { data: null, error: null };
    };
    expect((await acc({ token: TOKEN, password: "a-long-password!" })).status).toBe(409);
    expect(ops.some((o) => o.kind === "update")).toBe(false);
  });
});
