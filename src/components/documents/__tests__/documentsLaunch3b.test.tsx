// bloc LAUNCH-3b (שלב 11, SQL 284): "מסמכים" בפאנל — גם הזמנות עבודה ואישורי תשלום לספקים (והביטולים שלהם): הסינון, הרשימה, והמסמך
// שנפתח (בבניין מנוהל — חברת הניהול בשם הנציגות; הספק, העבודה, מה הוחלף, איך שולם).
import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: any) => <a href={href} {...rest}>{children}</a> }));

import { DocumentsView, type DocumentsViewProps } from "../DocumentsClient";
import { ISSUED_KINDS, KIND_LABEL, docFilterOf, isCancelKind, parseIssuedList } from "@/lib/documents";

const B1 = "c0f1cb42-8e52-4a4e-a8d7-5563c10d6a2e";
const item = (o: Record<string, unknown>) => ({ id: "w4", kind: "work_order", number: 4, building: { id: B1, name: "הרצל 12", city: "רמת גן" }, company: { id: "c1", name: "ניהול א" },
  amount_agorot: 500000, issued_at: "2026-12-07T08:00:00Z", received_on: null, unit_label: null, cancelled: false, cancels_number: null, method: null, level: null,
  verify_code: "K7P3QM9X2D", late: false, ...o });
const base = (o: Partial<DocumentsViewProps> = {}): DocumentsViewProps => ({
  filter: docFilterOf({}), data: { state: "ok", tab: "issued", items: [item({}) as never], truncated: false, failures7d: 0 }, loading: false, canOpen: true, opened: null,
  onGo: () => {}, onRefresh: () => {}, onOpen: () => {}, onClose: () => {}, ...o,
});
const html = (p: DocumentsViewProps) => renderToStaticMarkup(<DocumentsView {...p} />);

describe("the kinds of bloc 284", () => {
  it("six kinds, filterable from the address; an unknown kind is dropped (filter and list)", () => {
    expect(ISSUED_KINDS).toHaveLength(6);
    expect(docFilterOf({ kind: "supplier_payment" }).kind).toBe("supplier_payment");
    expect(docFilterOf({ kind: "invoice" }).kind).toBeNull();
    const list = parseIssuedList({ ok: true, items: [item({}), item({ id: "p1", kind: "supplier_payment" }), item({ id: "x", kind: "invoice" })] });
    expect(list?.items.map((i) => i.kind)).toEqual(["work_order", "supplier_payment"]);
    expect([isCancelKind("work_order_cancel"), isCancelKind("supplier_payment")]).toEqual([true, false]);
    expect(KIND_LABEL.supplier_payment).toBe("אישור תשלום לספק");
  });
  it("the list: the order and its number; a cancellation of an order with a minus; the kind filter has all six", () => {
    const h = html(base({ data: { state: "ok", tab: "issued", items: [item({}) as never, item({ id: "c5", kind: "work_order_cancel", number: 5, amount_agorot: -500000 }) as never], truncated: false, failures7d: 0 } }));
    expect(h).toContain("הזמנת עבודה #4");
    expect(h).toContain("ביטול הזמנת עבודה #5");
    expect(h).toContain("−₪5,000");
    for (const label of ["הזמנות עבודה", "ביטולי הזמנות", "אישורי תשלום לספקים", "ביטולי אישורי תשלום"]) expect(h).toContain(`>${label}</option>`);
    expect(h).toContain('placeholder="מספר מסמך"');
  });
  it("an opened order: the company on behalf of the committee, the supplier, the work, what it replaces", () => {
    const h = html(base({ opened: { key: "issued:w4", busy: false, data: { state: "ok", document: { id: "w4", kind: "work_order", payload: {
      issuer: { name: "ועד הבית הרצל 12", by: "company", company: "ניהול נכסים בע״מ", company_tax_id: "512345678", address: "הרצל 12, רמת גן" },
      supplier: { name: "אינסטלציה כהן", tax_id: "034567891" }, for: "תיקון נזילה", work: { description: "נזילה מהתקרה" }, replaces: { number: 1 } } } } } as never }));
    expect(h).toMatch(/<dt[^>]*>מנפיק<\/dt><dd[^>]*>ניהול נכסים בע״מ \(ח\.פ\. 512345678\), בשם ועד הבית הרצל 12<\/dd>/);
    expect(h).toMatch(/<dt[^>]*>הספק<\/dt><dd[^>]*>אינסטלציה כהן · ע\.מ\.\/ח\.פ\. 034567891<\/dd>/);
    expect(h).toMatch(/<dt[^>]*>העבודה<\/dt><dd[^>]*>תיקון נזילה<\/dd>/);
    expect(h).toMatch(/<dt[^>]*>מחליפה את<\/dt><dd[^>]*>הזמנה #1<\/dd>/);
    expect(h).not.toContain(">התקבל מאת</dt>");
  });
  it("an opened payment confirmation: how it was paid, the reference, the paid day; a cancellation: what and why", () => {
    // the opened document shows under its row in the list
    const h = html(base({ data: { state: "ok", tab: "issued", items: [item({ id: "p1", kind: "supplier_payment", number: 1 }) as never], truncated: false, failures7d: 0 },
      opened: { key: "issued:p1", busy: false, data: { state: "ok", document: { id: "p1", kind: "supplier_payment", received_on: "2026-12-05", payload: {
      issuer: { name: "נציגות הגפן 5" }, supplier: { name: "אינסטלציה כהן" }, method: { kind: "bank_transfer", reference: "R-1" }, work_order: { number: 4 }, late: true } } } } as never }));
    expect(h).toMatch(/<dt[^>]*>אמצעי התשלום<\/dt><dd[^>]*>העברה<\/dd>/);
    expect(h).toMatch(/<dt[^>]*>שולם ב-<\/dt><dd[^>]*>05\.12\.2026<\/dd>/);
    expect(h).toMatch(/<dt[^>]*>הזמנת עבודה<\/dt><dd[^>]*>#4<\/dd>/);
    expect(h).toContain("באיחור");
    const c = html(base({ data: { state: "ok", tab: "issued", items: [item({ id: "c1", kind: "supplier_payment_cancel", number: 2, amount_agorot: -500000 }) as never], truncated: false, failures7d: 0 },
      opened: { key: "issued:c1", busy: false, data: { state: "ok", document: { id: "c1", kind: "supplier_payment_cancel", payload: {
      cancels: { number: 1 }, reason: "סומן בטעות", supplier: { name: "אינסטלציה כהן" } } } } } as never }));
    expect(c).toMatch(/<dt[^>]*>מבטל את<\/dt><dd[^>]*>אישור #1<\/dd>/);
    expect(c).toMatch(/<dt[^>]*>הסיבה<\/dt><dd[^>]*>סומן בטעות<\/dd>/);
  });
});
