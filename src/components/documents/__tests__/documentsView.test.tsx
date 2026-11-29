// bloc LAUNCH-3a (שלב 11, החלטות 778–786): מסך "מסמכים" (DocumentsView) — מצויר בשרת עם הצורה ש-/api/documents מחזיר.
import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: any) => <a href={href} {...rest}>{children}</a> }));

import { DocumentsView, type DocumentsViewProps } from "../DocumentsClient";
import { docFilterOf } from "@/lib/documents";

const B1 = "c0f1cb42-8e52-4a4e-a8d7-5563c10d6a2e";
const ISSUED = { id: "d1", kind: "receipt" as const, number: 7, building: { id: B1, name: "הרצל 12", city: "רמת גן" }, company: { id: "c1", name: "ניהול א" }, amount_agorot: 35000,
  issued_at: "2026-11-28T08:00:00Z", received_on: "2026-11-27", unit_label: "4", cancelled: true, cancels_number: null, method: "cash", level: "committee_checked", verify_code: "K7P3QM9X2D", late: true };
const RECEIVED = { id: "s1", source: "supplier" as const, building: { id: B1, name: "הרצל 12", city: null }, company: null, supplier: { id: "sp1", name: "אינסטלציה בע״מ" }, vendor: null,
  document_type: "tax_invoice", number: "INV-5", document_date: "2026-07-10", amount_agorot: 1_000_000, business_id_masked: "•••••3454", has_allocation: false, allocation_missing: true,
  uploaded_role: "supplier", created_at: "2026-07-10T10:00:00Z" };
const base = (o: Partial<DocumentsViewProps> = {}): DocumentsViewProps => ({
  filter: docFilterOf({}), data: { state: "ok", tab: "issued", items: [ISSUED], truncated: false, failures7d: 2 }, loading: false, canOpen: false, opened: null,
  onGo: () => {}, onRefresh: () => {}, onOpen: () => {}, onClose: () => {}, ...o,
});
const html = (p: DocumentsViewProps) => renderToStaticMarkup(<DocumentsView {...p} />);

