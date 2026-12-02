// bloc SUPPLIER-3 (SQL 275; החלטות 903–904): הבקשות של ספקים לבדיקת ביקורת בפאנל — דרך bloc החתום בלבד.
//   • התור: content_reports.read; הסינון מהכתובת ל-bloc; no-store; לא הותקן — 503; כשל — 502 עם המשפט (לא "אין בקשות").
//   • פעולות: content_reports.manage; הצלחה רק כש-bloc ענה בצורה הנכונה; ההערה עצמה לא נכנסת ליומן הפאנל; decided — המשפט.
//   • הבדיקה של מה ש-bloc מחזיר: רק הצורה הנכונה (מזהים, מצב, כוכבים 1–5, עותק עד 1,200), בלי מזהים של אנשים.
import { describe, it, expect, beforeEach, vi } from "vitest";

let guardResult: any;
let guardArgs: any[] = [];
const calls: Array<{ path: string; payload: any }> = [];
const audits: any[][] = [];
let blocAnswer: any;

vi.mock("@/lib/guard", () => ({ guard: async (...a: any[]) => { guardArgs = a; return guardResult; } }));
vi.mock("@/lib/auth", () => ({ auditLog: async (...a: any[]) => { audits.push(a); } }));
vi.mock("@/lib/blocApi", () => ({ callBloc: async (path: string, payload: any) => { calls.push({ path, payload }); return blocAnswer; } }));
vi.mock("@/lib/supabase", () => ({ adminClient: { from: () => { throw new Error("no direct db"); } } }));

import { GET, POST } from "../route";
import { changedSince, parseRrList, reviewByText, rrApiUrl, rrDoneText, rrFailure, rrFilterOf, rrListBody } from "@/lib/reviewReports";

const R1 = "e0000000-0000-4000-8000-000000000001";
const REV = "d0000000-0000-4000-8000-000000000001";
const SP = "50000000-0000-4000-8000-000000000001";
const req = (body: any): any => ({ json: async () => body, headers: { get: () => "1.2.3.4, 5.6.7.8" } });
const getReq = (qs: string): any => ({ nextUrl: new URL(`https://panel.local/api/review-reports${qs}`), headers: { get: () => null } });
const as = (role: string) => ({ id: "44444444-4444-4444-8444-444444444444", email: "tal@bloc.co.il", full_name: "טל", role, auth_level: "mfa" });
const ITEM = {
  id: R1, status: "open", reason: "false", reason_label: "לא נכונה עובדתית", note: "לא איחרתי", snapshot: "★2 · איחר בשעתיים",
  created_at: "2026-12-01T08:00:00Z", decided_at: null, decided_by: null, decision_note: null,
  supplier: { id: SP, name: "אינסטלציה כהן" },
  review: { id: REV, rating: 2, comment: "איחר בשעתיים", updated_at: "2026-11-30T08:00:00Z", hidden: false, by: { kind: "building", name: "השקד 4" } },
};

beforeEach(() => {
  guardResult = { ok: true, session: as("admin") };
  guardArgs = []; calls.length = 0; audits.length = 0;
  blocAnswer = { ok: true, status: 200, data: { ok: true, changed: true } };
});

describe("GET /api/review-reports — the queue", () => {
  it("content_reports.read; the filter from the address; no-store; not installed — 503; a failure — 502 with the sentence", async () => {
    blocAnswer = { ok: true, status: 200, data: { ok: true, items: [ITEM], open_total: 1, truncated: false } };
    let res: any = await GET(getReq("?status=all&x=1"));
    expect(guardArgs[0]).toEqual({ permission: "content_reports.read" });
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const body = await res.json();
    expect(body).toMatchObject({ state: "ok", openTotal: 1, truncated: false });
    expect(body.items[0]).toMatchObject({ id: R1, reason: "false", supplier: { name: "אינסטלציה כהן" }, review: { rating: 2, by: { kind: "building", name: "השקד 4" } } });
    expect(calls[0]).toEqual({ path: "/api/internal/review-reports", payload: { actor: expect.objectContaining({ role: "admin" }), action: "list", status: "all" } });
    blocAnswer = { ok: false, status: 503, code: "sql_missing", error: "x" };
    expect(((await GET(getReq(""))) as any).status).toBe(503);
    blocAnswer = { ok: false, status: 500, code: "failed", error: "x" };
    res = await GET(getReq(""));
    expect(res.status).toBe(502);
    expect((await res.json()).message).toBe("הקריאה מ-bloc נכשלה. נסו שוב.");
    blocAnswer = { ok: true, status: 200, data: { ok: true, items: "nope" } };
    expect(((await GET(getReq(""))) as any).status).toBe(502);
  });
  it("a viewer is stopped by the guard (no bloc call)", async () => {
    guardResult = { ok: false, response: new Response(JSON.stringify({ error: "x" }), { status: 403 }) };
    expect(((await GET(getReq(""))) as any).status).toBe(403);
    expect(calls).toEqual([]);
  });
});

