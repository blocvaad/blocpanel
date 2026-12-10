// bloc ENTRY-2 (שלב 11; החלטות 1281–1287; הבעלים 10/12 20:56, 21:03): הכללים שמחזיקים בפאנל את המסמכים לפני אישור חברה ואת האישור
// החריג במקום.
//   • lib/companyDocuments: אותו קובץ כמו ב-bloc, בלי imports (המוכנות מחושבת אותו דבר בשני הצדדים).
//   • המסמכים: management.approve; קריאה דרך bloc וקישור של 5 דקות; כתיבה רק דרך bloc, חתום.
//   • החריגה: management.exception — סופר-אדמין בלבד; קוד חד-פעמי קשור לחברה, שימוש אחד, ורק אז האישור ל-bloc עם docs_exception.
//   • הכרטיס: "אישור החברה" סגור עד שהמסמכים יאושרו; "אישור חריג" רק לסופר-אדמין כשבאמת חסר; החלון שולח קוד לפני האישור.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { can, type PanelRole } from "@/lib/permissions";
import { AUDIT_LABELS } from "@/lib/auditLabels";
import { OTP_PURPOSES } from "@/lib/otp";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const code = (p: string) => read(p).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:'"`])\/\/.*$/gm, "$1");

describe("the shared lib and the permissions", () => {
  it("lib/companyDocuments has no imports (the same file as in bloc)", () => {
    expect(read("src/lib/companyDocuments.ts")).not.toMatch(/^import /m);
  });
  it("management.exception is the superadmin's alone; management.approve stays admin and superadmin", () => {
    const roles: PanelRole[] = ["superadmin", "admin", "support", "viewer"];
    expect(roles.filter((r) => can(r, "management.exception"))).toEqual(["superadmin"]);
    expect(roles.filter((r) => can(r, "management.approve"))).toEqual(["superadmin", "admin"]);
  });
  it("the codes: a purpose of its own, bound to the company only when a scope is given (login and money unchanged)", () => {
    expect(OTP_PURPOSES).toEqual(["login", "money", "exception"]);
    const otp = code("src/lib/otp.ts");
    expect(otp).toContain("const what = scope ? `${purpose}|${adminId}|${scope}` : `${purpose}|${adminId}`;");
    expect(otp).toContain("/^o1\\.(login|money|exception)\\.([0-9a-f]{64})$/");
  });
  it("the bloc route and the log labels", () => {
    expect(read("src/lib/blocApi.ts")).toContain('| "/api/internal/management-company-documents",');
    for (const k of ["MANAGEMENT_DOC_APPROVE", "MANAGEMENT_DOC_REJECT", "MANAGEMENT_DOC_REQUEST", "MANAGEMENT_DOC_REQUEST_CANCEL", "MANAGEMENT_DOC_UNKNOWN",
      "MANAGEMENT_EXCEPTION_CODE_SENT", "MANAGEMENT_EXCEPTION_LOCKED", "MANAGEMENT_APPROVE_EXCEPTION"]) expect(AUDIT_LABELS[k]?.label, k).toBeTruthy();
  });
});

describe("the routes", () => {
  it("documents: management.approve both ways; reads through bloc, links of 300 seconds, writes only through the signed route", () => {
    const r = code("src/app/api/management-companies/documents/route.ts");
    expect(r.match(/guard\(\{ permission: "management\.approve" \}\)/g)!.length).toBe(2);
    expect(r).toContain("const LINK_SECONDS = 300;");
    expect(r).toContain('callBloc("/api/internal/management-company-documents"');
    expect(r).not.toMatch(/\.(update|insert|upsert|delete)\(/);
  });
  it("exception: management.exception; the code checked with the company as scope, used once, and only then bloc with docs_exception", () => {
    const r = code("src/app/api/management-companies/exception/route.ts");
    expect(r).toContain('guard({ permission: "management.exception" })');
    expect(r).toContain('issueOtp({ adminId: s.id, purpose: "exception", scope: body.id })');
    expect(r).toContain('checkOtp({ adminId: s.id, purpose: "exception", scope: body.id, code: body.code');
    const consume = r.indexOf('.update({ otp_code: null, otp_expires: null }).eq("id", s.id).eq("otp_code", stored).select("id")');
    const bloc = r.indexOf('callBloc("/api/internal/management-companies"');
    expect(consume).toBeGreaterThan(-1);
    expect(bloc).toBeGreaterThan(consume);
    expect(r).toContain("docs_exception: { reason: body.reason }");
    expect(r).toContain('if (!now.missing.length) return reply({ error: "כל המסמכים שחובה כבר אושרו. אפשר לאשר את החברה רגיל.", code: "not_needed" }, 409);');
  });
});

describe("the screens", () => {
  it("the card: documents for pending / rejected; approve closed until ready; the exception only for a superadmin when something is missing", () => {
    const card = code("src/components/ui/CompanyCard.tsx");
    expect(card).toContain('export const docsGate = (c: Pick<Company, "status">): boolean => c.status === "pending_approval" || c.status === "rejected";');
    expect(card).toContain("const approveLocked = gated && !docs?.ready;");
    expect(card).toContain('const locked = a === "approve" && approveLocked;');
    expect(card).toContain("{docs?.canException && !docs.ready && (");
  });
  it("the window: a code first (send), then the approval with the code; nothing reaches bloc without it", () => {
    const m = code("src/components/ui/CompanyDecisionModal.tsx");
    expect(m).toContain('fetch("/api/management-companies/exception"');
    expect(m.indexOf('postException({ action: "send", id: company.id })')).toBeLessThan(m.indexOf('action: "approve", id: company.id, code, reason: why.trim()'));
    expect(m).toContain("if (ex) return void submitException();");
  });
});
