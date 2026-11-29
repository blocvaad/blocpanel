// bloc LAUNCH-2 (שלב 11, החלטה 776): לוח "בניינים חדשים" בפאנל — GET בלבד.
//   • buildings.read; המצב מ-bloc החתום כמו שהוא; כשל ב-bloc / תשובה בלי הצורה — snapshot null עם הסיבה (לא רשימה ריקה); no-store.
import { describe, it, expect, beforeEach, vi } from "vitest";

let guardResult: any;
let guardArgs: any[] = [];
const calls: Array<{ path: string; payload: any; opts?: any }> = [];
let blocAnswer: any;

vi.mock("@/lib/guard", () => ({ guard: async (...a: any[]) => { guardArgs = a; return guardResult; } }));
vi.mock("@/lib/blocApi", () => ({ callBloc: async (path: string, payload: any, opts?: any) => { calls.push({ path, payload, opts }); return blocAnswer; } }));

import { GET, maxDuration } from "../route";

const SNAP = { generatedAt: "2026-11-29T10:00:00Z", days: 30, buildings: [], summary: { total: 0, fresh: 0, moving: 0, quiet: 0, done: 0, unknown: 0 }, trialsEnding: [], checkout: "launch", failed: [] };

beforeEach(() => {
  guardResult = { ok: true, session: { id: "a", email: "tal@bloc.co.il", full_name: "טל", role: "viewer", auth_level: "mfa" } };
  guardArgs = []; calls.length = 0;
  blocAnswer = { ok: true, status: 200, data: { ok: true, snapshot: SNAP } };
});

describe("GET /api/new-buildings", () => {
  it("buildings.read (a viewer too); the signed snapshot from bloc as is; no-store", async () => {
    const r = await GET();
    expect(guardArgs[0]).toEqual({ permission: "buildings.read" });
    // review #5: bloc builds the board for up to 60 seconds — the panel waits 55 (not the default 25) and may run 60
    expect(calls).toEqual([{ path: "/api/internal/new-buildings", payload: {}, opts: { timeoutMs: 55_000 } }]);
    expect(maxDuration).toBe(60);
    expect(r.headers.get("Cache-Control")).toBe("no-store");
    expect(await r.json()).toEqual({ snapshot: SNAP, snapshotError: null });
  });
  it("not allowed — the guard's answer, bloc is not called", async () => {
    guardResult = { ok: false, response: new Response(JSON.stringify({ error: "forbidden" }), { status: 403 }) };
    expect((await GET()).status).toBe(403);
    expect(calls).toEqual([]);
  });
  it("bloc failed — snapshot null with the reason; an answer without the shape — null too", async () => {
    blocAnswer = { ok: false, status: 504, error: "bloc לא ענה בזמן", code: "TIMEOUT" };
    expect(await (await GET()).json()).toEqual({ snapshot: null, snapshotError: "bloc לא ענה בזמן" });
    blocAnswer = { ok: true, status: 200, data: { ok: true, snapshot: { buildings: [] } } };
    expect(await (await GET()).json()).toEqual({ snapshot: null, snapshotError: "תשובה לא צפויה מ-bloc" });
  });
});
