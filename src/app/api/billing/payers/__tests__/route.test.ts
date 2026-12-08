// bloc PAY-HYP-2b (החלטות 1113–1114): GET /api/billing/payers — billing.manage (סופר-אדמין); כל המשלמים, או משלם אחד
// (owner_type + owner_id, נבדקים לפני הקריאה); הקריאה ל-bloc חתומה עם מי שמחובר (actorOf); כשל → 502 עם הסיבה, לא רשימה ריקה.
import { describe, it, expect, beforeEach, vi } from "vitest";
import { NextResponse } from "next/server";

let guardImpl: (o: any) => any;
let readAnswer: any;
const reads: any[] = [];
vi.mock("@/lib/guard", () => ({ guard: async (o: any) => guardImpl(o) }));
vi.mock("@/lib/blocRead", () => ({ readBloc: async (read: string, params: any, actor: any) => { reads.push({ read, params, actor }); return readAnswer; } }));

const session = { id: "s1", email: "tal@bloc.test", role: "superadmin", name: "טל" };
const B = "b0000000-0000-4000-8000-000000000001";
const get = async (qs = "") => (await import("../route")).GET({ nextUrl: new URL(`https://panel.local/api/billing/payers${qs}`) } as any);
const LIST = { payers: [], partial: false, failed: [] };

beforeEach(() => {
  guardImpl = () => ({ ok: true, session });
  readAnswer = { ok: true, data: LIST };
  reads.length = 0;
});

describe("who may read", () => {
  it("asks guard for billing.manage; a refusal stops before bloc", async () => {
    let asked: any;
    guardImpl = (o) => { asked = o; return { ok: false, response: NextResponse.json({ error: "אין הרשאה" }, { status: 403 }) }; };
    const res = await get();
    expect(asked).toEqual({ permission: "billing.manage" });
    expect(res.status).toBe(403);
    expect(reads).toEqual([]);
  });
});

describe("the list", () => {
  it("bloc_payers with the session as actor (id, email, role only); no-store", async () => {
    const res = await get();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(LIST);
    expect(reads).toEqual([{ read: "bloc_payers", params: {}, actor: { id: "s1", email: "tal@bloc.test", role: "superadmin" } }]);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });
  it("a failed read is 502 with the reason and its code — never an empty list", async () => {
    readAnswer = { ok: false, error: "bloc לא ענה בזמן — נסו לרענן בעוד רגע.", code: "TIMEOUT" };
    const res = await get();
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "bloc לא ענה בזמן — נסו לרענן בעוד רגע.", code: "TIMEOUT" });
    readAnswer = { ok: false, error: "x" };
    expect((await (await get()).json()).code).toBe("BLOC");
  });
});

describe("one payer", () => {
  it("bloc_payer with the type and the id (lower case)", async () => {
    readAnswer = { ok: true, data: { payer: null, orders: [], card: null, failed: [] } };
    const res = await get(`?owner_type=building&owner_id=${B.toUpperCase()}`);
    expect(res.status).toBe(200);
    expect(reads[0]).toMatchObject({ read: "bloc_payer", params: { owner_type: "building", owner_id: B } });
  });
  it("bloc PAY-HYP-2c: a supplier is a payer too (Supplier Pro) — bloc_payer with owner_type supplier", async () => {
    readAnswer = { ok: true, data: { payer: null, orders: [], card: null, failed: [] } };
    const res = await get(`?owner_type=supplier&owner_id=${B}`);
    expect(res.status).toBe(200);
    expect(reads[0]).toMatchObject({ read: "bloc_payer", params: { owner_type: "supplier", owner_id: B } });
  });
  it.each([
    ["an unknown type", "?owner_type=tenant&owner_id=" + B],
    ["not a uuid", "?owner_type=building&owner_id=123"],
    ["a type without an id", "?owner_type=user"],
    ["an id without a type", "?owner_id=" + B],
  ])("%s → 400, nothing read", async (_n: string, qs: string) => {
    const res = await get(qs);
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("משלם לא תקין");
    expect(reads).toEqual([]);
  });
});
