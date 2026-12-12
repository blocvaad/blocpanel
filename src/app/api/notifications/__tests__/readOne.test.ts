// panel 66: לחיצה על התראה במרכז ההתראות מסמנת רק אותה כנקראה. רק panel_notifications (לעולם לא ההתראות של הדיירים), רק מזהה
// תקין, ורק התראה שהתפקיד רואה: viewer לא יכול לסמן את ההתראה על דיווח (שיחה פרטית, תוכן, ביקורת) בשביל הצוות.
import { describe, it, expect, beforeEach, vi } from "vitest";

let role = "admin";
let guardOk = true;
const seen: Array<{ table: string; ops: Array<[string, unknown[]]> }> = [];
let answer: { data: unknown; error: unknown } = { data: null, error: null };
vi.mock("@/lib/guard", () => ({
  guard: async () => (guardOk
    ? { ok: true, session: { id: "a", email: "t@bloc.co.il", full_name: "ט", role, auth_level: "mfa" } }
    : { ok: false, response: new Response(JSON.stringify({ error: "לא מחובר" }), { status: 401 }) }),
}));
vi.mock("@/lib/supabase", () => ({
  adminClient: {
    from(table: string) {
      const rec = { table, ops: [] as Array<[string, unknown[]]> };
      seen.push(rec);
      const q: Record<string, unknown> = {};
      for (const m of ["select", "update", "delete", "insert", "eq", "or", "in"]) q[m] = (...a: unknown[]) => { rec.ops.push([m, a]); return q; };
      q.then = (r: (v: unknown) => unknown) => Promise.resolve(answer).then(r);
      return q;
    },
  },
}));

import { POST } from "../read/route";

const ID = "77777777-7777-4777-8777-777777777771";
const req = (body: unknown) => new Request("https://panel.example/api/notifications/read", {
  method: "POST", headers: { "content-type": "application/json" }, body: typeof body === "string" ? body : JSON.stringify(body),
}) as never;

beforeEach(() => { seen.length = 0; answer = { data: null, error: null }; role = "admin"; guardOk = true; });

describe("marking one notification read", () => {
  it("updates exactly that unread panel notification, nothing else", async () => {
    const res: any = await POST(req({ id: ID }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(seen).toHaveLength(1);
    expect(seen[0].table).toBe("panel_notifications");
    expect(seen[0].ops).toEqual([["update", [{ is_read: true }]], ["eq", ["id", ID]], ["eq", ["is_read", false]]]);
  });

  it("a viewer cannot mark a report notification read for the team (the same filter as the list and 'mark all')", async () => {
    role = "viewer";
    await POST(req({ id: ID }));
    const ors = seen.flatMap((s) => s.ops).filter(([m]) => m === "or").map(([, a]) => a[0]);
    expect(ors).toEqual(["entity_type.is.null,and(entity_type.neq.dm_report,entity_type.neq.content_report,entity_type.neq.review_report)"]);
  });

  it("a bad id or body is 400 before any read; signed out is the guard's answer; a failed write is 503", async () => {
    for (const body of [{}, { id: "x" }, { id: 5 }, "not json", { id: `${ID}' or 1=1` }]) {
      const res: any = await POST(req(body));
      expect(res.status).toBe(400);
    }
    expect(seen).toHaveLength(0);
    guardOk = false;
    expect(((await POST(req({ id: ID }))) as any).status).toBe(401);
    expect(seen).toHaveLength(0);
    guardOk = true;
    answer = { data: null, error: { code: "BLOC_UNAVAILABLE", message: "x" } };
    const failed: any = await POST(req({ id: ID }));
    expect(failed.status).toBe(503);
    expect((await failed.json()).error).toBe("לא סומן");
  });
});
