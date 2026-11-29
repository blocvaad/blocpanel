// bloc LAUNCH-2 (שלב 11, החלטה 775): תיבת המשוב בפאנל.
//   • GET: feedback.read; קורא רק את העמודות בלי user_id; כל תצוגה מסוננת ונספרת במסד (review #4) — הרשימה של התצוגה, ספירה
//     מדויקת לכל תצוגה, סיכום של 30 ימי לוח בישראל מספירות; size 300/600/900; שמות הבניינים (כשל — null, לא "בניין"); כל חלק לבד;
//     canManage לפי התפקיד; no-store; הכל בסבב אחד (עד 25 שאילתות לבקשה ל-bloc).
//   • POST: feedback.manage; status (נקרא / טופל — מי ומתי; חדש — מנקה), note; 404 למשוב שלא קיים; 400 לפני כל כתיבה; ביומן הפאנל
//     בלי התוכן.
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

let guardResult: any;
let guardArgs: any[] = [];
const audits: any[][] = [];
type F = [string, string, any] | [string, string, string, any];
type Op = { table: string; kind: string; payload?: any; filters: F[]; select?: string; opts?: any; single?: boolean; order: Array<[string, boolean]>; limit?: number };
const ops: Op[] = [];
let answers: Record<string, any> = {};
let DATA: any[] = [];
/** כשל לפי שאילתה (למשל רק הספירה של "חדשים"). */
let failWhen: (op: Op) => boolean = () => false;

function evalRow(r: any, f: F): boolean {
  const [kind, col] = f;
  const v = r[col];
  if (kind === "eq") return v === f[2];
  if (kind === "neq") return v !== null && v !== f[2];
  if (kind === "lte") return v !== null && v <= f[2];
  if (kind === "gte") return v !== null && v >= f[2];
  if (kind === "in") return (f[2] as any[]).includes(v);
  if (kind === "not" && f[2] === "is" && f[3] === null) return v !== null;
  throw new Error(`filter ${kind}`);
}

function builder(table: string) {
  const op: Op = { table, kind: "select", filters: [], order: [] };
  const b: any = {
    select(cols?: string, opts?: any) { op.select = cols; if (opts) op.opts = opts; return b; },
    update(v: any) { op.kind = "update"; op.payload = v; return b; },
    eq(c: string, v: any) { op.filters.push(["eq", c, v]); return b; },
    neq(c: string, v: any) { op.filters.push(["neq", c, v]); return b; },
    lte(c: string, v: any) { op.filters.push(["lte", c, v]); return b; },
    gte(c: string, v: any) { op.filters.push(["gte", c, v]); return b; },
    not(c: string, o: string, v: any) { op.filters.push(["not", c, o, v]); return b; },
    in(c: string, v: any) { op.filters.push(["in", c, v]); return b; },
    order(c: string, o?: { ascending?: boolean }) { op.order.push([c, o?.ascending !== false]); return b; },
    limit(n: number) { op.limit = n; return b; },
    single() { op.single = true; return b; }, maybeSingle() { op.single = true; return b; },
    then(res: any, rej: any) {
      ops.push(op);
      if (failWhen(op)) return Promise.resolve({ data: null, error: { message: "down" }, count: null }).then(res, rej);
      if (table === "product_feedback" && op.kind === "select") {
        const hit = DATA.filter((r) => op.filters.every((f) => evalRow(r, f)));
        if (op.opts?.head) return Promise.resolve({ data: null, error: null, count: hit.length }).then(res, rej);
        const sorted = [...hit].sort((x, y) => (x.created_at === y.created_at ? (x.id < y.id ? 1 : -1) : x.created_at < y.created_at ? 1 : -1));
        return Promise.resolve({ data: sorted.slice(0, op.limit ?? sorted.length), error: null, count: null }).then(res, rej);
      }
      const key = `${op.kind}:${table}`;
      const a = answers[key];
      const out = typeof a === "function" ? a(op) : a ?? { data: op.kind === "select" ? [] : null, error: null, count: 0 };
      return Promise.resolve(out).then(res, rej);
    },
  };
  return b;
}

vi.mock("@/lib/guard", () => ({ guard: async (...a: any[]) => { guardArgs = a; return guardResult; } }));
vi.mock("@/lib/auth", () => ({ auditLog: async (...a: any[]) => { audits.push(a); } }));
vi.mock("@/lib/supabase", () => ({ adminClient: { from: (t: string) => builder(t) } }));

import { GET, POST } from "../route";
import { FEEDBACK_COLS } from "@/lib/feedback";

