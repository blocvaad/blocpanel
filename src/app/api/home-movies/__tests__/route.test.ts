// bloc HOME-12 (החלטה 947): "סרט הערב" — GET home_studio.read (כולם בצוות), POST home_studio.manage (מנהל ומעלה), הכל דרך bloc
// (/api/internal/home-movies) עם השחקן מהסשן; יומן הפאנל לכל שמירה / מחיקה / כשל; הצלחה רק כש-bloc ענה בצורה המוכרת.
import { describe, it, expect, beforeEach, vi } from "vitest";

const ADMIN = { id: "11111111-1111-4111-8111-111111111111", email: "admin@bloc.test", full_name: "מנהל", role: "admin", auth_level: "mfa" };
const VIEWER = { ...ADMIN, id: "33333333-3333-4333-8333-333333333333", email: "viewer@bloc.test", role: "viewer" };
const ID = "9f000000-0000-4000-8000-000000000001";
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
const MOVIE = { id: ID, show_on: "2026-12-04", title: "הדרך הביתה", year: 2025, genre: "הרפתקה", ages: "לכל המשפחה", blurb: null, youtube_id: "dQw4w9WgXcQ", preview_start: 30, trailer_length: "2:31", updated_at: "2026-12-03T10:00:00Z" };
const SAVE = { action: "save", show_on: "2026-12-04", title: "הדרך הביתה", year: 2025, genre: "הרפתקה", ages: "לכל המשפחה", blurb: null, youtube: "https://youtu.be/dQw4w9WgXcQ", preview_start: 30, trailer_length: "2:31" };
const ACTOR = { id: ADMIN.id, email: ADMIN.email, role: "admin" };

beforeEach(() => {
  guardArgs = []; guardResult = { ok: true, session: ADMIN }; calls.length = 0; audits.length = 0;
  blocAnswer = { ok: true, status: 200, data: { ok: true, movies: [MOVIE] } };
});

describe("GET", () => {
  it("home_studio.read; the list from bloc with the actor; canManage by role; no-store", async () => {
    const r = await GET();
    expect(guardArgs[0]).toEqual({ permission: "home_studio.read" });
    expect(calls[0]).toEqual({ path: "/api/internal/home-movies", payload: { action: "list", actor: ACTOR } });
    const j = await r.json();
    expect(j).toEqual({ movies: [MOVIE], canManage: true });
    expect(r.headers.get("cache-control")).toBe("no-store");
    guardResult = { ok: true, session: VIEWER };
    expect((await (await GET()).json()).canManage).toBe(false);
  });
  it("a row in a strange shape is left out; no list at all → 502; bloc failed → its words (SQL 278 missing)", async () => {
    blocAnswer = { ok: true, status: 200, data: { ok: true, movies: [MOVIE, { ...MOVIE, youtube_id: "<script>" }, null] } };
    expect((await (await GET()).json()).movies).toEqual([MOVIE]);
    blocAnswer = { ok: true, status: 200, data: { ok: true } };
    expect((await GET()).status).toBe(502);
    blocAnswer = { ok: false, status: 503, code: "sql_missing", error: "x" };
    const r = await GET();
    expect(r.status).toBe(503);
    // bloc HOME-13: the screen names both migrations (278 made the table, 279 adds the automatic movie)
    expect(await r.json()).toEqual({ error: "SQL 278 או 279 עוד לא רץ ב-bloc. אחרי שהם רצים, סרט הערב יעבוד מכאן.", code: "sql_missing" });
  });
  it("the guard refuses → its answer, bloc is not called", async () => {
    guardResult = { ok: false, response: new Response("no", { status: 403 }) };
    expect((await GET()).status).toBe(403);
    expect(calls).toHaveLength(0);
  });
});

describe("POST", () => {
  it("home_studio.manage; save → bloc with the actor; logged with the day and the title", async () => {
    blocAnswer = { ok: true, status: 200, data: { ok: true, movie: MOVIE, created: true } };
    const r = await POST(req(SAVE));
    expect(guardArgs[0]).toEqual({ permission: "home_studio.manage" });
    expect(r.status).toBe(200);
    expect(calls[0]).toEqual({ path: "/api/internal/home-movies", payload: { ...SAVE, actor: ACTOR } });
    expect(await r.json()).toEqual({ ok: true, movie: MOVIE, created: true });
    expect(audits).toEqual([[ADMIN, "HOME_MOVIE_SAVED", "home_movie", ID, { show_on: "2026-12-04", title: "הדרך הביתה", created: true }, "5.6.7.8"]]);
  });
  it("delete → bloc; logged; an answer without ok → 502 and no log of success", async () => {
    blocAnswer = { ok: true, status: 200, data: { ok: true, deleted: true } };
    const r = await POST(req({ action: "delete", id: ID }));
    expect(r.status).toBe(200);
    expect(audits).toEqual([[ADMIN, "HOME_MOVIE_DELETED", "home_movie", ID, {}, "5.6.7.8"]]);
    audits.length = 0;
    blocAnswer = { ok: true, status: 200, data: { deleted: true } };
    expect((await POST(req({ action: "delete", id: ID }))).status).toBe(502);
    expect(audits).toEqual([]);
  });
  it("bloc refused → HOME_MOVIE_FAILED with its code, and the Hebrew sentence (a taken day → 409)", async () => {
    blocAnswer = { ok: false, status: 409, code: "day_taken", error: "day_taken" };
    const r = await POST(req({ ...SAVE, id: ID }));
    expect(r.status).toBe(409);
    expect((await r.json()).error).toContain("כבר יש סרט ביום הזה");
    expect(audits).toEqual([[ADMIN, "HOME_MOVIE_FAILED", "home_movie", ID, { action: "save", code: "day_taken", status: 409 }, "5.6.7.8"]]);
  });
  it("a save answered in a strange shape → 502 'maybe saved', logged as failed", async () => {
    blocAnswer = { ok: true, status: 200, data: { ok: true, movie: { id: ID } } };
    const r = await POST(req(SAVE));
    expect(r.status).toBe(502);
    expect((await r.json()).error).toContain("וייתכן שהסרט נשמר");
    expect(audits[0][1]).toBe("HOME_MOVIE_FAILED");
    expect(audits[0][4]).toEqual({ action: "save", code: "bad_shape" });
  });
  it("an invalid body → 400 before bloc; a viewer (the guard) → refused before bloc", async () => {
    for (const bad of [{ ...SAVE, title: "" }, { ...SAVE, extra: 1 }, { action: "list" }, { action: "delete", id: "x" }, null]) {
      const r = await POST(req(bad));
      expect(r.status, JSON.stringify(bad)).toBe(400);
    }
    expect(calls).toHaveLength(0);
    guardResult = { ok: false, response: new Response("no", { status: 403 }) };
    expect((await POST(req(SAVE))).status).toBe(403);
    expect(calls).toHaveLength(0);
  });
});
