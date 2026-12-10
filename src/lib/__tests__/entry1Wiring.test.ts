// src/lib/__tests__/entry1Wiring.test.ts — bloc ENTRY-1 (שלב 11, החלטות 1267–1274; הבעלים 10/12 14:55): חברת ניהול נכנסת ל-bloc רק
// בקישור הזמנה מהפאנל, ורק סופר-אדמין שולח אותו ("רק האדמין יכול לעשות, לא אף אחד אחר"); ברירת המחדל 7 ימים; מסלול אחד לחברה
// (bloc ניהול, עד 100 בניינים), וההענקה הידנית רק עליו או על Enterprise.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { can, permissionsFor } from "../permissions";
import { INVITE_DAYS } from "../companyTrust";
import { GRANTABLE_MGMT_PLAN_IDS } from "../plans";

// בלי הערות: הכללים הם על הקוד
const code = (p: string) => readFileSync(p, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:'"`])\/\/.*$/gm, "$1");

describe("a new company invite — the super-admin only", () => {
  it("management.invite belongs to the super-admin alone; leads and revoke stay with management.approve (admin too)", () => {
    expect((["viewer", "support", "admin", "superadmin"] as const).map((r) => can(r, "management.invite"))).toEqual([false, false, false, true]);
    expect([can("admin", "management.approve"), can("superadmin", "management.approve")]).toEqual([true, true]);
    expect(permissionsFor("admin")).not.toContain("management.invite");
  });
  it("the route: create is refused before bloc is called; the GET tells the screen whether to offer it", () => {
    const r = code("src/app/api/management-companies/invites/route.ts");
    const check = r.indexOf('if (body.action === "create" && !can(s.role, "management.invite"))');
    expect(check).toBeGreaterThan(0);
    expect(check).toBeLessThan(r.indexOf('callBloc("/api/internal/management-invites"'));
    expect(r).toContain('code: "SUPERADMIN_ONLY" }, { status: 403 })');
    expect(r).toContain('const canInvite = can(g.session.role, "management.invite");');
    expect((r.match(/canDecide, canInvite \}/g) ?? []).length).toBe(2);   // both answers (also the failed read)
  });
  it("the screen: the invite buttons only with canInvite; the admin sees one line why", () => {
    const v = code("src/components/ui/CompanyInvitesPanel.tsx");
    expect(v).toContain("{canInvite && (\n          <button type=\"button\" onClick={() => onInvite(null)}");
    expect(v).toContain("{canInvite && (\n                      <button type=\"button\" onClick={() => onInvite(l)}");
    expect(v).toContain("{canDecide && !canInvite && (");
    expect(v).toContain("setCanInvite(!!j.canInvite);");
  });
  it("7 days by default (it was 14), and 7 is one of the choices", () => {
    expect(INVITE_DAYS).toBe(7);
    expect(code("src/components/ui/CompanyInvitesPanel.tsx")).toContain("{[7, 14, 30, 60].map((n) =>");
  });
});

describe("one plan for a company", () => {
  it("only bloc ניהול and Enterprise can be granted; the picker starts on one of them", () => {
    expect([...GRANTABLE_MGMT_PLAN_IDS]).toEqual(["mgmt_pro", "mgmt_enterprise"]);
    expect(code("src/components/ui/CompanyCard.tsx")).toContain("useState<string>(GRANTABLE_MGMT_PLAN_IDS[0])");
  });
});