const F1 = "11111111-1111-4111-8111-111111111111";
const B1 = "b1111111-1111-4111-8111-111111111111";
const as = (role: string) => ({ id: "44444444-4444-4444-8444-444444444444", email: "tal@bloc.co.il", full_name: "טל צוות", role, auth_level: "mfa" });
const req = (body: any): any => ({ json: async () => body });
const get = (q = "") => GET(new Request(`https://panel.blocvaad.co.il/api/feedback${q}`));
// 29/11 12:00 בישראל (חורף, UTC+2): החלון מתחיל בחצות של 31/10 בישראל = 30/10 22:00 UTC
const NOW = "2026-11-29T10:00:00.000Z";
const SINCE = "2026-10-30T22:00:00.000Z";
const fb = (id: string, o: Record<string, unknown> = {}) => ({
  id, building_id: B1, role: "tenant", rating: 4, message: null, app_version: "1.0.0", status: "new", staff_note: null, handled_at: null,
  handled_by_email: null, created_at: "2026-11-28T10:00:00.000Z", ...o,
});
const ROW = fb(F1, { role: "admin", rating: 2, message: "קשה למצוא את התשלומים" });

beforeEach(() => {
  guardResult = { ok: true, session: as("admin") };
  guardArgs = []; audits.length = 0; ops.length = 0; answers = {}; failWhen = () => false;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(NOW));
  DATA = [
    ROW,
    fb("f2", { building_id: null, rating: 5, created_at: "2026-11-27T10:00:00.000Z" }),
    fb("f3", { status: "read", rating: 1, message: "לא נטען לי", created_at: "2026-11-20T10:00:00.000Z" }),
    fb("f4", { status: "done", rating: 3, created_at: "2026-11-10T10:00:00.000Z" }),
    fb("f5", { status: "done", rating: null, message: "רעיון", created_at: SINCE }),               // the first moment of the window — in
    fb("f6", { status: "new", rating: 2, created_at: "2026-10-30T21:59:59.000Z" }),                // a second before — out of the 30 days
  ];
  answers["select:buildings"] = { data: [{ id: B1, name: "הרצל 5", city: "רמת גן" }], error: null };
});
afterEach(() => { vi.useRealTimers(); });

describe("GET /api/feedback", () => {
  it("feedback.read; the open view by default — filtered in the DB, the latest 300; only the columns without user_id; no-store", async () => {
    const r = await get();
    expect(guardArgs[0]).toEqual({ permission: "feedback.read" });
    expect(r.headers.get("Cache-Control")).toBe("no-store");
    const list = ops.find((o) => o.table === "product_feedback" && !o.opts)!;
    expect(list.select).toBe(FEEDBACK_COLS);
    expect(list.select).not.toContain("user_id");
    expect(list.filters).toEqual([["neq", "status", "done"]]);
    expect(list.order).toEqual([["created_at", false], ["id", false]]);
    expect(list.limit).toBe(300);
    const j = await r.json();
    expect(j.view).toBe("open");
    expect(j.size).toBe(300);
    expect(j.rows.map((x: any) => x.id)).toEqual([F1, "f2", "f3", "f6"]);
    expect(j.buildings).toEqual({ [B1]: { id: B1, name: "הרצל 5", city: "רמת גן" } });
    expect(ops.find((o) => o.table === "buildings")!.filters).toEqual([["in", "id", [B1]]]);
    expect(j.canManage).toBe(true);
    expect(j.error).toBeNull();
  });
  it("review #4: an exact count for every view, from the DB — not from what was loaded", async () => {
    const j = await (await get()).json();
    expect(j.counts).toEqual({ open: 4, new: 3, low: 3, words: 3, done: 2, all: 6 });
    // one round: the list, 6 view counts, 7 summary counts — 14, under the 25 a bloc request carries
    expect(ops.filter((o) => o.table === "product_feedback")).toHaveLength(14);
  });
  it("the 30 days are Israel calendar days (from midnight 29 days ago), counted in the DB", async () => {
    const j = await (await get()).json();
    const windowed = ops.filter((o) => o.opts?.head && o.filters.some((f) => f[0] === "gte"));
    expect(windowed).toHaveLength(7);
    expect(windowed.every((o) => o.filters.some((f) => f[0] === "gte" && f[1] === "created_at" && f[2] === SINCE))).toBe(true);
    // f6 (a second before the window) is out; f5 (its first moment) is in
    expect(j.summary).toEqual({ days: 30, count: 5, avg: 2.8, dist: [1, 1, 1, 0, 1], words: 3 });
  });
  it("another view and more rows: ?view=low&size=600; an unknown view — open; a huge size — 900", async () => {
    const j = await (await get("?view=low&size=600")).json();
    const list = ops.find((o) => o.table === "product_feedback" && !o.opts)!;
    expect(list.filters).toEqual([["lte", "rating", 2]]);
    expect(list.limit).toBe(600);
    expect(j).toMatchObject({ view: "low", size: 600 });
    expect(j.rows.map((x: any) => x.id)).toEqual([F1, "f3", "f6"]);
    ops.length = 0;
    const k = await (await get("?view=drop&size=99999")).json();
    expect(k).toMatchObject({ view: "open", size: 900 });
    ops.length = 0;
    await get("?view=words");
    expect(ops.find((o) => o.table === "product_feedback" && !o.opts)!.filters).toEqual([["not", "message", "is", null]]);
  });
  it("a viewer reads, and cannot manage", async () => {
    guardResult = { ok: true, session: as("viewer") };
    expect((await (await get()).json()).canManage).toBe(false);
  });
  it("the list failed — rows null and an error (not an empty inbox); one count failed — that view null, the summary null (not 0)", async () => {
    failWhen = (o) => o.table === "product_feedback" && (!o.opts || (o.filters.length === 1 && o.filters[0][0] === "eq" && o.filters[0][2] === "new"));
    const j = await (await get()).json();
    expect(j).toMatchObject({ rows: null, error: "המשוב לא נטען" });
    expect(j.counts).toEqual({ open: 4, new: null, low: 3, words: 3, done: 2, all: 6 });
    expect(j.summary).not.toBeNull();
    expect(ops.some((o) => o.table === "buildings")).toBe(false);
    ops.length = 0;
    failWhen = (o) => !!o.opts?.head && o.filters.some((f) => f[0] === "eq" && f[1] === "rating" && f[2] === 3);
    const k = await (await get()).json();
    expect(k.summary).toBeNull();
    expect(k.rows).not.toBeNull();
  });
  it("review #15: the building names failed — buildings null (the screen says the name did not load, not \"בניין\")", async () => {
    answers["select:buildings"] = { data: null, error: { message: "down" } };
    const j = await (await get()).json();
    expect(j.buildings).toBeNull();
    expect(j.rows).toHaveLength(4);
  });
});

