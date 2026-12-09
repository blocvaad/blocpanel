// bloc MGMT-TRUST (שלב 11; החלטות 1231, 1235, 1236) — lib/companyTrust: רשימת הבדיקה, מצב האימות, הפניות וההזמנות, וההודעה לחברה.
import { describe, it, expect } from "vitest";
import {
  CHECK_LABEL, REQUIRED_CHECKS, OPTIONAL_CHECKS, emptyChecks, missingRequired, verificationPayload, verifyStatus, verifyLine, approveVerifyNote,
  inviteState, leadSourceText, sortLeads, inviteMessage, whatsappHref, mailtoHref, leadDoneText, LEAD_STATUS_LABEL, INVITE_STATE_LABEL,
} from "../companyTrust";

const NOW = new Date("2026-12-09T12:00:00Z");

describe("the checklist", () => {
  it("four required, two optional; the words are those of bloc (the committee sees exactly what was ticked)", () => {
    expect(REQUIRED_CHECKS).toEqual(["registry", "signatory", "phone", "terms"]);
    expect(OPTIONAL_CHECKS).toEqual(["insurance", "references"]);
    expect(CHECK_LABEL.registry).toBe("ח.פ. פעיל ברשם החברות, והשם תואם");
    expect(CHECK_LABEL.terms).toBe("הבעלים אישר/ה את תנאי העסקים ואת השמירה על פרטי הדיירים");
  });
  it("missing — the required ones not ticked, in order; the optional never count", () => {
    expect(missingRequired(emptyChecks())).toEqual(["registry", "signatory", "phone", "terms"]);
    expect(missingRequired({ ...emptyChecks(), registry: true, phone: true, insurance: true })).toEqual(["signatory", "terms"]);
    expect(missingRequired({ ...emptyChecks(), registry: true, signatory: true, phone: true, terms: true })).toEqual([]);
  });
  it("the payload: every check as true / false, the registry name and the note trimmed, empty as null", () => {
    expect(verificationPayload({ ...emptyChecks(), registry: true }, "  נווה ניהול בע\"מ ", "   ")).toEqual({
      checks: { registry: true, signatory: false, phone: false, terms: false, insurance: false, references: false },
      registry_name: "נווה ניהול בע\"מ", note: null,
    });
    expect(verificationPayload(emptyChecks(), "", " אומת ").registry_name).toBeNull();
    expect(verificationPayload(emptyChecks(), "", " אומת ").note).toBe("אומת");
  });
});

describe("the verification state", () => {
  it("verified until the due date; expired after it; never — none (also a broken date)", () => {
    expect(verifyStatus({ verified_at: "2026-01-01T00:00:00Z", verification_due_at: "2027-01-01T00:00:00Z" }, NOW)).toBe("verified");
    expect(verifyStatus({ verified_at: "2025-01-01T00:00:00Z", verification_due_at: "2026-01-01T00:00:00Z" }, NOW)).toBe("expired");
    expect(verifyStatus({ verified_at: "2025-01-01T00:00:00Z", verification_due_at: "2026-12-09T12:00:00Z" }, NOW)).toBe("expired");
    expect(verifyStatus({ verified_at: null, verification_due_at: "2027-01-01T00:00:00Z" }, NOW)).toBe("none");
    expect(verifyStatus({ verified_at: "2026-01-01T00:00:00Z", verification_due_at: "x" }, NOW)).toBe("none");
    expect(verifyStatus(null, NOW)).toBe("none");
  });
  it("the line in the card, without a full stop at the end", () => {
    expect(verifyLine({ verified_at: "2026-01-01T00:00:00Z", verification_due_at: "2027-01-01T08:00:00Z" }, NOW)).toBe("מאומתת ע״י bloc עד 01/01/2027");
    expect(verifyLine({ verified_at: "2025-01-01T00:00:00Z", verification_due_at: "2026-01-01T08:00:00Z" }, NOW)).toBe("האימות פג ב-01/01/2026, צריך לאמת שוב");
    expect(verifyLine({ verified_at: null, verification_due_at: null }, NOW)).toBe("עוד לא אומתה ברשימת הבדיקה");
  });
  it("after an approval: the verification saved (until when), or not saved (and what to do); no verification in the answer — nothing", () => {
    expect(approveVerifyNote({ verification: { ok: true, verified_at: "x", due_at: "2027-12-09T12:00:00Z" } })).toEqual({ ok: true, text: "האימות נשמר, בתוקף עד 09/12/2027." });
    expect(approveVerifyNote({ verification: { ok: false, code: "DB", message: "x" } })).toEqual({ ok: false, text: "האימות לא נשמר ב-bloc. פתחו את הכרטיס של החברה וסמנו \"אימות\" שוב." });
    expect(approveVerifyNote({ ok: true })).toBeNull();
  });
});