describe("DocumentsView", () => {
  it("an issued receipt: kind and number, amount, building and company, unit, dates, method, the code; cancelled and late badges; no names", () => {
    const h = html(base());
    expect(h).toContain("קבלה #7");
    expect(h).toContain("₪350");
    expect(h).toContain("הרצל 12 · רמת גן");
    expect(h).toContain("ניהול א");
    expect(h).toContain("דירה 4");
    expect(h).toContain("מזומן");
    expect(h).toContain("K7P3-QM9X-2D");
    expect(h).toContain("data-doc-cancelled");
    expect(h).toContain("data-doc-late");
    expect(h).toContain("2 כשלי הנפקה ב-7 הימים האחרונים");
  });
  it("a viewer has no open button; an admin does — it says the opening is logged", () => {
    expect(html(base())).not.toContain("data-doc-open");
    expect(html(base({ canOpen: true }))).toContain("פתיחה (נרשמת ביומן)");
  });
  it("received: the type and number, the amount, the masked business id, the supplier, the missing allocation", () => {
    const h = html(base({ filter: docFilterOf({ tab: "received" }), data: { state: "ok", tab: "received", items: [RECEIVED], truncated: true } }));
    expect(h).toContain("חשבונית מס INV-5");
    expect(h).toContain("₪10,000");
    expect(h).toContain("ע.מ •••••3454");
    expect(h).toContain("אינסטלציה בע״מ");
    expect(h).toMatch(/data-doc-no-allocation="">בלי מספר הקצאה</);
    expect(h).toContain("data-docs-truncated");
  });
  it("an expense receipt without the details: 'קבלה של הוצאה', marked, no vendor in the list; opened — the vendor and 'not recorded'", () => {
    const EXP = { ...RECEIVED, id: "x1", source: "expense" as const, supplier: null, vendor: null, document_type: null, number: null, business_id_masked: null,
      allocation_missing: false, uploaded_role: "committee", amount_agorot: 5000 };
    const h = html(base({ filter: docFilterOf({ tab: "received" }), data: { state: "ok", tab: "received", items: [EXP], truncated: false } }));
    expect(h).toContain("קבלה של הוצאה");
    expect(h).toContain("data-doc-no-details");
    expect(h).not.toContain("data-doc-supplier");
    const o = html(base({ filter: docFilterOf({ tab: "received" }), canOpen: true, data: { state: "ok", tab: "received", items: [EXP], truncated: false },
      opened: { key: "expense:x1", busy: false, data: { state: "ok", document: { id: "x1", source: "expense", vendor: "נקי ומבריק בע״מ", spent_at: "2026-11-10", document_type: null, file: "legacy_link" }, url: null } } }));
    expect(o).toMatch(/<dt[^>]*>שם העסק<\/dt><dd[^>]*>נקי ומבריק בע״מ<\/dd>/);
    expect(o).toMatch(/<dt[^>]*>פרטי החשבונית<\/dt><dd[^>]*>לא נרשמו<\/dd>/);
    expect(o).toContain("אין קובץ שמור");
    expect(o).not.toContain("data-doc-file");
  });
  it("loading / before SQL 264 / a failure / empty — four different lines, never 'no documents' on a failure", () => {
    expect(html(base({ data: null }))).toContain("data-docs-loading");
    expect(html(base({ data: { state: "missing" } }))).toContain("data-docs-missing");
    const err = html(base({ data: { state: "error", message: "bloc לא הצליח לקרוא כרגע. נסו שוב בעוד רגע." } }));
    expect(err).toContain("data-docs-error");
    expect(err).not.toContain("data-docs-empty");
    expect(html(base({ data: { state: "ok", tab: "issued", items: [], truncated: false, failures7d: 0 } }))).toContain("data-docs-empty");
  });
  it("the opened document: the file link (5 minutes) and the full fields", () => {
    const h = html(base({ canOpen: true, opened: { key: "issued:d1", busy: false, data: { state: "ok", document: { id: "d1", kind: "receipt", unit_label: "4",
      received_on: "2026-11-27", payload: { payer: { name: "דנה כהן" }, method: { kind: "cash", reference: "M-1" }, level: "committee_checked", verified_by: "טל", issuer: { name: "ועד הבית הרצל 12" } } } } } }));
    expect(h).toContain("data-doc-opened");
    // readable rows (label and value), not only the raw data
    expect(h).toMatch(/<dt[^>]*>התקבל מאת<\/dt><dd[^>]*>דנה כהן<\/dd>/);
    expect(h).toMatch(/<dt[^>]*>אמצעי התשלום<\/dt><dd[^>]*>מזומן<\/dd>/);
    expect(h).toMatch(/<dt[^>]*>אימות<\/dt><dd[^>]*>הוועד בדק · טל<\/dd>/);
    expect(h).toContain("הנתונים כפי שנשמרו");
    const r = html(base({ filter: docFilterOf({ tab: "received" }), canOpen: true, data: { state: "ok", tab: "received", items: [RECEIVED], truncated: false },
      opened: { key: "supplier:s1", busy: false, data: { state: "ok", document: { id: "s1", document_type: "tax_invoice", number: "INV-5", business_id: "514123454", allocation_number: null, amount_agorot: 1_000_000, uploaded_role: "supplier" }, url: "https://signed" } } }));
    expect(r).toContain('href="https://signed"');
    // opened (and logged) — the full business id; no allocation row when there is none
    expect(r).toMatch(/<dt[^>]*>מספר עוסק<\/dt><dd[^>]*>514123454<\/dd>/);
    expect(r).toMatch(/<dt[^>]*>סכום כולל<\/dt><dd[^>]*>₪10,000<\/dd>/);
    expect(r).not.toContain(">מספר הקצאה</dt>");
  });
});
