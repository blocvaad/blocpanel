// bloc PAY-HYP-2b (החלטה 1113): POST /api/billing/refunds — רישום החזר שנעשה בפורטל של Hyp. billing.manage (סופר-אדמין);
// zod לפני bloc; הבקשה החתומה ל-bloc (record_refund) עם מי שמחובר; תשובת bloc עוברת כמו שהיא (סטטוס, קוד, עברית); כל רישום
// (גם "כבר נרשם") נכנס ליומן; כשל — בלי יומן.
import { describe, it, expect, beforeEach, vi } from "vitest";
import { NextResponse } from "next/server";

let guardImpl: (o: any) => any;
let blocAnswer: any;
const blocCalls: any[] = [];
const audits: any[] = [];
vi.mock("@/lib/guard", () => ({ guard: async (o: any) => guardImpl(o) }));
vi.mock("@/lib/auth", () => ({ auditLog: async (...a: any[]) => { audits.push(a); } }));
vi.mock("@/lib/blocApi", () => ({ callBloc: async (path: string, payload: any) => { blocCalls.push({ path, payload }); return blocAnswer; } }));

const ORDER = "e0000000-0000-4000-8000-000000000001";
const session = { id: "s1", email: "tal@bloc.test", role: "superadmin", name: "טל" };
const base = { order_id: ORDER, amount_agorot: 4646, hyp_ref: "99001122", effect: "end", note: "הוחזר בפורטל של Hyp, ימים שלא נוצלו" };
const post = async (body: unknown) => (await import("../route")).POST({ json: async () => body } as any);

beforeEach(() => {
  guardImpl = () => ({ ok: true, session });
  blocAnswer = { ok: true, status: 200, data: { ok: true, result: "recorded", effect: "ended", refund_id: "r1", access_ended: true } };
  blocCalls.length = 0; audits.length = 0;
});

describe("who may record", () => {
  it("asks guard for billing.manage; a refusal stops everything", async () => {
    let asked: any;
    guardImpl = (o) => { asked = o; return { ok: false, response: NextResponse.json({ error: "אין הרשאה" }, { status: 403 }) }; };
    expect((await post(base)).status).toBe(403);
    expect(asked).toEqual({ permission: "billing.manage" });
    expect(blocCalls).toEqual([]); expect(audits).toEqual([]);
  });
});

describe("validation — 400 before bloc", () => {
  it.each([
    ["not a uuid", { order_id: "x" }],
    ["amount 0", { amount_agorot: 0 }],
    ["amount with a fraction of an agora", { amount_agorot: 46.5 }],
    ["amount as text", { amount_agorot: "4646" }],
    ["over ₪100,000", { amount_agorot: 10_000_001 }],
    ["a refund number with a space", { hyp_ref: "9900 1122" }],
    ["a refund number in Hebrew", { hyp_ref: "החזר1" }],
    ["an unknown effect", { effect: "refund" }],
    ["a short note", { note: "קצר מדי" }],
    ["a note of spaces", { note: "              " }],
    ["no amount", { amount_agorot: undefined }],
    ["no refund number", { hyp_ref: undefined }],
    ["a note too long", { note: "א".repeat(1001) }],
  ])("%s", async (_n: string, over: Record<string, unknown>) => {
    const res = await post({ ...base, ...over });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/[א-ת]/);
    expect(blocCalls).toEqual([]);
  });
  it("a body that is not JSON → 400", async () => {
    const res = await (await import("../route")).POST({ json: async () => { throw new Error("x"); } } as any);
    expect(res.status).toBe(400);
  });
});

describe("the signed bloc call", () => {
  it("record_refund with exactly the fields, trimmed, and the session as actor; audited", async () => {
    const res = await post({ ...base, hyp_ref: "  99001122 ", note: `  ${base.note}  ` });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, result: "recorded", effect: "ended" });
    expect(blocCalls).toEqual([{ path: "/api/internal/billing", payload: {
      action: "record_refund", ...base, actor: { id: "s1", email: "tal@bloc.test", role: "superadmin" },
    } }]);
    expect(audits).toHaveLength(1);
    const [who, action, type, id, details] = audits[0];
    expect([who, action, type, id]).toEqual([session, "BILLING_REFUND_RECORDED", "bloc_order", ORDER]);
    expect(details).toMatchObject({ amount_agorot: 4646, hyp_ref: "99001122", effect: "end", result: "recorded", refund_id: "r1", actor_email: "tal@bloc.test" });
  });
  it("an AI pack: the units taken off come back; a subscription already ended says so", async () => {
    blocAnswer = { ok: true, status: 200, data: { ok: true, result: "recorded", effect: "ended", revoked_units: 700 } };
    expect(await (await post(base)).json()).toEqual({ ok: true, result: "recorded", effect: "ended", revoked_units: 700 });
    blocAnswer = { ok: true, status: 200, data: { ok: true, result: "recorded", effect: "kept", already_ended: true } };
    expect(await (await post(base)).json()).toEqual({ ok: true, result: "recorded", effect: "kept", already_ended: true });
  });
  it("the same refund again: \"duplicate\" — audited as such (it is the staff's action), 200", async () => {
    blocAnswer = { ok: true, status: 200, data: { ok: true, result: "duplicate", effect: "ended", refund_id: "r1" } };
    const res = await post(base);
    expect(res.status).toBe(200);
    expect((await res.json()).result).toBe("duplicate");
    expect(audits[0][4].result).toBe("duplicate");
  });
  it.each([
    [409, "over_refund", "הסכום גבוה ממה שנשאר להחזיר על התשלום הזה."],
    [409, "not_current", "התשלום הזה כבר לא מכסה את היום — אפשר רק לרשום (בלי לסיים)."],
    [409, "hyp_ref_used", "מספר ההחזר הזה כבר נרשם על תשלום אחר."],
    [404, "not_found", "התשלום לא נמצא."],
    [502, "REJECTED", "bloc דחה"],
  ])("bloc %i %s passes through with its Hebrew text and code; nothing audited", async (status: number, code: string, error: string) => {
    blocAnswer = { ok: false, status, error, code };
    const res = await post(base);
    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ error, code });
    expect(audits).toEqual([]);
  });
});