describe("leads and invites", () => {
  it("the invite state: used, then revoked, then open until it expires", () => {
    expect(inviteState({ used_at: "x", revoked_at: "y", expires_at: "2026-12-20T00:00:00Z" }, NOW)).toBe("used");
    expect(inviteState({ used_at: null, revoked_at: "y", expires_at: "2026-12-20T00:00:00Z" }, NOW)).toBe("revoked");
    expect(inviteState({ used_at: null, revoked_at: null, expires_at: "2026-12-20T00:00:00Z" }, NOW)).toBe("open");
    expect(inviteState({ used_at: null, revoked_at: null, expires_at: "2026-12-09T12:00:00Z" }, NOW)).toBe("expired");
    expect(INVITE_STATE_LABEL).toEqual({ open: "פתוחה", used: "נוצלה", expired: "פג תוקף", revoked: "בוטלה" });
    expect(LEAD_STATUS_LABEL).toEqual({ new: "חדשה", contacted: "יצרנו קשר", invited: "הוזמנה", closed: "נסגרה" });
  });
  it("where the lead came from", () => {
    expect(leadSourceText({ source: "committee", building: { id: "b1", name: " השקד 4 " } })).toBe("הוועד של השקד 4");
    expect(leadSourceText({ source: "committee", building: null })).toBe("ועד של בניין");
    expect(leadSourceText({ source: "company", building: null })).toBe("החברה השאירה פרטים");
  });
  it("open leads first (new, then contacted), the oldest on top; then the handled ones, the newest on top", () => {
    const l = (id: string, status: string, created_at: string, status_at: string | null = null) => ({ id, status, created_at, status_at }) as any;
    const out = sortLeads([
      l("closed-old", "closed", "2026-11-01T00:00:00Z", "2026-11-02T00:00:00Z"),
      l("contacted", "contacted", "2026-11-03T00:00:00Z", "2026-11-04T00:00:00Z"),
      l("new-late", "new", "2026-12-08T00:00:00Z"),
      l("invited-new", "invited", "2026-11-05T00:00:00Z", "2026-12-01T00:00:00Z"),
      l("new-early", "new", "2026-12-01T00:00:00Z"),
    ]).map((x) => x.id);
    expect(out).toEqual(["new-early", "new-late", "contacted", "invited-new", "closed-old"]);
  });
  it("the message to the company: who invites, the link, the code, until when, and what is checked after", () => {
    const t = inviteMessage({ companyName: " נווה ניהול ", contactName: "דנה", code: "INV-ABCD-EFGH", url: "https://www.blocvaad.co.il/login?invite=INV-ABCD-EFGH", expiresAt: "2026-12-23T10:00:00Z" });
    expect(t.split("\n")).toEqual([
      "שלום דנה,",
      "כאן צוות bloc. הזמנו את נווה ניהול לפתוח חשבון חברת ניהול ב-bloc.",
      "הקישור להרשמה: https://www.blocvaad.co.il/login?invite=INV-ABCD-EFGH",
      "קוד ההזמנה: INV-ABCD-EFGH",
      "הקוד אישי, לשימוש אחד, ובתוקף עד 23/12/2026.",
      "אחרי ההרשמה נבדוק את פרטי החברה (ח.פ. ברשם, מורשה חתימה וטלפון עסקי), ונחזור אליכם.",
    ]);
    expect(inviteMessage({ companyName: "x", code: "c", url: "u", expiresAt: "2026-12-23T10:00:00Z" }).startsWith("שלום,\n")).toBe(true);
    expect(t).not.toMatch(/—/);
  });
  it("WhatsApp to an Israeli mobile or landline (972 without the 0); 1-700 / star / nothing — no recipient", () => {
    expect(whatsappHref("050-123-4567", "שלום")).toBe(`https://wa.me/972501234567?text=${encodeURIComponent("שלום")}`);
    expect(whatsappHref("03-1234567", "x")).toBe("https://wa.me/97231234567?text=x");
    expect(whatsappHref("1-700-123-456", "x")).toBe("https://wa.me/?text=x");
    expect(whatsappHref("*2700", "x")).toBe("https://wa.me/?text=x");
    expect(whatsappHref(null, "x")).toBe("https://wa.me/?text=x");
    expect(whatsappHref("12", "x")).toBe("https://wa.me/?text=x");
  });
  it("mail: to the address given (or none), the subject and the body encoded", () => {
    expect(mailtoHref(" office@naveh.co.il ", "נושא", "גוף\nשורה")).toBe(`mailto:office%40naveh.co.il?subject=${encodeURIComponent("נושא")}&body=${encodeURIComponent("גוף\nשורה")}`);
    expect(mailtoHref(null, "s", "b")).toBe("mailto:?subject=s&body=b");
  });
  it("the words after a lead action", () => {
    expect(leadDoneText("contacted")).toBe("הפנייה סומנה: יצרנו קשר.");
    expect(leadDoneText("closed")).toBe("הפנייה נסגרה.");
    expect(leadDoneText("new")).toBe("הפנייה חזרה לחדשות.");
  });
});
