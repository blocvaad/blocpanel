// bloc ENTRY-2 (שלב 11; החלטות 1281–1287) — המסמכים ואישור חריג בפאנל, מרונדרים לשרת (renderToStaticMarkup; בפאנל אין happy-dom) עם
// הצורה ש-/api/management-companies/documents מחזיר:
//   • הכרטיס של המסמכים: טעינה / כשל ("נסו שוב", לא רשימה ריקה) / מוכן; שורה לכל מסמך עם המצב, הקובץ ("צפייה" רק כשיש קישור),
//     מי בדק, הסיבה שנמסרה; "אישור המסמך" / "לא אושר" רק למסמך שבבדיקה שהקובץ שלו קיים; בקשה פתוחה עם "ביטול"; "בקשת מסמך";
//     אחרי ההחלטה — בלי פעולות.
//   • הכרטיס של החברה: בקשה שבבדיקה — "אישור החברה" סגור עד שהמסמכים יאושרו, והשורה למה; "אישור חריג" רק לסופר-אדמין כשבאמת חסר.
//   • החלון של אישור חריג: מה חסר, הסיבה, "בטוח/ה", רשימת הבדיקה, והכפתור "שליחת קוד למייל" סגור עד שהכל מולא.
import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CompanyDocumentsView, type DocsReply } from "../CompanyDocumentsBox";
import CompanyCard, { DocsLock, docsGate } from "../CompanyCard";
import CompanyDecisionModal from "../CompanyDecisionModal";
import { docItems, readiness, toDocView, type CompanyDocRow } from "@/lib/companyDocuments";
import type { Company } from "@/lib/companies";

const html = (el: unknown) => renderToStaticMarkup(el as never);
const noop = () => {};
const act = async () => true;
const C = "11111111-1111-4111-8111-111111111111";
const row = (p: Partial<CompanyDocRow>): CompanyDocRow => ({ id: "d1", kind: "incorporation", status: "pending", content_type: "application/pdf", size_bytes: 1_258_291,
  review_note: null, reviewed_at: null, file_removed_at: null, created_at: "2026-12-10T10:00:00.000Z", ...p });
function reply(docs: CompanyDocRow[], o: Partial<DocsReply> = {}, urls: Record<string, string> = {}): DocsReply {
  const items = docItems("company", docs, []);
  return {
    company: { id: C, name: "אלון ניהול", status: "pending_approval" }, open: true, items, readiness: readiness(items),
    docs: docs.filter((d) => d.status !== "withdrawn").map((d) => ({ ...toDocView(d), reviewed_by_email: d.reviewed_at ? "staff@bloc.co.il" : null, url: urls[d.id] ?? null })),
    requests: [], canException: false, ...o,
  };
}
const view = (data: DocsReply | null, p: Record<string, unknown> = {}) =>
  html(createElement(CompanyDocumentsView, { data, loadError: null, busy: false, actionError: null, act, onRetry: noop, ...p } as never));

describe("the documents in the card", () => {
  it("loading, failed (with a retry, no list) and ready are different", () => {
    expect(view(null)).toContain('data-pdocs="loading"');
    const failed = view(null, { loadError: "המסמכים יהיו זמינים אחרי עדכון המסד של bloc (SQL 298)." });
    expect(failed).toContain('data-pdocs="failed"');
    expect(failed).toContain("SQL 298");
    expect(failed).toContain('data-pdocs-retry=""');
    expect(failed).not.toContain("data-pdocs-list");
  });
  it("a line per document: pending with approve / not approved and the file link; approved with who checked; missing; the count and what is missing", () => {
    const s = view(reply([row({ id: "d1" }), row({ id: "d2", kind: "signatory", status: "approved", reviewed_at: "2026-12-10T11:00:00.000Z" })], {}, { d1: "https://s.test/d1", d2: "https://s.test/d2" }));
    expect(s).toContain('data-pdoc-item="incorporation" data-pdoc-state="pending"');
    expect(s).toContain('data-pdoc-approve="d1"');
    expect(s).toContain('data-pdoc-reject="d1"');
    expect(s).toContain('data-pdoc-open="d1"');
    expect(s).toContain('href="https://s.test/d1"');
    expect(s).toContain('target="_blank" rel="noopener noreferrer"');
    expect(s).toContain("PDF, 1.2MB");
    expect(s).toContain('data-pdoc-item="signatory" data-pdoc-state="approved"');
    expect(s).not.toContain('data-pdoc-approve="d2"');
    expect(s).toContain("נבדק בידי <bdi>staff@bloc.co.il</bdi>");
    expect(s).toContain('data-pdoc-item="insurance" data-pdoc-state="missing"');
    expect(s).toContain("1 מתוך 2 אושרו");
    expect(s).toContain("חסר לאישור: תעודת התאגדות או נסח חברה");
    expect(s).toContain('data-pdocs-ask=""');
    expect(s).not.toContain("—");
  });
  it("a rejected one shows the reason given to the company (its file removed: said so, no link); a pending one whose file is gone does not count, no approve", () => {
    const s = view(reply([row({ id: "d1", status: "rejected", review_note: "הצילום מטושטש", reviewed_at: "r", file_removed_at: "x" }), row({ id: "d2", kind: "signatory", file_removed_at: "x" })]));
    expect(s).toContain("הסיבה לחברה: הצילום מטושטש");
    expect(s).toContain("הקובץ כבר נמחק (נשמר רק הרישום).");
    expect(s).toContain('data-pdoc-item="signatory" data-pdoc-state="missing"');
    expect(s).not.toContain('data-pdoc-approve="d2"');
    expect(s).not.toContain("data-pdoc-open");
  });
  it("an open request: on its line and in the list with a cancel; all approved: 'everything required approved'", () => {
    const items = docItems("company", [row({ status: "approved", reviewed_at: "r" }), row({ id: "d2", kind: "signatory", status: "approved", reviewed_at: "r" })],
      [{ id: "q1", kind: "insurance", note: "בתוקף", status: "open", requested_at: "2026-12-10T12:00:00.000Z" }]);
    const data = { ...reply([]), items, readiness: readiness(items), requests: [{ id: "q1", kind: "insurance" as const, note: "בתוקף", status: "open", requested_at: "2026-12-10T12:00:00.000Z", requested_by_email: "ops@bloc.co.il" }] };
    const s = view(data);
    expect(s).toContain('data-pdoc-request=""');
    expect(s).toContain("ביקשנו: בתוקף");
    expect(s).toContain('data-pdoc-cancel-request="q1"');
    const done = view(reply([row({ status: "approved", reviewed_at: "r" }), row({ id: "d2", kind: "signatory", status: "approved", reviewed_at: "r" })]));
    expect(done).toContain("כל מה שחובה אושר");
    expect(done).toContain('data-pdocs-ready="yes"');
  });
  it("after the decision (not open): no approve, no request, no cancel", () => {
    const s = view(reply([row({ id: "d1" })], { open: false, company: { id: C, name: "א", status: "active" } }));
    expect(s).not.toContain('data-pdoc-approve="d1"');
    expect(s).not.toContain("data-pdocs-ask");
  });
});

