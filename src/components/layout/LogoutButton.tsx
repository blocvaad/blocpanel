"use client";
// bloc LAUNCH-UX (החלטה 1229; הבעלים 09/12 14:08: "בכל פלטפורמה שיש לה התנתקות אני רוצה שיהיה בדיוק ככה כמו בהגדרות שלנו"):
// כפתור ההתנתקות של bloc — לבן, מסגרת אדומה דקה, האייקון והמילה באדום, ברוחב מלא ובגובה 52px, כמו בהגדרות של הדייר, הוועד, החברה
// והספק (components/settings/LogoutButton ב-bloc: bg-white border-red-200 text-red-600, 17px, 900). panel 66 (הבעלים 12/12: "וכפתור
// ההתנתקות צריך להיות גם אליפסה"): בפאנל, גלולה. האייקון — אותו ציור של bloc
// (IcoLogout danger: קו 1.8 על 24 בצבע ‎#EF4444), לא lucide. גם בחלון של "פג תוקף הסשן".
import type { CSSProperties } from "react";

/** הנתיבים של אייקון ההתנתקות ב-bloc (components/home/HomeActionIcons, IcoLogout danger) — נעוצים גם בבדיקה. */
export const LOGOUT_PATHS = ["M14 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3", "M10 8l-4 4 4 4", "M6 12h9"] as const;

/** הצבעים של bloc: red-200 למסגרת, red-600 למילה, ‎#EF4444 לאייקון. */
export const LOGOUT_COLORS = { surface: "#FFFFFF", line: "#FECACA", ink: "#DC2626", icon: "#EF4444" } as const;

export const LOGOUT_STYLE: CSSProperties = {
  display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", width: "100%", minHeight: "52px",
  padding: "10px 16px", borderRadius: "var(--pill)", background: LOGOUT_COLORS.surface, border: `1px solid ${LOGOUT_COLORS.line}`,
  color: LOGOUT_COLORS.ink, fontSize: "17px", fontWeight: 900, lineHeight: 1.35, fontFamily: "inherit", cursor: "pointer",
};

export function LogoutGlyph({ size = 24 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke={LOGOUT_COLORS.icon} strokeWidth={1.8}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" data-logout-glyph="">
      {LOGOUT_PATHS.map((d) => <path key={d} d={d} />)}
    </svg>
  );
}

export default function LogoutButton({ onClick, label = "התנתקות", disabled = false, style }: {
  onClick: () => void;
  label?: string;
  disabled?: boolean;
  /** מה שהמקום מוסיף (למשל flex בשורה של שני כפתורים). */
  style?: CSSProperties;
}) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} data-panel-logout=""
      style={style ? { ...LOGOUT_STYLE, ...style } : LOGOUT_STYLE}>
      <LogoutGlyph />
      {label}
    </button>
  );
}