describe("POST /api/review-reports — hide / keep", () => {
  it("content_reports.manage; to bloc with the staff member, the id and the trimmed note; the panel log without the note itself", async () => {
    const res: any = await POST(req({ action: "hide", id: R1, note: "  השמצה  " }));
    expect(guardArgs[0]).toEqual({ permission: "content_reports.manage" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, action: "hide", changed: true });
    expect(calls[0]).toEqual({ path: "/api/internal/review-reports", payload: { actor: expect.objectContaining({ email: "tal@bloc.co.il" }), action: "hide", id: R1, note: "השמצה" } });
    expect(audits).toEqual([[expect.anything(), "REVIEW_REPORT_HIDE", "review_report", R1, { has_note: true }, "1.2.3.4"]]);
    expect(JSON.stringify(audits)).not.toContain("השמצה");
  });
  it("keep without a note; a bad body — 400 before bloc", async () => {
    await POST(req({ action: "keep", id: R1 }));
    expect(calls[0].payload).toEqual({ actor: expect.anything(), action: "keep", id: R1 });
    expect(audits[0][1]).toBe("REVIEW_REPORT_KEEP");
    calls.length = 0;
    for (const b of [{ action: "delete", id: R1 }, { action: "hide", id: "nope" }, { action: "keep", id: R1, extra: 1 }, { action: "hide", id: R1, note: "x".repeat(301) }]) {
      expect(((await POST(req(b))) as any).status).toBe(400);
    }
    expect(calls).toEqual([]);
  });
  it("already decided — 409 with the sentence (BLOC_ACTION_FAILED); bloc unclear (timeout / 500 / bad shape) — never a success", async () => {
    blocAnswer = { ok: false, status: 409, code: "decided", error: "decided" };
    let res: any = await POST(req({ action: "keep", id: R1 }));
    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe("כבר הוחלט על הבקשה הזו (אולי בידי איש צוות אחר). רעננו את הרשימה.");
    expect(audits[0][1]).toBe("BLOC_ACTION_FAILED");
    audits.length = 0;
    blocAnswer = { ok: false, status: 0, code: "TIMEOUT", error: "x" };
    res = await POST(req({ action: "hide", id: R1 }));
    expect((await res.json()).error).toBe("לא ברור אם הפעולה בוצעה. רעננו את הדף.");
    expect(audits[0][1]).toBe("BLOC_ACTION_UNKNOWN");
    blocAnswer = { ok: false, status: 500, code: "failed", error: "x" };
    expect((await ((await POST(req({ action: "hide", id: R1 }))) as any).json()).error).toBe("לא ברור אם הפעולה בוצעה. רעננו את הדף.");
    audits.length = 0;
    blocAnswer = { ok: true, status: 200, data: { ok: true } };
    res = await POST(req({ action: "hide", id: R1 }));
    expect(res.status).toBe(502);
    expect(audits[0][1]).toBe("BLOC_ACTION_UNKNOWN");
  });
  it("a viewer / an admin without manage is stopped by the guard", async () => {
    guardResult = { ok: false, response: new Response(JSON.stringify({ error: "x" }), { status: 403 }) };
    expect(((await POST(req({ action: "hide", id: R1 }))) as any).status).toBe(403);
    expect(calls).toEqual([]);
  });
});

describe("lib/reviewReports", () => {
  it("only the right shape: a bad id / status / supplier drops the row; stars 1–5; the snapshot capped; unknown reason → other", () => {
    const l = parseRrList({ ok: true, items: [
      ITEM,
      { ...ITEM, id: "nope" },
      { ...ITEM, id: "e0000000-0000-4000-8000-000000000002", status: "maybe" },
      { ...ITEM, id: "e0000000-0000-4000-8000-000000000003", supplier: { id: "x" } },
      { ...ITEM, id: "e0000000-0000-4000-8000-000000000004", reason: "angry", snapshot: "x".repeat(2000), review: { ...ITEM.review, rating: 9 } },
    ], open_total: 3 })!;
    expect(l.items.map((i) => i.id)).toEqual([R1, "e0000000-0000-4000-8000-000000000004"])
    expect(l.items[1]).toMatchObject({ reason: "other", review: { rating: 5 } });
    expect(l.items[1].snapshot).toHaveLength(1200);
    expect(l.openTotal).toBe(3);
    expect(parseRrList({ ok: true })).toBeNull();
    expect(parseRrList({ items: [] })).toBeNull();
    // a deleted review — null; a company — "חברת ניהול"
    expect(parseRrList({ ok: true, items: [{ ...ITEM, review: null }] })!.items[0].review).toBeNull();
    expect(reviewByText({ ...ITEM.review, by: { kind: "company", name: "אלפא ניהול" } } as never)).toBe("חברת ניהול: אלפא ניהול");
  });
  it("changed since the request: deleted / edited after / unchanged", () => {
    const [i] = parseRrList({ ok: true, items: [ITEM] })!.items;
    expect(changedSince(i)).toBeNull();
    expect(changedSince({ ...i, review: { ...i.review!, updated_at: "2026-12-02T08:00:00Z" } })).toBe("edited");
    expect(changedSince({ ...i, review: null })).toBe("deleted");
  });
  it("the filter, the body, the url; the done sentences; the failures", () => {
    expect(rrFilterOf({})).toEqual({ status: "open" });
    expect(rrFilterOf({ status: ["closed"] })).toEqual({ status: "closed" });
    expect(rrFilterOf({ status: "nope" })).toEqual({ status: "open" });
    expect(rrListBody({ status: "all" })).toEqual({ action: "list", status: "all" });
    expect(rrApiUrl({ status: "closed" })).toBe("/api/review-reports?status=closed");
    expect(rrDoneText("hide")).toContain("הספק ומי שכתב קיבלו הודעה");
    expect(rrDoneText("keep")).toContain("הספק קיבל הודעה");
    expect(rrFailure({ status: 403, error: "x", code: "forbidden" }, "read").error).toBe("אין הרשאה לבקשות לבדיקת ביקורת.");
    expect(rrFailure({ status: 404, error: "x", code: "not_found" }, "action").error).toBe("הבקשה לא נמצאה. רעננו את הרשימה.");
    expect(rrFailure({ status: 503, error: "x", code: "sql_missing" }, "read").error).toContain("SQL 275");
  });
});
