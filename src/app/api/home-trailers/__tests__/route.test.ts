// bloc HOME-14 (החלטה 980): הטריילרים של המדף — GET home_studio.read (כולם בצוות), POST home_studio.manage (מנהל ומעלה), הכל דרך bloc
// (/api/internal/home-movies) עם השחקן מהסשן; יומן הפאנל לכל שמירה / הורדה / כשל; הצלחה רק כש-bloc ענה בצורה המוכרת.
import { describe, it, expect, beforeEach, vi } from "vitest";

const ADMIN = { id: "11111111-1111-4111-8111-111111111111", email: "admin@bloc.test", full_name: "מנהל", role: "admin", auth_level: "mfa" };
const VIEWER = { ...ADMIN, id: "33333333-3333-4333-8333-333333333333", email: "viewer@bloc.test", role: "viewer" };
let guardArgs: any[] = [];
let guardResult: any;
const calls: Array<{ path: string; payload: any; opts?: any }> = [];
const audits: any[][] = [];
let blocAnswer: any;

vi.mock("@/lib/guard", () => ({ guard: async (...a: any[]) => { guardArgs = a; return guardResult; } }));
vi.mock("@/lib/auth", () => ({ auditLog: async (...a: any[]) => { audits.push(a); } }));
vi.mock("@/lib/blocApi", () => ({ callBloc: async (path: string, payload: any, opts?: any) => { calls.push(opts ? { path, payload, opts } : { path, payload }); return blocAnswer; } }));

import { GET, POST, maxDuration } from "../route";
const req = (body: any): any => ({ json: async () => body, headers: { get: (n: string) => (n === "x-forwarded-for" ? "5.6.7.8" : null) } });
const T = { youtube_id: "AAAAAAAAAA1", source: "rss", length: "2:31", state: "ok", found_at: "2026-12-01T06:00:00Z", checked_at: null };
const MOVIE = { key: "hexed", title: "הקס: עולם מכושף", year: 2026, group: "new", release: "2026-12-03", official: true, trailer: T };
const ACTOR = { id: ADMIN.id, email: ADMIN.email, role: "admin" };

beforeEach(() => {
  guardArgs = []; guardResult = { ok: true, session: ADMIN }; calls.length = 0; audits.length = 0;
  blocAnswer = { ok: true, status: 200, data: { ok: true, trailers: [MOVIE] } };
});

describe("GET", () => {
  it("home_studio.read; the list from bloc with the actor; canManage by role; no-store", async () => {
    const r = await GET();
    expect(guardArgs[0]).toEqual({ permission: "home_studio.read" });
    expect(calls[0]).toEqual({ path: "/api/internal/home-movies", payload: { action: "trailers", actor: ACTOR } });
    expect(await r.json()).toEqual({ movies: [MOVIE], canManage: true });
    expect(r.headers.get("cache-control")).toBe("no-store");
    guardResult = { ok: true, session: VIEWER };
    expect((await (await GET()).json()).canManage).toBe(false);
  });
  it("a row in a strange shape is left out; no list → 502; before SQL 280 → its words; the guard refuses → bloc not called", async () => {
    blocAnswer = { ok: true, status: 200, data: { ok: true, trailers: [MOVIE, { ...MOVIE, key: "<x>" }, null] } };
    expect((await (await GET()).json()).movies).toEqual([MOVIE]);
    blocAnswer = { ok: true, status: 200, data: { ok: true } };
    expect((await GET()).status).toBe(502);
    blocAnswer = { ok: false, status: 503, code: "sql_missing", error: "x" };
    const r = await GET();
    expect(r.status).toBe(503);
    expect(await r.json()).toEqual({ error: "SQL 280 עוד לא רץ ב-bloc. אחרי שהוא רץ, הטריילרים של המדף יופיעו כאן.", code: "sql_missing" });
    calls.length = 0;
    guardResult = { ok: false, response: new Response("no", { status: 403 }) };
    expect((await GET()).status).toBe(403);
    expect(calls).toHaveLength(0);
  });
});

