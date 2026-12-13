// src/components/ui/contactGlyphs.tsx — bloc SUP-DIR (שלב 11; הבעלים 08/12 18:07: "כל האייקונים של הוואטסאפ והטלפון — באותו עיצוב
// אחיד בכל הפלטפורמות"; החלטות 1179, 1191): אותו ציור של שיחה ושל וואטסאפ כמו ב-bloc (components/ui/Icons — IconPhoneGlyph,
// IconWhatsAppGlyph): קו אחד בצבע הטקסט, במשקל 3 על 48. הוואטסאפ של bloc הוא בועה נקייה (הבעלים 22:06: "בלי שני וי"), לא הלוגו
// של וואטסאפ (סימן מסחרי). הבעלים 21:55 (1191): "כפתור מרובע בצבע ירוק עם אייקון של ווצאפ, והחייגן בצבע כחול, ותגדיל את
// האייקונים — בכל הפלטפורמות": ContactSquare — ריבוע מלא (הכחול והירוק של bloc) עם הסימן בלבן.
import type { SVGProps } from "react";

/** הציור — אותם נתיבים כמו ב-bloc (נעוץ בבדיקה): הטלפון, והבועה בלי ה-וי. */
export const PHONE_PATH = "M14 8c2 0 2.8.8 3.4 2.4l2 5a3.2 3.2 0 0 1-.8 3.6l-2 1.8a22 22 0 0 0 9.6 9.6l1.8-2a3.2 3.2 0 0 1 3.6-.8l5 2c1.6.6 2.4 1.4 2.4 3.4v4A4 4 0 0 1 36 42C20.6 40.6 7.4 27.4 6 12A4 4 0 0 1 10 8Z";
export const WA_BUBBLE = "M24 5c10.5 0 19 7.6 19 17 0 4.7-2.1 9-5.6 12.1l1.7 8-8.6-4c-2 .6-4.2.9-6.5.9-10.5 0-19-7.6-19-17S13.5 5 24 5Z";

/** שיחה בכחול, וואטסאפ בירוק — כמו ב-bloc (‎--call / --wa), בגוונים שנקראים על הרקע הכהה של הפאנל. */
export const CONTACT_COLOR = { call: "var(--blue)", whatsapp: "var(--green)" } as const;

type GlyphProps = Omit<SVGProps<SVGSVGElement>, "ref"> & { size?: number | string; color?: string };

const base = (size: number | string, color: string) => ({
  viewBox: "0 0 48 48", width: size, height: size, fill: "none", stroke: color, strokeWidth: 3,
  strokeLinecap: "round" as const, strokeLinejoin: "round" as const,
});

export function PhoneGlyph({ size = 24, color = "currentColor", ...rest }: GlyphProps) {
  return <svg {...base(size, color)} data-contact-mark="call" {...rest}><path d={PHONE_PATH} /></svg>;
}

export function WhatsAppGlyph({ size = 24, color = "currentColor", ...rest }: GlyphProps) {
  return <svg {...base(size, color)} data-contact-mark="whatsapp" {...rest}><path d={WA_BUBBLE} /></svg>;
}

/** הצבע המלא של bloc (‎--call = כחול המותג, ‎--wa): לבן עליהם 6.5:1 ו-5.1:1 — גם על הרקע הכהה של הפאנל (bloc UI-R9h: הכחול מהלוגו). */
export const CONTACT_SOLID = { call: "#0050E0", whatsapp: "#0D7F3C" } as const;

/** 1191: ריבוע מלא — כחול לשיחה, ירוק לוואטסאפ — והסימן בלבן, בגודל 60% מהריבוע. לעין (התווית — על הקישור שסביבו). */
export function ContactSquare({ kind, size = 30 }: { kind: "call" | "whatsapp"; size?: number }) {
  const Glyph = kind === "call" ? PhoneGlyph : WhatsAppGlyph;
  return (
    <span aria-hidden="true" data-contact-square={kind} style={{
      width: size, height: size, borderRadius: Math.round(size * 0.3), background: CONTACT_SOLID[kind], color: "#fff",
      display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
    }}>
      <Glyph size={Math.round(size * 0.6)} color="#fff" />
    </span>
  );
}