describe("the company card and the lock", () => {
  const company = (o: Partial<Company> = {}): Company => ({
    id: C, name: "אלון ניהול", status: "pending_approval", created_at: "2026-12-10T08:00:00Z", owner_id: "u1", invite_code: null, phone: null, email: null,
    description: null, tax_id: "515555555", coverage_areas: [], office_address: null, portfolio_size: null, submitted_at: "2026-12-10T08:00:00Z",
    reject_reason: null, details_updated_at: "2026-12-10T08:00:00Z", decided_at: null, owner: null, billing: null, ...o,
  } as Company);
  it("the gate: pending and rejected only", () => {
    expect(docsGate({ status: "pending_approval" })).toBe(true);
    expect(docsGate({ status: "rejected" })).toBe(true);
    expect(docsGate({ status: "active" })).toBe(false);
    expect(docsGate({ status: "suspended" })).toBe(false);
  });
  it("a pending company, open card: the documents load, the approve button is closed and says why; reject stays open", () => {
    const s = html(createElement(CompanyCard, { c: company(), canGrant: false, canDecide: true, onAction: noop, onDecide: noop, defaultOpen: true } as never));
    expect(s).toContain('data-pdocs="loading"');
    expect(s).toMatch(/data-company-action="approve" disabled=""/);
    expect(s).toContain("אפשר לאשר אחרי שהמסמכים שחובה יאושרו.");
    expect(s).not.toMatch(/data-company-action="reject" disabled/);
  });
  it("an active company: no documents, the actions as before", () => {
    const s = html(createElement(CompanyCard, { c: company({ status: "active" }), canGrant: false, canDecide: true, onAction: noop, onDecide: noop, defaultOpen: true } as never));
    expect(s).not.toContain("data-pdocs");
    expect(s).not.toContain("data-company-docs-lock");
  });
  it("the lock: the exception only for a superadmin, and only when something is really missing", () => {
    const missing = { ready: false, missing: ["אישור זכויות חתימה"], approved: 1, required: 2 };
    expect(html(createElement(DocsLock, { docs: { ...missing, canException: true }, onException: noop }))).toContain('data-company-exception=""');
    expect(html(createElement(DocsLock, { docs: { ...missing, canException: false }, onException: noop }))).not.toContain("data-company-exception");
    expect(html(createElement(DocsLock, { docs: null, onException: noop }))).not.toContain("data-company-exception");
  });
});

describe("the exception window", () => {
  it("what is missing, why, sure, the checklist; the button sends a code, closed until all is filled", () => {
    const c = { id: C, name: "אלון ניהול", status: "pending_approval", details_updated_at: "2026-12-10T08:00:00Z", submitted_at: "2026-12-10T08:00:00Z", created_at: "2026-12-10T08:00:00Z" } as never;
    const s = html(createElement(CompanyDecisionModal, { company: c, action: "approve", exception: { missing: ["אישור זכויות חתימה"] }, onClose: noop, onDone: noop, onStale: noop }));
    expect(s).toContain("אישור חריג בלי כל המסמכים");
    expect(s).toContain("חסר: אישור זכויות חתימה. החברה תיפתח בלי המסמכים האלה");
    expect(s).toContain('data-exception-reason=""');
    expect(s).toContain('data-exception-sure=""');
    expect(s).toContain("בטוח/ה: לאשר את אלון ניהול בלי כל המסמכים שחובה");
    expect(s).toContain("שליחת קוד למייל");
    expect(s).toMatch(/<button[^>]*disabled=""[^>]*data-decision-submit="approve"|<button[^>]*data-decision-submit="approve"[^>]*disabled=""/);
    expect(s).not.toContain("data-exception-code-step");
    const normal = html(createElement(CompanyDecisionModal, { company: c, action: "approve", onClose: noop, onDone: noop, onStale: noop }));
    expect(normal).not.toContain("data-exception");
    expect(normal).not.toContain("שליחת קוד למייל");
  });
});