describe("POST /api/feedback", () => {
  it("feedback.manage; read — with who and when; in the panel log without the content", async () => {
    answers["update:product_feedback"] = { data: { id: F1, status: "read" }, error: null };
    const r = await POST(req({ action: "status", id: F1, status: "read" }));
    expect(guardArgs[0]).toEqual({ permission: "feedback.manage" });
    expect(r.status).toBe(200);
    const u = ops.find((o) => o.kind === "update")!;
    expect(u.payload).toMatchObject({ status: "read", handled_by_email: "tal@bloc.co.il" });
    expect(typeof u.payload.handled_at).toBe("string");
    expect(u.filters).toEqual([["eq", "id", F1]]);
    expect(audits).toEqual([[as("admin"), "feedback_status", "product_feedback", F1, { status: "read" }]]);
  });
  it("back to new — clears who and when", async () => {
    answers["update:product_feedback"] = { data: { id: F1, status: "new" }, error: null };
    await POST(req({ action: "status", id: F1, status: "new" }));
    expect(ops.find((o) => o.kind === "update")!.payload).toEqual({ status: "new", handled_at: null, handled_by_email: null });
  });
  it("a note (trimmed; empty — null); the log keeps only the length", async () => {
    answers["update:product_feedback"] = { data: { id: F1, status: "new" }, error: null };
    await POST(req({ action: "note", id: F1, note: "  נוסף לרשימת התיקונים  " }));
    expect(ops.find((o) => o.kind === "update")!.payload).toEqual({ staff_note: "נוסף לרשימת התיקונים" });
    expect(audits[0][4]).toEqual({ note_length: 20 });
    ops.length = 0;
    await POST(req({ action: "note", id: F1, note: "   " }));
    expect(ops.find((o) => o.kind === "update")!.payload).toEqual({ staff_note: null });
  });
  it("not found — 404; a failed write — 500; a bad body — 400 before any write", async () => {
    answers["update:product_feedback"] = { data: null, error: null };
    expect((await POST(req({ action: "status", id: F1, status: "done" }))).status).toBe(404);
    answers["update:product_feedback"] = { data: null, error: { message: "down" } };
    expect((await POST(req({ action: "status", id: F1, status: "done" }))).status).toBe(500);
    ops.length = 0;
    expect((await POST(req({ action: "status", id: "x", status: "done" }))).status).toBe(400);
    expect((await POST(req({ action: "status", id: F1, status: "closed" }))).status).toBe(400);
    expect((await POST({ json: async () => { throw new Error("bad json"); } } as any)).status).toBe(400);
    expect(ops).toEqual([]);
    expect(audits).toEqual([]);
  });
  it("a viewer — the guard refuses, nothing written", async () => {
    guardResult = { ok: false, response: new Response(JSON.stringify({ error: "forbidden" }), { status: 403 }) };
    expect((await POST(req({ action: "status", id: F1, status: "done" }))).status).toBe(403);
    expect(ops).toEqual([]);
  });
});
