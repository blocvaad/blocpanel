// bloc PANEL-OPS-1 (החלטה 919; הבעלים 02/12: "admin ותמיכה, עד 14 יום"): הארכת ניסיון — trial.extend (תמיכה, מנהל, סופר-אדמין),
// קוד אישור, דרך bloc (/api/internal/trial-extend) עם השחקן מהסשן. הפאנל לא כותב ל-buildings; כל תשובה של bloc בעברית; היומן.
import { describe, it, expect, beforeEach, vi } from "vitest";

const SUPPORT = { id: "11111111-1111-4111-8111-111111111111", email: "support@bloc.test", full_name: "תמיכה", role: "support", auth_level: "mfa" };
let guardArgs: any[] = [];
let guardResult: any;
let stepUpOk = true;
let stepUpCalls = 0;
const calls: Array<{ path: string; payload: any }> = [];
const audits: any[][] = [];
let blocAnswer: any;

vi.mock("@/lib/guard", () => ({ guard: async (...a: any[]) => { guardArgs = a; return guardResult; } }));
vi.mock("@/lib/auth", () => ({ auditLog: async (...a: any[]) => { audits.push(a); } }));
vi.mock("@/lib/blocApi", () => ({ callBloc: async (path: string, payload: any) => { calls.push({ path, payload }); return blocAnswer; } }));
vi.mock("@/lib/stepUp", () => ({
  requireStepUp: () => { stepUpCalls++; return stepUpOk ? { ok: true } : { ok: false, response: Response.json({ error: "צריך קוד", code: "stepup_required" }, { status: 403 }) }; },
}));
vi.mock("@/lib/supabase", () => ({ adminClient: { from: () => { throw new Error("the panel must not touch buildings for a trial"); } } }));

import { POST } from "../route";
const BID = "22222222-2222-4222-8222-222222222222";
const ctx = (id = BID) => ({ params: Promise.resolve({ id }) });
const req = (body: any): any => ({ json: async () => body, headers: { get: (n: string) => (n === "x-forwarded-for" ? "1.2.3.4, 10.0.0.1" : null) } });
const BODY = { days: 7, reason: "הוועד ביקש עוד שבוע", expected_expires: "2026-12-05T10:00:00.000Z" };

beforeEach(() => {
  guardArgs = []; guardResult = { ok: true, session: SUPPORT };
  stepUpOk = true; stepUpCalls = 0; calls.length = 0; audits.length = 0;
  blocAnswer = { ok: true, status: 200, data: { ok: true, building: { id: BID, plan_expires: "2026-12-12T10:00:00.000Z" }, previous_expires: "2026-12-05T10:00:00.000Z", notified: true } };
});

describe("who may", () => {
  it("the guard asks for trial.extend; a refusal reaches neither bloc nor the log", async () => {
    await POST(req(BODY), ctx());
    expect(guardArgs[0]).toEqual({ permission: "trial.extend" });
    guardResult = { ok: false, response: new Response(null, { status: 403 }) };
    calls.length = 0; audits.length = 0;
    expect((await POST(req(BODY), ctx())).status).toBe(403);
    expect(calls).toHaveLength(0);
    expect(audits).toHaveLength(0);
  });
  it("the body first (400 before any code), then the step-up (403 stepup_required before bloc)", async () => {
    for (const body of [{ days: 15, reason: "סיבה ארוכה" }, { days: 0, reason: "סיבה ארוכה" }, { days: 7, reason: "abc" }, { days: 7 }, { ...BODY, extra: 1 }]) {
      const r = await POST(req(body), ctx());
      expect(r.status, JSON.stringify(body)).toBe(400);
      expect((await r.json()).error).toMatch(/[א-ת]/);
    }
    expect(stepUpCalls).toBe(0);
    stepUpOk = false;
    const r = await POST(req(BODY), ctx());
    expect(r.status).toBe(403);
    expect((await r.json()).code).toBe("stepup_required");
    expect(calls).toHaveLength(0);
  });
  it("a bad building id → 400", async () => {
    expect((await POST(req(BODY), ctx("x"))).status).toBe(400);
  });
});

describe("through bloc", () => {
  it("sends the session's actor (support), the building, days, reason and what the screen saw; logs TRIAL_EXTENDED", async () => {
    const r = await POST(req(BODY), ctx(BID.toUpperCase()));
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true, plan_expires: "2026-12-12T10:00:00.000Z", previous_expires: "2026-12-05T10:00:00.000Z", notified: true });
    expect(calls).toEqual([{ path: "/api/internal/trial-extend", payload: {
      action: "extend", actor: { id: SUPPORT.id, email: SUPPORT.email, role: "support" }, building_id: BID, days: 7, reason: "הוועד ביקש עוד שבוע",
      expected_expires: "2026-12-05T10:00:00.000Z",
    } }]);
    expect(audits).toEqual([[SUPPORT, "TRIAL_EXTENDED", "building", BID,
      { days: 7, reason: "הוועד ביקש עוד שבוע", previous_expires: "2026-12-05T10:00:00.000Z", new_expires: "2026-12-12T10:00:00.000Z", notified: true }, "1.2.3.4"]]);
  });
  // sql_missing (503) נרשם כ-UNKNOWN: ב-bloc הוא יכול לבוא גם אחרי כתיבת התוקף והחזרתו (trial.ts), אז היומן לא מניח ש"לא קרה כלום".
  it("each bloc refusal in Hebrew, logged as MONEY_ACTION_FAILED with the code (sql_missing — UNKNOWN)", async () => {
    const cases: Array<[number, string, RegExp]> = [
      [409, "already_extended", /כבר הוארך/], [409, "not_trial", /לא בתקופת ניסיון/], [409, "trial_ended", /לפני יותר משבוע/],
      [409, "too_short", /בחרו יותר ימים/], [409, "changed", /השתנה מאז/], [409, "paying_subscription", /מנוי בחיוב/],
      [409, "company_covered", /חברת הניהול/], [404, "not_found", /לא נמצא/], [403, "forbidden", /לתמיכה, למנהל ולסופר-אדמין/],
      [503, "read_failed", /לא הצלחנו לבדוק/], [503, "write_failed", /השמירה ב-bloc נכשלה/], [503, "sql_missing", /SQL 276/],
    ];
    for (const [status, code, text] of cases) {
      audits.length = 0;
      blocAnswer = { ok: false, status, code, error: "x" };
      const r = await POST(req(BODY), ctx());
      expect([code, r.status]).toEqual([code, status]);
      expect([code, (await r.json()).error]).toEqual([code, expect.stringMatching(text)]);
      expect([code, audits[0][1]]).toEqual([code, code === "sql_missing" ? "MONEY_ACTION_UNKNOWN" : "MONEY_ACTION_FAILED"]);
      expect(audits[0][4]).toMatchObject({ action: "TRIAL_EXTENDED", code, days: 7 });
    }
  });
  it("no answer in time → MONEY_ACTION_UNKNOWN (it may have happened); a 2xx without the row → bad_shape, logged unknown", async () => {
    blocAnswer = { ok: false, status: 504, code: "TIMEOUT", error: "bloc לא ענה בזמן" };
    await POST(req(BODY), ctx());
    expect(audits[0][1]).toBe("MONEY_ACTION_UNKNOWN");
    audits.length = 0;
    blocAnswer = { ok: true, status: 200, data: {} };
    const r = await POST(req(BODY), ctx());
    expect(r.status).toBe(502);
    expect((await r.json()).code).toBe("bad_shape");
    expect(audits[0][1]).toBe("MONEY_ACTION_UNKNOWN");
  });
});
