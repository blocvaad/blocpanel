// bloc SUP-DIR בפאנל (החלטה 1179; הבעלים 08/12 18:07: "כל האייקונים של הוואטסאפ והטלפון — באותו עיצוב אחיד בכל הפלטפורמות"):
// השיחה והוואטסאפ בפאנל מצוירים כמו ב-bloc — אותם נתיבים (נעוצים כאן ובבדיקה של bloc, tests/lib/supDirWiring), קו 3 על 48, בצבע
// הטקסט; שיחה בכחול, וואטסאפ בירוק. התצוגה המקדימה של המודעה ובורר הכפתור — הציור של bloc, לא lucide. 1191 (הבעלים 21:55):
// בשורות הטלפון (האדם, החברה, הוועד) — ריבוע כחול מלא עם הטלפון בלבן (ContactSquare). הוואטסאפ — בועה נקייה, בלי ה-וי (22:06).
import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as glyphs from "@/components/ui/contactGlyphs";
import { CONTACT_COLOR, CONTACT_SOLID, ContactSquare, PHONE_PATH, PhoneGlyph, WA_BUBBLE, WhatsAppGlyph } from "@/components/ui/contactGlyphs";
import { CTA_ICON } from "@/components/ads/studio/CtaEditor";
import AdPreview, { type AdPreviewProps } from "@/components/ads/studio/AdPreview";

const html = (el: any) => renderToStaticMarkup(el);
const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("the drawing of bloc", () => {
  it("the same paths as bloc (components/ui/Icons): the phone and the bubble — no ticks (the owner, 22:06)", () => {
    expect(PHONE_PATH).toBe("M14 8c2 0 2.8.8 3.4 2.4l2 5a3.2 3.2 0 0 1-.8 3.6l-2 1.8a22 22 0 0 0 9.6 9.6l1.8-2a3.2 3.2 0 0 1 3.6-.8l5 2c1.6.6 2.4 1.4 2.4 3.4v4A4 4 0 0 1 36 42C20.6 40.6 7.4 27.4 6 12A4 4 0 0 1 10 8Z");
    expect(WA_BUBBLE).toBe("M24 5c10.5 0 19 7.6 19 17 0 4.7-2.1 9-5.6 12.1l1.7 8-8.6-4c-2 .6-4.2.9-6.5.9-10.5 0-19-7.6-19-17S13.5 5 24 5Z");
    expect("WA_TICKS" in glyphs).toBe(false);
  });
  it("a line of 3 on 48 in the colour of the text; the size and the colour from the props", () => {
    const p = html(createElement(PhoneGlyph, { size: 16, color: CONTACT_COLOR.call, "aria-hidden": "true" }));
    expect(p).toContain('viewBox="0 0 48 48"');
    expect(p).toContain('width="16"');
    expect(p).toContain('stroke="var(--blue)"');
    expect(p).toContain('stroke-width="3"');
    expect(p).toContain('data-contact-mark="call"');
    expect(p).toContain('aria-hidden="true"');
    const w = html(createElement(WhatsAppGlyph, {}));
    expect(w).toContain('stroke="currentColor"');
    expect(w).toContain('data-contact-mark="whatsapp"');
    expect((w.match(/<path /g) ?? []).length).toBe(1);
    expect(CONTACT_COLOR).toEqual({ call: "var(--blue)", whatsapp: "var(--green)" });
  });
});

describe("where it is used", () => {
  it("the button picker and the ad preview: call and WhatsApp — the drawing of bloc", () => {
    expect(CTA_ICON.call).toBe(PhoneGlyph);
    expect(CTA_ICON.whatsapp).toBe(WhatsAppGlyph);
    const P: AdPreviewProps = { format: "card", advertiser: "פיצה השכונה", headline: "פיצה ב-49", body: null, ctaLabel: "שלחו הודעה", imageUrl: null, ctaKind: "whatsapp" } as AdPreviewProps;
    const h = html(createElement(AdPreview, P));
    const icon = h.slice(h.indexOf('data-ad-preview-cta-icon="whatsapp"'), h.indexOf("data-ad-preview-cta-label"));
    expect(icon).toContain('data-contact-mark="whatsapp"');
    const c = html(createElement(AdPreview, { ...P, ctaKind: "call" }));
    expect(c.slice(c.indexOf('data-ad-preview-cta-icon="call"'), c.indexOf("data-ad-preview-cta-label"))).toContain('data-contact-mark="call"');
  });
  it("the square (1191): solid blue / green with the mark in white, 60% of the square; for the eye only", () => {
    expect(CONTACT_SOLID).toEqual({ call: "#0050E0", whatsapp: "#0D7F3C" });   // bloc UI-R9h: the blue of the logo
    const s = html(createElement(ContactSquare, { kind: "call", size: 30 }));
    expect(s).toContain('data-contact-square="call"');
    expect(s).toContain('aria-hidden="true"');
    expect(s).toContain("background:#0050E0");
    expect(s).toContain("width:30px;height:30px;border-radius:9px");
    expect(s).toContain('width="18"');
    expect(s).toContain('stroke="#fff"');
    const w = html(createElement(ContactSquare, { kind: "whatsapp", size: 22 }));
    expect(w).toContain("background:#0D7F3C");
    expect(w).toContain('data-contact-mark="whatsapp"');
  });
  it("the phone rows (a person, a company, the committee) — the square of bloc in blue, not the lucide Phone; no lucide MessageCircle for WhatsApp", () => {
    for (const f of ["src/components/ui/PersonView.tsx", "src/components/ui/CompanyCard.tsx", "src/app/(panel)/committee/page.tsx"]) {
      const src = read(f);
      expect([f, /<ContactSquare kind="call" size=\{\d+\} \/>/.test(src)]).toEqual([f, true]);
      expect([f, /\bPhone\b[,} ]/.test(src.split("\n").filter((l) => l.includes("lucide-react") || l.includes("@/components/icons")).join("\n"))]).toEqual([f, false]);
    }
    for (const f of ["src/components/ads/studio/AdPreview.tsx", "src/components/ads/studio/CtaEditor.tsx"]) {
      expect([f, read(f).includes("MessageCircle")]).toEqual([f, false]);
    }
  });
});
