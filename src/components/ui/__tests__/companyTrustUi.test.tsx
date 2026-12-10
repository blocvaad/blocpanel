// bloc MGMT-TRUST (שלב 11; החלטות 1231, 1235, 1236) — המסכים בפאנל, מרונדרים לשרת (renderToStaticMarkup; בפאנל אין happy-dom) עם
// הצורה ש-/api/management-companies/invites ו-/api/management-companies מחזירים:
//   • "הזמנות ופניות": פניות (חדשה — הזמנה / יצרנו קשר / סגירה, רק למי שמחליט), הזמנות (פתוחה — ביטול), viewer בלי כפתורים, כשל עם
//     "נסו שוב" (לא "אין פניות").
//   • ההזמנה שנוצרה: הקוד, הקישור, ההודעה, וואטסאפ למספר שנמסר, מייל, העתקה.
//   • רשימת הבדיקה: ארבע חובה ושתיים רשות, "חסרות N", ומוכנה כשהחובה מסומנות.
//   • הכרטיס: התג "מאומתת ע״י bloc" / "האימות פג" / "לא אומתה" (רק לחברה פעילה, ורק כש-294 רץ), שורת האימות, וכפתור האימות.
//   • המונה בתפריט סופר גם פניות חדשות; התראה על פנייה מובילה ל"הזמנות ופניות"; ההיסטוריה אומרת "אומתה ברשימת הבדיקה".
import { describe, it, expect, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/link", () => ({ default: ({ children, href }: { children: unknown; href: string }) => createElement("a", { href }, children as never) }));
import { CompanyInvitesView, InviteResult, draftFromLead, draftIssue, draftPayload, type PanelLead } from "../CompanyInvitesPanel";
import { VerificationChecklist } from "../CompanyVerification";
import CompanyCard, { verifyTag } from "../CompanyCard";
import { emptyChecks } from "@/lib/companyTrust";
import { badgeCount } from "@/lib/nav";
import { notificationLink } from "@/lib/committee";
import { companyHistory, type Company } from "@/lib/companies";

const html = (el: unknown) => renderToStaticMarkup(el as never);
const noop = () => {};
const NOW = new Date("2026-12-09T12:00:00Z");

const lead = (o: Partial<PanelLead> = {}): PanelLead => ({
  id: "l1", source: "committee", status: "new", created_at: "2026-12-01T08:00:00Z", building: { id: "b1", name: "השקד 4" },
  company_name: "נווה ניהול", contact_name: "דנה", contact_phone: "050-1234567", contact_email: "office@naveh.co.il", note: "מנהלים אותנו שנתיים",
  status_note: null, status_by: null, status_at: null, opened_by_name: "יוסי לוי", ...o,
});
const invite = (o: Record<string, unknown> = {}) => ({
  id: "i1", company_name: "אלון ניהול", contact_name: null, contact_phone: "03-1234567", contact_email: null, note: null, lead_id: null,
  created_by_email: "ops@bloc.co.il", created_at: "2026-12-02T08:00:00Z", expires_at: "2026-12-16T08:00:00Z", used_at: null, company_id: null, revoked_at: null, ...o,
}) as never;
const view = (p: Record<string, unknown> = {}) => html(createElement(CompanyInvitesView, {
  leads: [lead(), lead({ id: "l2", status: "closed", source: "company", building: null, status_note: "לא ברשם", status_by: "ops@bloc.co.il", opened_by_name: null })],
  invites: [invite(), invite({ id: "i2", company_name: "דקל ניהול", used_at: "2026-12-05T08:00:00Z", company_id: "c9" })],
  canDecide: true, canInvite: true, error: "", done: "", busyId: null, now: NOW,
  onRetry: noop, onInvite: noop, onContacted: noop, onClose: noop, onRevoke: noop, ...p,
} as never));

describe("הזמנות ופניות", () => {
  it("the header: new leads, open invites, and the invite button; the rule in one line", () => {
    const s = view();
    expect(s).toContain('id="invites"');
    expect(s).toContain('data-company-invites="1"');
    expect(s).toContain("פנייה חדשה אחת");
    expect(s).toContain("הזמנה פתוחה אחת");
    expect(s).toContain('data-invite-new=""');
    expect(s).toContain("חברת ניהול נפתחת ב-bloc רק עם קוד הזמנה");
  });
  it("a new lead: the company, from which committee and who, the contact, the note; invite / contacted / close", () => {
    const s = view();
    expect(s).toContain('data-lead-row="new"');
    expect(s).toContain("הוועד של השקד 4 · יוסי לוי · 01/12/2026");
    expect(s).toContain("050-1234567");
    expect(s).toContain("מנהלים אותנו שנתיים");
    expect(s).toContain('data-lead-invite="l1"');
    expect(s).toContain('data-lead-contacted="l1"');
    expect(s).toContain('data-lead-close="l1"');
  });
  it("a closed lead: why and by whom, no buttons; a contacted lead — no \"contacted\" again", () => {
    const s = view();
    expect(s).toContain('data-lead-row="closed"');
    expect(s).toContain("החברה השאירה פרטים");
    expect(s).toContain("לא ברשם · ");
    expect(s).not.toContain('data-lead-invite="l2"');
    const c = view({ leads: [lead({ status: "contacted" })] });
    expect(c).toContain('data-lead-invite="l1"');
    expect(c).not.toContain("data-lead-contacted");
  });
  it("invites: open (until when, revoke) and used (when); a viewer — no buttons at all", () => {
    const s = view();
    expect(s).toContain('data-invite-row="open"');
    expect(s).toContain("בתוקף עד 16/12/2026");
    expect(s).toContain('data-invite-revoke="i1"');
    expect(s).toContain('data-invite-row="used"');
    expect(s).toContain("נוצלה 05/12/2026");
    expect(s).not.toContain('data-invite-revoke="i2"');
    const v = view({ canDecide: false, canInvite: false });
    for (const k of ["data-invite-new", "data-lead-invite", "data-lead-close", "data-invite-revoke"]) expect(v).not.toContain(k);
    expect(v).not.toContain("data-invite-superadmin-only");
  });
  // bloc ENTRY-1 (הבעלים 10/12 14:55: "רק האדמין יכול לעשות, לא אף אחד אחר"): הזמנה חדשה — סופר-אדמין בלבד
  it("bloc ENTRY-1: an admin handles leads and revokes, but sends no new invite — no invite buttons, one line why", () => {
    const a = view({ canInvite: false });
    expect(a).not.toContain("data-invite-new");
    expect(a).not.toContain("data-lead-invite");
    expect(a).toContain('data-lead-contacted="l1"');
    expect(a).toContain('data-lead-close="l1"');
    expect(a).toContain('data-invite-revoke="i1"');
    expect(a).toContain('data-invite-superadmin-only=""');
    expect(a).toContain("הזמנה חדשה נשלחת רק מסופר-אדמין. כאן מטפלים בפניות ומבטלים הזמנות פתוחות.");
    expect(view()).not.toContain("data-invite-superadmin-only");
  });
  it("a failed load: the error with a retry, and no \"אין פניות\"; empty lists say so", () => {
    const e = view({ error: "הפניות וההזמנות לא נטענו מ-bloc. אם זה אחרי עדכון, ודאו ש-SQL 294 רץ ב-Supabase.", leads: [], invites: [] });
    expect(e).toContain('role="alert"');
    expect(e).toContain("נסו שוב");
    expect(e).not.toContain("אין פניות");
    const empty = view({ leads: [], invites: [] });
    expect(empty).toContain('data-leads-empty=""');
    expect(empty).toContain('data-invites-empty=""');
  });
});

describe("the invite that was created — once", () => {
  const inv = { code: "INV-ABCD-EFGH", url: "https://www.blocvaad.co.il/login?mode=register&invite=INV-ABCD-EFGH", expires_at: "2026-12-23T08:00:00Z",
    company_name: "נווה ניהול", contact_name: "דנה", contact_phone: "050-1234567", contact_email: "office@naveh.co.il" };
  it("the code, the link, the message; WhatsApp to the number given, mail to the address; copy", () => {
    const s = html(createElement(InviteResult, { inv, copied: false, onCopy: noop }));
    expect(s).toContain("הקוד מוצג רק עכשיו");
    expect(s).toContain('data-invite-code="">INV-ABCD-EFGH<');
    expect(s).toContain("בתוקף עד 23/12/2026, לשימוש אחד");
    expect(s).toContain("שלום דנה,");
    expect(s).toContain('href="https://wa.me/972501234567?text=');
    expect(s).toContain('href="mailto:office%40naveh.co.il?subject=');
    expect(s).toContain('data-invite-copy=""');
    expect(html(createElement(InviteResult, { inv, copied: true, onCopy: noop }))).toContain("ההודעה הועתקה");
  });
  it("the form from a lead: the fields, the source in the note; masked contacts never enter the form", () => {
    expect(draftFromLead(lead())).toEqual({ company_name: "נווה ניהול", contact_name: "דנה", contact_phone: "050-1234567", contact_email: "office@naveh.co.il",
      note: "מפנייה: הוועד של השקד 4", days: 7 });
    expect(draftFromLead(lead({ contact_phone: "•••4567", contact_email: "o•••@naveh.co.il" }))).toMatchObject({ contact_phone: "", contact_email: "" });
    expect(draftFromLead(null)).toEqual({ company_name: "", contact_name: "", contact_phone: "", contact_email: "", note: "", days: 7 });   // bloc ENTRY-1: 7 days by default
  });
  it("what is missing (a name; a phone or a mail), and the payload (trimmed, empty as null, the lead when there is one)", () => {
    const d = draftFromLead(null);
    expect(draftIssue(d)).toBe("כתבו את שם החברה.");
    expect(draftIssue({ ...d, company_name: "נווה" })).toBe("צריך טלפון או מייל, כדי לשלוח את ההזמנה.");
    expect(draftIssue({ ...d, company_name: "נווה", contact_email: "a@b.co" })).toBeNull();
    expect(draftPayload({ ...d, company_name: " נווה ", contact_phone: " 050 ", days: 30 }, "l1")).toEqual({
      action: "create", company_name: "נווה", contact_name: null, contact_phone: "050", contact_email: null, note: null, lead_id: "l1", days: 30,
    });
    expect(draftPayload({ ...d, company_name: "נווה" }, null)).not.toHaveProperty("lead_id");
  });
});

describe("the checklist", () => {
  const list = (checks = emptyChecks()) => html(createElement(VerificationChecklist, { checks, onToggle: noop, registryName: "", onRegistryName: noop }));
  it("four required with how to check, the registry name, two optional; \"4 missing\" until ticked", () => {
    const s = list();
    for (const k of ["registry", "signatory", "phone", "terms", "insurance", "references"]) expect(s).toContain(`data-check="${k}"`);
    expect(s).toContain("ח.פ. פעיל ברשם החברות, והשם תואם");
    expect(s).toContain("שיחה למספר העסקי שבבקשה");
    expect(s).toContain('data-registry-name=""');
    expect(s).toContain('data-verification-checklist="missing-4"');
    expect(s).toContain("חסרות 4 בדיקות שחובה.");
  });
  it("one missing — said in the singular; all four — ready (the optional do not matter)", () => {
    expect(list({ ...emptyChecks(), registry: true, signatory: true, phone: true })).toContain("חסרה בדיקה אחת שחובה.");
    const ready = list({ ...emptyChecks(), registry: true, signatory: true, phone: true, terms: true });
    expect(ready).toContain('data-verification-checklist="ready"');
    expect(ready).not.toContain("data-checks-missing");
  });
});

describe("the company card", () => {
  const company = (o: Partial<Company> = {}): Company => ({
    id: "c1", name: "נווה ניהול", invite_code: "MC-ABC123", phone: null, email: null, description: null, tax_id: "514123456", coverage_areas: [],
    status: "active", created_at: "2026-01-01T00:00:00Z", owner_id: "o1", office_address: null, portfolio_size: null, submitted_at: null, reject_reason: null,
    details_updated_at: null, decided_at: null, owner: null, billing: null, verified_at: null, verification_due_at: null, ...o,
  });
  it("the tag: verified / expired / not yet — for an active company only, and only when 294 ran (the fields exist)", () => {
    expect(verifyTag(company({ verified_at: "2026-01-01T00:00:00Z", verification_due_at: "2027-01-01T00:00:00Z" }), NOW)).toEqual({ tone: "ok", text: "מאומתת ע״י bloc" });
    expect(verifyTag(company({ verified_at: "2025-01-01T00:00:00Z", verification_due_at: "2026-01-01T00:00:00Z" }), NOW)).toEqual({ tone: "wait", text: "האימות פג" });
    expect(verifyTag(company(), NOW)).toEqual({ tone: "muted", text: "לא אומתה" });
    expect(verifyTag(company({ status: "pending_approval" }), NOW)).toBeNull();
    const old = company();
    delete (old as Partial<Company>).verified_at; delete (old as Partial<Company>).verification_due_at;
    expect(verifyTag(old, NOW)).toBeNull();
  });
  it("open card: the verification line, and \"אימות החברה\" for who decides; a viewer — no button", () => {
    const s = html(createElement(CompanyCard, { c: company(), canGrant: false, canDecide: true, onAction: noop, onDecide: noop, onVerify: noop, defaultOpen: true }));
    expect(s).toContain('data-verify-tag="none"');
    expect(s).toContain('data-fact="verify"');
    expect(s).toContain("עוד לא אומתה ברשימת הבדיקה");
    expect(s).toContain('data-company-verify="none"');
    expect(s).toContain("אימות החברה");
    const v = html(createElement(CompanyCard, { c: company(), canGrant: false, canDecide: false, onAction: noop, onDecide: noop, onVerify: noop, defaultOpen: true }));
    expect(v).not.toContain("data-company-verify");
    const verified = html(createElement(CompanyCard, { c: company({ verified_at: "2026-01-01T00:00:00Z", verification_due_at: "2099-01-01T00:00:00Z" }), canGrant: false, canDecide: true, onAction: noop, onDecide: noop, onVerify: noop, defaultOpen: true }));
    expect(verified).toContain("מאומתת ע״י bloc עד 01/01/2099");
    expect(verified).toContain("אימות מחדש");
  });
});

describe("the menu count, the alert link and the history", () => {
  it("the companies count adds new leads; unknown everywhere — no number", () => {
    expect(badgeCount("companies", { companies: 1, links: 2, leads: 3 })).toBe(6);
    expect(badgeCount("companies", { companies: null, links: null, leads: 2 })).toBe(2);
    expect(badgeCount("companies", { companies: null, links: null, leads: null })).toBeNull();
    expect(badgeCount("companies", { companies: 1, links: 0 })).toBe(1);
  });
  it("an alert about a lead opens the leads and invites", () => {
    expect(notificationLink({ type: "management_lead", entity_type: "management_lead", entity_id: "l1" })).toBe("/management-companies#invites");
  });
  it("the history says the checklist was done, once (bloc and the panel log the same act)", () => {
    const h = companyHistory(
      [{ id: "1", action: "mgmt_company_verified", created_at: "2026-12-09T10:00:00Z", details: { via: "panel", panel_admin: "ops@bloc.co.il", panel_note: "ח.פ. נמצא" } }],
      [{ id: "p", action: "MANAGEMENT_VERIFY", created_at: "2026-12-09T10:00:01Z", admin_email: "ops@bloc.co.il", metadata: {} }],
    );
    expect(h).toEqual([{ id: "b-1", at: "2026-12-09T10:00:00Z", label: "אומתה ברשימת הבדיקה", who: "צוות bloc", email: "ops@bloc.co.il", reason: null, note: "ח.פ. נמצא" }]);
  });
});