describe("POST", () => {
  it("home_studio.manage; set → bloc with the actor; logged with the movie and the video", async () => {
    blocAnswer = { ok: true, status: 200, data: { ok: true, trailer: { key: "hexed", ...T, source: "panel" } } };
    const r = await POST(req({ action: "set_trailer", key: "hexed", youtube: "https://youtu.be/AAAAAAAAAA1", length: "2:31" }));
    expect(guardArgs[0]).toEqual({ permission: "home_studio.manage" });
    expect(calls[0]).toEqual({ path: "/api/internal/home-movies", payload: { action: "set_trailer", key: "hexed", youtube: "https://youtu.be/AAAAAAAAAA1", length: "2:31", actor: ACTOR } });
    expect(r.status).toBe(200);
    expect(audits).toEqual([[ADMIN, "HOME_TRAILER_SET", "home_trailer", "hexed", { youtube_id: "AAAAAAAAAA1" }, "5.6.7.8"]]);
  });
  it("clear → bloc; logged", async () => {
    blocAnswer = { ok: true, status: 200, data: { ok: true, cleared: true } };
    const r = await POST(req({ action: "clear_trailer", key: "hexed" }));
    expect(r.status).toBe(200);
    expect(audits).toEqual([[ADMIN, "HOME_TRAILER_CLEARED", "home_trailer", "hexed", {}, "5.6.7.8"]]);
  });
  it("bloc refused → its words and the log of the failure; a strange success → 502 and the log, maybe saved", async () => {
    blocAnswer = { ok: false, status: 400, code: "youtube_invalid", error: "youtube_invalid" };
    const r = await POST(req({ action: "set_trailer", key: "hexed", youtube: "https://vimeo.com/12345678", length: null }));
    expect(r.status).toBe(400);
    expect((await r.json()).error).toContain("הקישור ליוטיוב לא מזוהה");
    expect(audits[0]).toEqual([ADMIN, "HOME_TRAILER_FAILED", "home_trailer", "hexed", { action: "set_trailer", code: "youtube_invalid", status: 400 }, "5.6.7.8"]);
    audits.length = 0;
    blocAnswer = { ok: true, status: 200, data: { ok: true, trailer: { youtube_id: "<x>" } } };
    const s = await POST(req({ action: "set_trailer", key: "hexed", youtube: "AAAAAAAAAA1", length: null }));
    expect(s.status).toBe(502);
    expect((await s.json()).error).toContain("וייתכן שהטריילר נשמר");
    expect(audits[0][1]).toBe("HOME_TRAILER_FAILED");
  });
  it("a bad body → 400 before bloc; the guard refuses → bloc not called", async () => {
    const r = await POST(req({ action: "set_trailer", key: "Hexed!", youtube: "AAAAAAAAAA1", length: null }));
    expect(r.status).toBe(400);
    guardResult = { ok: false, response: new Response("no", { status: 403 }) };
    expect((await POST(req({ action: "clear_trailer", key: "hexed" }))).status).toBe(403);
    expect(calls).toHaveLength(0);
  });
});

// panel 49 (bloc HOME-15, החלטה 998): "חיפוש עכשיו" — מנהל ומעלה, דרך bloc עם השחקן, מחכים עד 55 שניות; יומן לכל ריצה ולכל כשל.
describe("POST find_trailers", () => {
  it("home_studio.manage; bloc runs the search with the actor and a long wait; what was found and the log", async () => {
    blocAnswer = { ok: true, status: 200, data: { ok: true, found: { rss: 2, api: 5, gone: 1, checked: 30 }, key: true } };
    const r = await POST(req({ action: "find_trailers" }));
    expect(guardArgs[0]).toEqual({ permission: "home_studio.manage" });
    expect(calls).toEqual([{ path: "/api/internal/home-movies", payload: { action: "find_trailers", actor: ACTOR }, opts: { timeoutMs: 55_000 } }]);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true, found: { rss: 2, api: 5, gone: 1, checked: 30 }, key: true });
    expect(audits).toEqual([[ADMIN, "HOME_TRAILERS_FOUND", "home_trailer", "all", { rss: 2, api: 5, gone: 1, checked: 30, key: true }, "5.6.7.8"]]);
    expect(maxDuration).toBe(60);
  });
  it("no key in bloc → key false; extra fields from bloc are not passed on", async () => {
    blocAnswer = { ok: true, status: 200, data: { ok: true, found: { rss: 1, api: 0, gone: 0, checked: 2, secret: "x" }, key: "yes" } };
    expect(await (await POST(req({ action: "find_trailers" }))).json()).toEqual({ ok: true, found: { rss: 1, api: 0, gone: 0, checked: 2 }, key: false });
  });
  it("bloc failed / did not answer in time → its words and the log of the failure; a strange answer → 502 and the log", async () => {
    blocAnswer = { ok: false, status: 504, code: "TIMEOUT", error: "bloc לא ענה בזמן. ייתכן שהפעולה בוצעה — רעננו לפני שמנסים שוב." };
    const r = await POST(req({ action: "find_trailers" }));
    expect(r.status).toBe(504);
    expect(audits[0]).toEqual([ADMIN, "HOME_TRAILER_FAILED", "home_trailer", "all", { action: "find_trailers", code: "TIMEOUT", status: 504 }, "5.6.7.8"]);
    audits.length = 0;
    blocAnswer = { ok: false, status: 503, code: "sql_missing", error: "sql_missing" };
    const m = await POST(req({ action: "find_trailers" }));
    expect(m.status).toBe(503);
    expect((await m.json()).error).toContain("SQL 280");
    audits.length = 0;
    blocAnswer = { ok: true, status: 200, data: { ok: true, found: { rss: -1 } } };
    const s = await POST(req({ action: "find_trailers" }));
    expect(s.status).toBe(502);
    expect(audits[0]).toEqual([ADMIN, "HOME_TRAILER_FAILED", "home_trailer", "all", { action: "find_trailers", code: "bad_shape" }, "5.6.7.8"]);
  });
  it("a viewer: the guard refuses → bloc not called; a key in the body → 400 before bloc", async () => {
    guardResult = { ok: false, response: new Response("no", { status: 403 }) };
    expect((await POST(req({ action: "find_trailers" }))).status).toBe(403);
    guardResult = { ok: true, session: ADMIN };
    expect((await POST(req({ action: "find_trailers", key: "hexed" }))).status).toBe(400);
    expect(calls).toHaveLength(0);
  });
});
