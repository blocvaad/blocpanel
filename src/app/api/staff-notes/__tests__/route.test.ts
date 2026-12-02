// bloc PANEL-OPS-1 (החלטה 922): הערות צוות — staff_notes.manage; מחיקה רכה למי שכתב או למנהל; היומן בלי הטקסט; כשל ≠ "אין הערות".
import { describe, it, expect, beforeEach, vi } from "vitest";

const SUPPORT = { id: "11111111-1111-4111-8111-111111111111", email: "support@bloc.test", full_name: "תמיכה", role: "support", auth_level: "mfa" };
const ADMIN = { id: "22222222-2222-4222-8222-222222222222", email: "admin@bloc.test", full_name: "מנהל", role: "admin", auth_level: "mfa" };
const E = "33333333-3333-4333-8333-333333333333";
const N = "44444444-4444-4444-8444-444444444444";
let guardArgs: any[] = [];
let guardResult: any;
const audits: any[][] = [];
type Op = { table: string; kind: string; payload?: any; filters: any[][]; select?: string };
const ops: Op[] = [];
let answer: (op: Op) => any = () => ({ data: [], error: null });

vi.mock("@/lib/guard", () => ({ guard: async (...a: any[]) => { guardArgs = a; return guardResult; } }));
vi.mock("@/lib/auth", () => ({ auditLog: async (...a: any[]) => { audits.push(a); } }));
vi.mock("@/lib/supabase", () => ({
  adminClient: {
    from(table: string) {
      const op: Op = { table, kind: "select", filters: [] };
      const b: any = {
        select(s: string) { if (op.kind === "select") op.select = s; else op.select = s; return b; },
        insert(v: any) { op.kind = "insert"; op.payload = v; return b; },
        update(v: any) { op.kind = "update"; op.payload = v; return b; },
        eq(c: string, v: any) { op.filters.push(["eq", c, v]); return b; },
        is(c: string, v: any) { op.filters.push(["is", c, v]); return b; },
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
const getReq = (q: string): any => ({ url: `https://panel.test/api/staff-notes?${q}`, headers: { get: () => null } });
const bodyReq = (body: any): any => ({ json: async () => body, headers: { get: (n: string) => (n === "x-forwarded-for" ? "1.2.3.4" : null) } });

beforeEach(() => {
  guardArgs = []; guardResult = { ok: true, session: SUPPORT }; audits.length = 0; ops.length = 0;
  answer = () => ({ data: [], error: null });
});

describe("GET", () => {
  it("staff_notes.manage; the live notes of the entity with mine / can_delete; no-store", async () => {
    answer = () => ({ data: [{ id: N, body: "התקשר ב-3/12", author_id: SUPPORT.id, author_email: SUPPORT.email, created_at: "t" }, { id: "n2", body: "x", author_id: ADMIN.id, author_email: ADMIN.email, created_at: "t" }], error: null });
    const r = await GET(getReq(`entity=person&id=${E}`));
    expect(guardArgs[0]).toEqual({ permission: "staff_notes.manage" });
    expect(r.headers.get("cache-control")).toBe("no-store");
    const j = await r.json();
    expect(j.notes.map((n: any) => [n.id, n.mine, n.can_delete])).toEqual([[N, true, true], ["n2", false, false]]);
    expect(ops[0].filters).toEqual([["eq", "entity_type", "person"], ["eq", "entity_id", E], ["is", "deleted_at", null]]);
  });
  it("bad entity / id → 400; a failed read → 503 (not 'no notes'); before SQL 276 → missing", async () => {
    expect((await GET(getReq(`entity=ticket&id=${E}`))).status).toBe(400);
    expect((await GET(getReq("entity=person&id=x"))).status).toBe(400);
    answer = () => ({ data: null, error: { code: "X" } });
    expect((await GET(getReq(`entity=person&id=${E}`))).status).toBe(503);
    answer = () => ({ data: null, error: { code: "42P01" } });
    expect(await (await GET(getReq(`entity=person&id=${E}`))).json()).toEqual({ notes: [], missing: true });
  });
});

describe("POST", () => {
  it("writes the note with the author from the session; the log has the length, not the text", async () => {
    answer = (op) => (op.kind === "insert" ? { data: { id: N, body: "הוועד ביקש להתקשר בערב", author_id: SUPPORT.id, author_email: SUPPORT.email, created_at: "t" }, error: null } : { data: null, error: null });
    const r = await POST(bodyReq({ entity_type: "building", entity_id: E, body: "  הוועד ביקש להתקשר בערב " }));
    expect(r.status).toBe(200);
    expect(ops[0].payload).toEqual({ entity_type: "building", entity_id: E, body: "הוועד ביקש להתקשר בערב", author_id: SUPPORT.id, author_email: SUPPORT.email });
    expect(audits[0]).toEqual([SUPPORT, "STAFF_NOTE_ADDED", "building", E, { note_id: N, length: 22 }, "1.2.3.4"]);
    expect(JSON.stringify(audits[0])).not.toContain("להתקשר");
  });
  it("empty / too long / unknown entity → 400; a failed write → 503", async () => {
    for (const body of [{ entity_type: "building", entity_id: E, body: "  " }, { entity_type: "building", entity_id: E, body: "x".repeat(1001) }, { entity_type: "ticket", entity_id: E, body: "x" }]) {
      expect((await POST(bodyReq(body))).status, JSON.stringify(body)).toBe(400);
    }
    answer = () => ({ data: null, error: { code: "X" } });
    expect((await POST(bodyReq({ entity_type: "building", entity_id: E, body: "x" }))).status).toBe(503);
    expect(audits).toHaveLength(0);
  });
});

describe("DELETE (soft)", () => {
  const note = (author: string, deleted: string | null = null) => ({ id: N, entity_type: "person", entity_id: E, author_id: author, deleted_at: deleted });
  it("the author deletes — stamped who and when, conditioned on 'not deleted yet'; logged", async () => {
    answer = (op) => (op.kind === "select" ? { data: note(SUPPORT.id), error: null } : { data: [{ id: N }], error: null });
    expect((await DELETE(bodyReq({ id: N }))).status).toBe(200);
    const up = ops.find((o) => o.kind === "update")!;
    expect(up.payload.deleted_by_email).toBe(SUPPORT.email);
    expect(up.filters).toEqual([["eq", "id", N], ["is", "deleted_at", null]]);
    expect(audits[0].slice(1, 5)).toEqual(["STAFF_NOTE_DELETED", "person", E, { note_id: N }]);
  });
  it("someone else's note: support → 403; admin → allowed", async () => {
    answer = (op) => (op.kind === "select" ? { data: note(ADMIN.id), error: null } : { data: [{ id: N }], error: null });
    expect((await DELETE(bodyReq({ id: N }))).status).toBe(403);
    expect(ops.some((o) => o.kind === "update")).toBe(false);
    guardResult = { ok: true, session: ADMIN };
    answer = (op) => (op.kind === "select" ? { data: note(SUPPORT.id), error: null } : { data: [{ id: N }], error: null });
    expect((await DELETE(bodyReq({ id: N }))).status).toBe(200);
  });
  it("already deleted / gone → 404; deleted in between → 409", async () => {
    answer = () => ({ data: note(SUPPORT.id, "t"), error: null });
    expect((await DELETE(bodyReq({ id: N }))).status).toBe(404);
    answer = () => ({ data: null, error: null });
    expect((await DELETE(bodyReq({ id: N }))).status).toBe(404);
    answer = (op) => (op.kind === "select" ? { data: note(SUPPORT.id), error: null } : { data: [], error: null });
    expect((await DELETE(bodyReq({ id: N }))).status).toBe(409);
  });
});
