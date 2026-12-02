// bloc PANEL-OPS-1 (החלטה 924): באנר המערכת — GET banner.read (כולם; בלי המיילים של הצוות למי שאינו מנהל), POST banner.manage
// (מנהל ומעלה), הכל דרך bloc (/api/internal/system-banner) עם השחקן מהסשן; היומן של הפאנל.
import { describe, it, expect, beforeEach, vi } from "vitest";

const ADMIN = { id: "11111111-1111-4111-8111-111111111111", email: "admin@bloc.test", full_name: "מנהל", role: "admin", auth_level: "mfa" };
const VIEWER = { ...ADMIN, id: "33333333-3333-4333-8333-333333333333", email: "viewer@bloc.test", role: "viewer" };
let guardArgs: any[] = [];
let guardResult: any;
const calls: Array<{ path: string; payload: any }> = [];
const audits: any[][] = [];
let blocAnswer: any;

vi.mock("@/lib/guard", () => ({ guard: async (...a: any[]) => { guardArgs = a; return guardResult; } }));
vi.mock("@/lib/auth", () => ({ auditLog: async (...a: any[]) => { audits.push(a); } }));
vi.mock("@/lib/blocApi", () => ({ callBloc: async (path: string, payload: any) => { calls.push({ path, payload }); return blocAnswer; } }));

import { GET, POST } from "../route";
const req = (body: any): any => ({ json: async () => body, headers: { get: (n: string) => (n === "x-forwarded-for" ? "5.6.7.8" : null) } });
const LIVE = { id: "b1", message: "יש עיכוב בהתראות", severity: "warning", audience: "all", starts_at: "2026-12-02T09:00:00Z", ends_at: "2026-12-02T15:00:00Z", created_by_email: "admin@bloc.test", created_at: "x", ended_at: null, ended_by_email: null };

beforeEach(() => {
  guardArgs = []; guardResult = { ok: true, session: ADMIN }; calls.length = 0; audits.length = 0;
  blocAnswer = { ok: true, status: 200, data: { ok: true, live: LIVE, recent: [LIVE] } };
});

describe("GET", () => {
  it("banner.read; a manager sees who published", async () => {
    const r = await GET();
    expect(guardArgs[0]).toEqual({ permission: "banner.read" });
    expect(calls[0]).toEqual({ path: "/api/internal/system-banner", payload: { action: "list", actor: { id: ADMIN.id, email: ADMIN.email, role: "admin" } } });
    const j = await r.json();
    expect(j.canManage).toBe(true);
    expect(j.live.created_by_email).toBe("admin@bloc.test");
    expect(r.headers.get("cache-control")).toBe("no-store");
  });
  it("a viewer — the same list without the staff emails, canManage false", async () => {
    guardResult = { ok: true, session: VIEWER };
    const j = await (await GET()).json();
    expect(j.canManage).toBe(false);
    expect(j.live).not.toHaveProperty("created_by_email");
    expect(j.recent[0]).not.toHaveProperty("created_by_email");
  });
  it("bloc failed → its words (SQL missing / connection), never an empty page; a strange answer → 502", async () => {
    blocAnswer = { ok: false, status: 503, code: "sql_missing", error: "x" };
    const r = await GET();
    expect(r.status).toBe(503);
    expect((await r.json()).error).toBe("באנר המערכת יפעל אחרי ש-SQL 276 ירוץ ב-Supabase.");
    blocAnswer = { ok: true, status: 200, data: { ok: true } };
    expect((await GET()).status).toBe(502);
  });
});

describe("POST", () => {
  const CREATE = { action: "create", message: "יש עיכוב בהתראות", severity: "warning", audience: "residents", hours: 6 };
  it("banner.manage; create → bloc with the actor; logged with the text, severity, audience and expiry", async () => {
    blocAnswer = { ok: true, status: 200, data: { ok: true, banner: { ...LIVE, id: "b2", audience: "residents" }, ended: 1 } };
    const r = await POST(req(CREATE));
    expect(guardArgs[0]).toEqual({ permission: "banner.manage" });
    expect(r.status).toBe(200);
    expect(calls[0]).toEqual({ path: "/api/internal/system-banner", payload: { ...CREATE, actor: { id: ADMIN.id, email: ADMIN.email, role: "admin" } } });
    expect(audits[0].slice(0, 4)).toEqual([ADMIN, "SYSTEM_BANNER_CREATED", "system_banner", "b2"]);
    expect(audits[0][4]).toMatchObject({ message: "יש עיכוב בהתראות", severity: "warning", audience: "residents", hours: 6, ended_previous: 1 });
  });
  it("end → SYSTEM_BANNER_ENDED; already ended → 409 in Hebrew, logged as failed", async () => {
    blocAnswer = { ok: true, status: 200, data: { ok: true, ended: true } };
    const id = "44444444-4444-4444-8444-444444444444";
    expect((await POST(req({ action: "end", id }))).status).toBe(200);
    expect(audits[0].slice(1, 4)).toEqual(["SYSTEM_BANNER_ENDED", "system_banner", id]);
    audits.length = 0;
    blocAnswer = { ok: false, status: 409, code: "already_ended", error: "x" };
    const r = await POST(req({ action: "end", id }));
    expect(r.status).toBe(409);
    expect((await r.json()).error).toBe("הבאנר כבר הסתיים. רעננו את הדף.");
    expect(audits[0][1]).toBe("SYSTEM_BANNER_FAILED");
  });
  it("invalid → 400 before bloc (strict, ≤200, hours 1..168, known severity / audience)", async () => {
    for (const body of [{ ...CREATE, hours: 169 }, { ...CREATE, message: "ab" }, { ...CREATE, message: "x".repeat(201) }, { ...CREATE, severity: "loud" }, { ...CREATE, audience: "everyone" }, { ...CREATE, extra: 1 }, { action: "end", id: "x" }]) {
      expect((await POST(req(body))).status, JSON.stringify(body)).toBe(400);
    }
    expect(calls).toHaveLength(0);
  });
  it("a refusal by the guard → nothing sent, nothing logged", async () => {
    guardResult = { ok: false, response: new Response(null, { status: 403 }) };
    expect((await POST(req(CREATE))).status).toBe(403);
    expect(calls).toHaveLength(0);
    expect(audits).toHaveLength(0);
  });
});
