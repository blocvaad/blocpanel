// bloc SCORE-3 (SQL 288, החלטה 1135): בכרטיס הספק בפאנל — הדירוג שבניינים רואים (האמין), ולידו הממוצע הפשוט של הכוכבים כשהוא שונה,
// כדי שהצוות יראה פער (5.0 מדירוג אחד מוצג לבניינים 3.8). מרונדר לשרת (renderToStaticMarkup; בפאנל אין happy-dom).
import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SupplierVerifyCardView, RATING_TITLE, rawText, type Supplier, type SupplierCardViewProps } from "../SupplierVerifyCard";

const html = (el: unknown) => renderToStaticMarkup(el as never);
const SUP: Supplier = {
  id: "s1", business_name: "אינסטלציה כהן", category: "אינסטלציה", phone: "050-1234567", email: null, verification_status: "verified",
  business_license_number: null, professional_license_url: null, verification_rejection_reason: null, verified_at: "2026-11-02T10:00:00Z",
  rating: 3.8, rating_count: 1, rating_raw: 5, created_at: "2026-11-01T10:00:00Z", open_disputes: 0,
};
const card = (s: Partial<Supplier>) => html(createElement(SupplierVerifyCardView, { s: { ...SUP, ...s }, canVerify: true, mode: null, reason: "", busy: false, notice: null } as SupplierCardViewProps));

describe("the plain average next to the trusted rating", () => {
  it("one review of 5: the card says 3.8 (1) · ממוצע 5.0, and what the star is", () => {
    const h = card({});
    expect(h).toContain('data-supplier-rating="3.8"');
    expect(h.replace(/<!-- -->/g, "")).toContain("3.8 (1)<span");
    expect(h).toContain('data-supplier-raw="">');
    expect(h).toContain(" · ממוצע 5.0");
    expect(h).toContain(`title="${RATING_TITLE}"`);
  });
  it("the same number, no average yet (before SQL 288), or no reviews — nothing next to it", () => {
    expect(card({ rating: 4.8, rating_raw: 4.8, rating_count: 40 })).not.toContain("data-supplier-raw");
    expect(card({ rating_raw: undefined })).not.toContain("data-supplier-raw");
    expect(card({ rating_raw: null })).not.toContain("data-supplier-raw");
    const none = card({ rating: 0, rating_count: 0, rating_raw: null });
    expect(none).not.toContain("data-supplier-rating");
    expect(none).not.toContain("ממוצע");
  });
  it("rawText: one decimal; out of range or broken — nothing", () => {
    expect(rawText({ rating: 4.3, rating_raw: 4.6, rating_count: 5 })).toBe(" · ממוצע 4.6");
    expect(rawText({ rating: 4.34, rating_raw: 4.3, rating_count: 9 })).toBeNull();
    expect(rawText({ rating: 3.1, rating_raw: "1.0" as unknown as number, rating_count: 1 })).toBe(" · ממוצע 1.0");
    for (const bad of [0, 6, Number.NaN, "x" as unknown as number]) expect(rawText({ rating: 3.5, rating_raw: bad, rating_count: 3 })).toBeNull();
    expect(rawText({ rating: 3.8, rating_raw: 5, rating_count: 0 })).toBeNull();
  });
});
