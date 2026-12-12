// src/components/icons/index.tsx, panel 66 (הבעלים 12/12 21:43: "האייקונים אני רוצה בסגנון שיש לנו ב-bloc ... ותתאים כל אחד לנושא
// שלו בעיצוב אישי"; 20:56: "רק בצבע אפור או לבן"). הסגנון של bloc (src/components/ui/Icons.tsx): ציור על רשת 48 עם מילוי רך, קו דק
// של 1.4 סביבו ופרטים עמוקים יותר. הציורים לקוחים מ-bloc כשיש שם את הנושא, ונוספו באותה יד לנושאים של הפאנל (ייבוא, מחלוקת, דיווח,
// באנר, לוג...). גליפים קטנים (ווי, איקס, חיצים) בקו הדק של bloc על רשת 24.
// הצבע ב-CSS (globals.css, ‎.ico): בתוך המסכים אפור, על הסגול לבן; color מעביר גוון אחד לכל השכבות.
// הקובץ נוצר בסקריפט (genicons_bloc.py) — לא לערוך ביד.
import type { CSSProperties, ReactElement, ReactNode, SVGProps } from "react";
export type IconProps = Omit<SVGProps<SVGSVGElement>, "color"> & {
  size?: number | string;
  color?: string;
  /** בשביל התאימות בלבד: העובי של הקו קבוע (כמו ב-bloc) */
  strokeWidth?: number | string;
  absoluteStrokeWidth?: boolean;
};
export type IconType = ((props: IconProps) => ReactElement) & { displayName?: string };

/** גוון אחד לכל השכבות: הקו והפרטים בצבע, המילוי בגוון רך שלו. */
function tint(c: string): CSSProperties {
  return { "--icl": c, "--icd": c, "--icf": `color-mix(in srgb, ${c} 14%, transparent)`, "--icc": "#fff" } as CSSProperties;
}

/** אייקון נושא: רשת 48, מילוי רך וקו דק (הסגנון של bloc). */
function duo(name: string, body: ReactNode): IconType {
  const Icon = ({ size = 24, color, strokeWidth: _sw, absoluteStrokeWidth: _abs, style, className, ...rest }: IconProps) => {
    const c = color ?? (typeof style?.color === "string" ? style.color : undefined);
    return (
      <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true" focusable="false"
        data-icon={name} className={className ? `ico ${className}` : "ico"} style={c ? { ...style, ...tint(c) } : style} {...rest}>
        {body}
      </svg>
    );
  };
  Icon.displayName = name;
  return Icon as IconType;
}

/** גליף: הקו הדק של bloc, רשת 24, בצבע הטקסט (בתוך המסכים אפור, על הסגול לבן). */
function glyph(name: string, body: ReactNode): IconType {
  const Icon = ({ size = 24, color, strokeWidth: _sw, absoluteStrokeWidth: _abs, style, ...rest }: IconProps) => (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"
      data-icon={name} style={{ ...style, color: color ?? style?.color ?? "var(--ic, currentColor)" }} {...rest}>
      {body}
    </svg>
  );
  Icon.displayName = name;
  return Icon as IconType;
}

/** תפעול: מסך ועליו דופק */
export const Activity = duo("Activity", <><rect x="6" y="9" width="36" height="25" rx="4" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M11 22h6l3.5-6.5 5.5 12 3.5-5.5H37" className="ic-d" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none"/><path d="M18 40h12M24 34v6" className="ic-l" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" fill="none"/></>);
/** עיגול וסימן קריאה */
export const AlertCircle = duo("AlertCircle", <><circle cx="24" cy="24" r="17" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M24 15.5v10" className="ic-d" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none"/><circle cx="24" cy="32" r="1.9" className="ic-df"/></>);
/** מתומן וסימן קריאה (קריטי) */
export const AlertOctagon = duo("AlertOctagon", <><path d="M40.2 30.7L30.7 40.2L17.3 40.2L7.8 30.7L7.8 17.3L17.3 7.8L30.7 7.8L40.2 17.3Z" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M24 15.5v10" className="ic-d" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none"/><circle cx="24" cy="32" r="1.9" className="ic-df"/></>);
/** משולש אזהרה (של bloc) */
export const AlertTriangle = duo("AlertTriangle", <><path className="ic-f ic-l" d="M21.4 8 6.6 34a3 3 0 0 0 2.6 4.5h29.6a3 3 0 0 0 2.6-4.5L26.6 8a3 3 0 0 0-5.2 0Z" strokeWidth={1.4} strokeLinejoin="round"/> <path className="ic-d" d="M24 19v9" strokeWidth={3} strokeLinecap="round"/> <circle className="ic-df" cx="24" cy="33" r="1.8"/></>);
/** ארכיון: ארגז עם מכסה */
export const Archive = duo("Archive", <><rect x="7" y="9" width="34" height="9" rx="2.5" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M10 18h28v17.5a3.5 3.5 0 0 1-3.5 3.5h-21a3.5 3.5 0 0 1-3.5-3.5V18Z" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M20 25h8" className="ic-d" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none"/></>);
/** החזרה מהארכיון */
export const ArchiveRestore = duo("ArchiveRestore", <><rect x="7" y="9" width="34" height="9" rx="2.5" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M10 18h28v17.5a3.5 3.5 0 0 1-3.5 3.5h-21a3.5 3.5 0 0 1-3.5-3.5V18Z" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M24 35v-10M19.5 29.5l4.5-4.5 4.5 4.5" className="ic-d" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none"/></>);
/** אימות: חותם ווי */
export const BadgeCheck = duo("BadgeCheck", <><path d="M24.0 7.0L27.7 10.3L32.5 9.3L34.0 14.0L38.7 15.5L37.7 20.3L41.0 24.0L37.7 27.7L38.7 32.5L34.0 34.0L32.5 38.7L27.7 37.7L24.0 41.0L20.3 37.7L15.5 38.7L14.0 34.0L9.3 32.5L10.3 27.7L7.0 24.0L10.3 20.3L9.3 15.5L14.0 14.0L15.5 9.3L20.3 10.3Z" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M17.5 24.5l4.5 4.5 8.5-9" className="ic-d" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none"/></>);
/** חסום */
export const Ban = duo("Ban", <><circle className="ic-f ic-l" cx="24" cy="24" r="16" strokeWidth={1.4}/> <path className="ic-d" d="M12.7 12.7l22.6 22.6" strokeWidth={2.4} strokeLinecap="round"/></>);
/** אנליטיקה (של bloc) */
export const BarChart3 = duo("BarChart3", <><rect className="ic-f ic-l" x="8" y="8" width="32" height="32" rx="5" strokeWidth={1.4}/> <path className="ic-d" d="M16 32v-6M24 32V18M32 32v-9" strokeWidth={2.6} strokeLinecap="round"/></>);
/** פעמון (של bloc) */
export const Bell = duo("Bell", <><path className="ic-f ic-l" d="M13 30v-6a11 11 0 0 1 22 0v6l3 4H10l3-4Z" strokeWidth={1.4} strokeLinejoin="round"/> <path className="ic-d" d="M20 34a4 4 0 0 0 8 0" fill="none" strokeWidth={1.4}/></>);
/** ספר פתוח */
export const BookOpen = duo("BookOpen", <><path d="M24 13.5C20 10.5 14 9.5 7 10.5v26c7-1 13 0 17 3 4-3 10-4 17-3v-26c-7-1-13 0-17 3Z" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M24 13.5v26" className="ic-l" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" fill="none"/><path d="M12 18h7M12 23h7M29 18h7M29 23h7" className="ic-d" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" fill="none"/></>);
/** חברות ניהול (של bloc) */
export const Briefcase = duo("Briefcase", <><rect className="ic-f ic-l" x="9" y="14" width="12" height="25" rx="2" strokeWidth={1.4}/> <rect className="ic-f ic-l" x="24" y="9" width="15" height="30" rx="2" strokeWidth={1.4}/> <g className="ic-lf"><circle cx="15" cy="20" r="1.5"/><circle cx="15" cy="26" r="1.5"/><circle cx="28" cy="15" r="1.5"/><circle cx="34" cy="15" r="1.5"/><circle cx="28" cy="22" r="1.5"/><circle cx="34" cy="22" r="1.5"/></g></>);
/** בניין (של bloc) */
export const Building = duo("Building", <><rect className="ic-f ic-l" x="11" y="7" width="26" height="33" rx="3" strokeWidth={1.4}/> <g className="ic-lf"><rect x="17" y="13" width="4" height="4" rx="1"/><rect x="27" y="13" width="4" height="4" rx="1"/><rect x="17" y="21" width="4" height="4" rx="1"/><rect x="27" y="21" width="4" height="4" rx="1"/></g> <path className="ic-d" d="M20 40v-6h8v6" strokeWidth={1.4} fill="none"/></>);
/** בניין (של bloc) */
export const Building2 = duo("Building2", <><rect className="ic-f ic-l" x="11" y="7" width="26" height="33" rx="3" strokeWidth={1.4}/> <g className="ic-lf"><rect x="17" y="13" width="4" height="4" rx="1"/><rect x="27" y="13" width="4" height="4" rx="1"/><rect x="17" y="21" width="4" height="4" rx="1"/><rect x="27" y="21" width="4" height="4" rx="1"/></g> <path className="ic-d" d="M20 40v-6h8v6" strokeWidth={1.4} fill="none"/></>);
/** בניין חדש: בניין וניצוץ */
export const BuildingNew = duo("BuildingNew", <><rect className="ic-f ic-l" x="11" y="7" width="26" height="33" rx="3" strokeWidth={1.4}/> <g className="ic-lf"><rect x="17" y="13" width="4" height="4" rx="1"/><rect x="27" y="13" width="4" height="4" rx="1"/><rect x="17" y="21" width="4" height="4" rx="1"/><rect x="27" y="21" width="4" height="4" rx="1"/></g> <path className="ic-d" d="M20 40v-6h8v6" strokeWidth={1.4} fill="none"/><path d="M40 3.5l1.4 3.4 3.4 1.4-3.4 1.4-1.4 3.4-1.4-3.4-3.4-1.4 3.4-1.4 1.4-3.4Z" className="ic-df"/></>);
/** לוח שנה (של bloc) */
export const Calendar = duo("Calendar", <><rect className="ic-f ic-l" x="8" y="11" width="32" height="29" rx="4" strokeWidth={1.4}/> <path className="ic-l" d="M8 19h32" strokeWidth={1.4}/> <path className="ic-l" d="M16 7v6M32 7v6" strokeWidth={1.4} strokeLinecap="round"/> <g className="ic-df"><circle cx="17" cy="27" r="1.8"/><circle cx="24" cy="27" r="1.8"/><circle cx="31" cy="27" r="1.8"/><circle cx="17" cy="34" r="1.8"/><circle cx="24" cy="34" r="1.8"/></g></>);
/** לוח שנה וּוִי */
export const CalendarCheck = duo("CalendarCheck", <><rect x="8" y="11" width="32" height="29" rx="4" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M8 19h32" className="ic-l" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" fill="none"/><path d="M16 7v6M32 7v6" className="ic-l" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" fill="none"/><path d="M18 29.5l4 4 8-8.5" className="ic-d" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none"/></>);
/** לוח שנה ופלוס */
export const CalendarPlus = duo("CalendarPlus", <><rect x="8" y="11" width="32" height="29" rx="4" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M8 19h32" className="ic-l" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" fill="none"/><path d="M16 7v6M32 7v6" className="ic-l" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" fill="none"/><path d="M24 24v11M18.5 29.5h11" className="ic-d" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none"/></>);
/** הודעה פרטית: בועה ומנעול */
export const ChatLock = duo("ChatLock", <><path d="M9 9h22a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H19l-6.5 5v-5H9a3 3 0 0 1-3-3V12a3 3 0 0 1 3-3Z" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><g className="ic-df"><circle cx="13.5" cy="18" r="1.7"/><circle cx="19.5" cy="18" r="1.7"/><circle cx="25.5" cy="18" r="1.7"/></g><rect x="27" y="28.5" width="15" height="12" rx="3" className="ic-c ic-l" strokeWidth={1.4}/><path d="M30.5 28.5V26a4 4 0 0 1 8 0v2.5" className="ic-l" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" fill="none"/><circle cx="34.5" cy="34.5" r="1.7" className="ic-df"/></>);
/** עיגול וּוִי (של bloc) */
export const CheckCircle = duo("CheckCircle", <><circle className="ic-f ic-l" cx="24" cy="24" r="16" strokeWidth={1.4}/> <path className="ic-d" d="M16.5 24.5l5 5 10-10.5" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round"/></>);
/** עיגול וּוִי (של bloc) */
export const CheckCircle2 = duo("CheckCircle2", <><circle className="ic-f ic-l" cx="24" cy="24" r="16" strokeWidth={1.4}/> <path className="ic-d" d="M16.5 24.5l5 5 10-10.5" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round"/></>);
/** לוח כתיבה */
export const ClipboardText = duo("ClipboardText", <><rect x="10" y="9" width="28" height="32" rx="4" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><rect x="17.5" y="6" width="13" height="7" rx="2.5" className="ic-c ic-l" strokeWidth={1.4}/><path d="M17 21h14M17 27h14M17 33h8" className="ic-d" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" fill="none"/></>);
/** שעון (של bloc) */
export const Clock = duo("Clock", <><circle className="ic-f ic-l" cx="24" cy="24" r="16" strokeWidth={1.4}/> <path className="ic-d" d="M24 14v10l7 4" strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round"/></>);
/** מטבעות */
export const Coins = duo("Coins", <><path d="M7 25v11c0 2.5 5 4.5 11 4.5S29 38.5 29 36V25" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><ellipse cx="18" cy="25" rx="11" ry="4.5" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M7 30.5c0 2.5 5 4.5 11 4.5s11-2 11-4.5" className="ic-l" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" fill="none"/><circle cx="32" cy="15.5" r="9.5" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><text className="ic-df" x="32" y="16" textAnchor="middle" dominantBaseline="central" fontSize="11" fontWeight="900" fontFamily="Arial, sans-serif">₪</text></>);
/** תשלום בכרטיס (של bloc) */
export const CreditCard = duo("CreditCard", <><rect className="ic-f ic-l" x="7" y="13" width="34" height="22" rx="4" strokeWidth={1.4}/> <path className="ic-l" d="M7 20h34" strokeWidth={3.4}/> <path className="ic-d" d="M13 29h8" strokeWidth={1.4} strokeLinecap="round"/></>);
/** כתר (של bloc) */
export const Crown = duo("Crown", <><path className="ic-f ic-l" d="M6 14l8 8 10-12 10 12 8-8-3.2 22H9.2L6 14Z" strokeWidth={1.4} strokeLinejoin="round"/> <path className="ic-l" d="M9 38h30" strokeWidth={1.4} strokeLinecap="round"/> <circle className="ic-df" cx="24" cy="26" r="2"/></>);
/** גיבוי: מסד ושעון */
export const DatabaseBackup = duo("DatabaseBackup", <><path d="M9 12v22c0 2.8 5.8 5 13 5 1.4 0 2.8-.1 4-.3" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><ellipse cx="22" cy="12" rx="13" ry="5" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M35 12v9" className="ic-l" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" fill="none"/><path d="M9 23c0 2.8 5.8 5 13 5 1.3 0 2.6-.1 3.8-.2" className="ic-l" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" fill="none"/><circle cx="35" cy="33" r="7.5" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M35 29.5v4l2.6 1.6" className="ic-d" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none"/></>);
/** משוב (של bloc) */
export const Feedback = duo("Feedback", <><path className="ic-f ic-l" d="M10 9h28a4 4 0 0 1 4 4v17a4 4 0 0 1-4 4H22l-8 6.5V34h-4a4 4 0 0 1-4-4V13a4 4 0 0 1 4-4Z" strokeWidth={1.4} strokeLinejoin="round"/> <path className="ic-c ic-l" d="M24 28.5s-6.5-3.9-6.5-8.3A3.6 3.6 0 0 1 24 18.4a3.6 3.6 0 0 1 6.5 1.8c0 4.4-6.5 8.3-6.5 8.3Z" strokeWidth={1.4} strokeLinejoin="round"/></>);
/** מסמך (של bloc) */
export const FileText = duo("FileText", <><path className="ic-f ic-l" d="M13 8h13l9 9v21a2 2 0 0 1-2 2H13a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2Z" strokeWidth={1.4} strokeLinejoin="round"/> <path className="ic-l" d="M26 8v9h9" strokeWidth={1.4} fill="none" strokeLinejoin="round"/> <path className="ic-d" d="M17 25h13M17 30h13M17 35h8" strokeWidth={1.4} strokeLinecap="round"/></>);
/** סרט הערב: לוח צילום */
export const Film = duo("Film", <><rect x="7" y="19" width="34" height="21" rx="3.5" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M7.4 19 9 12.8a3 3 0 0 1 3.6-2.2L40.6 17.3l-.6 1.7Z" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M16.5 11.6l2.6 6.4M25.5 13.8l2.6 5.4M34 15.9l1.7 3.3" className="ic-d" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none"/><path d="M21 25.5v9l7.5-4.5-7.5-4.5Z" className="ic-df"/></>);
/** דיווח: דגל */
export const Flag = duo("Flag", <><path d="M12 42V7" className="ic-l" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none"/><path d="M12 9h23.5a1.5 1.5 0 0 1 1.2 2.4L32 17.5l4.7 6.1a1.5 1.5 0 0 1-1.2 2.4H12" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/></>);
/** אש (של bloc) */
export const Flame = duo("Flame", <><path className="ic-f ic-l" d="M24 6c1.2 6.2 8.8 9.4 8.8 18.6a8.8 8.8 0 0 1-17.6 0c0-4.3 2.1-7 3.8-9 .3 3.1 1.7 4.7 3.4 5.3C21.9 15.6 21.3 10.3 24 6Z" strokeWidth={1.4} strokeLinejoin="round"/> <path className="ic-df" d="M24 26.5c2.1 1.7 3.2 3.3 3.2 5.2a3.2 3.2 0 0 1-6.4 0c0-1.9 1.1-3.5 3.2-5.2Z"/></>);
/** מתנה (של bloc) */
export const Gift = duo("Gift", <><rect className="ic-f ic-l" x="9" y="17" width="30" height="8" rx="2" strokeWidth={1.4}/> <path className="ic-f ic-l" d="M12 25v13a2 2 0 0 0 2 2h20a2 2 0 0 0 2-2V25" strokeWidth={1.4}/> <path className="ic-l" d="M24 17v23" strokeWidth={1.4}/> <path className="ic-d" d="M24 17s-3-8-7-6 3 6 7 6Zm0 0s3-8 7-6-3 6-7 6Z" fill="none" strokeWidth={1.4} strokeLinejoin="round"/></>);
/** עולם */
export const Globe = duo("Globe", <><circle cx="24" cy="24" r="17" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M7 24h34M24 7c5.5 4.5 5.5 29.5 0 34M24 7c-5.5 4.5-5.5 29.5 0 34" className="ic-l" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" fill="none"/><path d="M10 15h28M10 33h28" className="ic-d" strokeWidth={1.2} strokeLinecap="round" strokeLinejoin="round" fill="none"/></>);
/** יד נותנת (של bloc) */
export const HandCoins = duo("HandCoins", <><path className="ic-df" d="M24 23.5s-7-4.3-7-9.6a3.9 3.9 0 0 1 7-2.4 3.9 3.9 0 0 1 7 2.4c0 5.3-7 9.6-7 9.6Z"/> <rect className="ic-f ic-l" x="4.5" y="27.5" width="6" height="13" rx="2" strokeWidth={1.4}/> <path className="ic-l" d="M10.5 30.5h5.2c1.3 0 2.6.3 3.8.9l2.6 1.3h6.4a2.6 2.6 0 0 1 0 5.2h-6.6" fill="none" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round"/> <path className="ic-f ic-l" d="M10.5 38.5h7.3c1.7 0 3.4-.4 4.9-1.2l12.4-6.6a2.9 2.9 0 0 1 3.9 1.1 2.9 2.9 0 0 1-.9 3.9l-12.2 7.7a8.6 8.6 0 0 1-4.6 1.3H10.5" strokeWidth={1.4} strokeLinejoin="round"/></>);
/** סולמית (של bloc) */
export const Hash = duo("Hash", <><rect className="ic-f ic-l" x="8" y="8" width="32" height="32" rx="8" strokeWidth={1.4}/> <path className="ic-l" d="M19 15l-2 18M31 15l-2 18M15 21h18M14 29h18" strokeWidth={1.4} strokeLinecap="round"/></>);
/** לב (של bloc) */
export const Heart = duo("Heart", <><path className="ic-f ic-l" d="M24 40S8 30 8 19a8 8 0 0 1 16-5 8 8 0 0 1 16 5c0 11-16 21-16 21Z" strokeWidth={1.4} strokeLinejoin="round"/></>);
/** היסטוריה: שעון וחץ אחורה */
export const History = duo("History", <><circle cx="25" cy="24" r="15" className="ic-f"/><path d="M11.3 18.5A15 15 0 1 1 11.6 31" className="ic-l" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" fill="none"/><path d="M8.5 13.5l2.8 5 5-2.8" className="ic-l" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" fill="none"/><path d="M25 16v8.5l5.5 3.5" className="ic-d" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none"/></>);
/** בית (של bloc) */
export const Home = duo("Home", <><path className="ic-l" d="M8 22 24 8l16 14" strokeWidth={1.4} fill="none" strokeLinecap="round" strokeLinejoin="round"/> <path className="ic-f ic-l" d="M12 20v18a2 2 0 0 0 2 2h20a2 2 0 0 0 2-2V20" strokeWidth={1.4} strokeLinejoin="round"/> <path className="ic-d" d="M20 40V28h8v12" strokeWidth={1.4} fill="none" strokeLinejoin="round"/></>);
/** שעון חול */
export const Hourglass = duo("Hourglass", <><path d="M15 7.5h18v6c0 4.5-4.5 7.5-7.5 10.5 3 3 7.5 6 7.5 10.5v6H15v-6c0-4.5 4.5-7.5 7.5-10.5C19.5 21 15 18 15 13.5v-6Z" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M11.5 7.5h25M11.5 40.5h25" className="ic-d" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none"/><path d="M19.5 37c.8-3 3-4.6 4.5-5.8 1.5 1.2 3.7 2.8 4.5 5.8Z" className="ic-df"/></>);
/** תיבת התראות */
export const Inbox = duo("Inbox", <><path d="M7 26 12.5 10h23L41 26v10a4 4 0 0 1-4 4H11a4 4 0 0 1-4-4V26Z" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M7 26h10l2.5 4.5h9L31 26h10" className="ic-l" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" fill="none"/></>);
/** מידע (של bloc) */
export const Info = duo("Info", <><circle className="ic-f ic-l" cx="24" cy="24" r="17" strokeWidth={1.4}/> <circle className="ic-df" cx="24" cy="16" r="2.4"/> <rect className="ic-df" x="21.6" y="21" width="4.8" height="13" rx="2.4"/></>);
/** מפתח (של bloc) */
export const Key = duo("Key", <><circle className="ic-f ic-l" cx="16" cy="16" r="8.5" strokeWidth={1.4}/> <circle className="ic-lf" cx="16" cy="16" r="2.8"/> <path className="ic-l" d="M22 22l14 14" strokeWidth={2.6} strokeLinecap="round"/> <path className="ic-d" d="M31 31l4 4M28 34l3 3" strokeWidth={2.6} strokeLinecap="round"/></>);
/** בנק: ספקי סליקה (של bloc) */
export const Landmark = duo("Landmark", <><path className="ic-f ic-l" d="M8 18.5 24 9l16 9.5v2.5H8z" strokeWidth={1.4} strokeLinejoin="round"/> <path className="ic-l" d="M13 24.5v10M20.3 24.5v10M27.7 24.5v10M35 24.5v10" strokeWidth={2.6} strokeLinecap="round"/> <rect className="ic-f ic-l" x="7" y="36.5" width="34" height="4.5" rx="1.6" strokeWidth={1.4}/> <circle className="ic-df" cx="24" cy="16" r="2"/></>);
/** סקירה (של bloc) */
export const LayoutDashboard = duo("LayoutDashboard", <><rect className="ic-lf" x="8" y="8" width="14" height="14" rx="3"/> <rect className="ic-f ic-l" x="26" y="8" width="14" height="14" rx="3" strokeWidth={1.4}/> <rect className="ic-f ic-l" x="8" y="26" width="14" height="14" rx="3" strokeWidth={1.4}/> <rect className="ic-lf" x="26" y="26" width="14" height="14" rx="3"/></>);
/** מסך הבית של האפליקציה */
export const LayoutTemplate = duo("LayoutTemplate", <><rect x="13" y="5" width="22" height="38" rx="5" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><rect x="17" y="11" width="14" height="8" rx="2" className="ic-lf"/><rect x="17" y="22" width="6" height="6" rx="1.6" className="ic-lf"/><rect x="25" y="22" width="6" height="6" rx="1.6" className="ic-c ic-l" strokeWidth={1.2}/><path d="M21 38h6" className="ic-d" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none"/></>);
/** עלה (של bloc) */
export const Leaf = duo("Leaf", <><path className="ic-f ic-l" d="M24 30c-1-8 3-14 10-16-1 8-5 14-10 16Z" strokeWidth={1.4} strokeLinejoin="round"/> <path className="ic-f ic-l" d="M24 30c-1-8-3-14-10-16 1 8 5 14 10 16Z" strokeWidth={1.4} strokeLinejoin="round"/> <path className="ic-d" d="M24 22v16" strokeWidth={1.4} strokeLinecap="round"/></>);
/** נורה (של bloc) */
export const Lightbulb = duo("Lightbulb", <><path className="ic-f ic-l" d="M24 7.5a11 11 0 0 0-6.4 19.9c1.3 1 2 2.4 2 4V32h8.8v-.6c0-1.6.7-3 2-4A11 11 0 0 0 24 7.5Z" strokeWidth={1.4} strokeLinejoin="round"/> <rect className="ic-f ic-l" x="19.6" y="32" width="8.8" height="6" rx="1.6" strokeWidth={1.4}/> <path className="ic-d" d="M19.6 35h8.8M22 41.5h4M21 22.5l3 3 3-3" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round"/></>);
/** גרף קו */
export const LineChart = duo("LineChart", <><rect x="8" y="8" width="32" height="32" rx="5" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M14 31.5l6.5-7.5 5 4 8.5-11" className="ic-d" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none"/><circle cx="34" cy="17" r="2.2" className="ic-df"/></>);
/** רשימה */
export const ListBullets = duo("ListBullets", <><rect x="8" y="8" width="32" height="32" rx="5" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><g className="ic-lf"><circle cx="16" cy="17" r="1.9"/><circle cx="16" cy="24" r="1.9"/><circle cx="16" cy="31" r="1.9"/></g><path d="M21 17h12M21 24h12M21 31h8" className="ic-d" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none"/></>);
/** רשימת בדיקות */
export const ListChecks = duo("ListChecks", <><rect x="8" y="8" width="32" height="32" rx="5" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M13.5 17.5l2 2 3.5-3.5M13.5 28.5l2 2 3.5-3.5" className="ic-d" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none"/><path d="M23 18h10M23 29h10" className="ic-l" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" fill="none"/></>);
/** מנעול (של bloc) */
export const Lock = duo("Lock", <><rect className="ic-f ic-l" x="11" y="21" width="26" height="19" rx="5" strokeWidth={1.4}/> <path className="ic-l" d="M16 21v-4a8 8 0 0 1 16 0v4" strokeWidth={1.4} fill="none" strokeLinecap="round"/> <circle className="ic-lf" cx="24" cy="29" r="3"/><rect className="ic-lf" x="22.6" y="30" width="2.8" height="6" rx="1.4"/></>);
/** מייל (של bloc) */
export const Mail = duo("Mail", <><path className="ic-f ic-l" d="M7 20.5 24 9l17 11.5" strokeWidth={1.4} strokeLinejoin="round"/> <rect className="ic-c ic-l" x="12" y="11" width="24" height="20" rx="2.5" strokeWidth={1.4}/> <g className="ic-d" strokeWidth={2} strokeLinecap="round"><path d="M17 17h14"/><path d="M17 22h9"/></g> <path className="ic-f ic-l" d="M7 20.5V36a3 3 0 0 0 3 3h28a3 3 0 0 0 3-3V20.5L24 31.5Z" strokeWidth={1.4} strokeLinejoin="round"/> <path className="ic-l" d="m7.8 37.8 12.7-9.2M40.2 37.8l-12.7-9.2" strokeWidth={1.4} strokeLinecap="round"/></>);
/** מיקום (של bloc) */
export const MapPin = duo("MapPin", <><path className="ic-f ic-l" d="M24 42c8-8 14-15 14-22a14 14 0 1 0-28 0c0 7 6 14 14 22Z" strokeWidth={1.4} strokeLinejoin="round"/> <circle className="ic-lf" cx="24" cy="20" r="5"/></>);
/** רמקול: פרסומות (של bloc) */
export const Megaphone = duo("Megaphone", <><path className="ic-f ic-l" d="M8 20v8a2.5 2.5 0 0 0 2.5 2.5H15l11 6.5v-27L15 17.5H10.5A2.5 2.5 0 0 0 8 20Z" strokeWidth={1.4} strokeLinejoin="round"/> <path className="ic-f ic-l" d="M15 30.5v4a3 3 0 0 0 6 0v-1" strokeWidth={1.4} strokeLinejoin="round"/> <path className="ic-l" d="M32 19a7 7 0 0 1 0 10" strokeWidth={1.4} fill="none" strokeLinecap="round"/></>);
/** הודעה (של bloc) */
export const MessageCircle = duo("MessageCircle", <><path className="ic-f ic-l" d="M10 12h28a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3H22l-8 6v-6h-4a3 3 0 0 1-3-3V15a3 3 0 0 1 3-3Z" strokeWidth={1.4} strokeLinejoin="round"/> <g className="ic-df"><circle cx="17" cy="22" r="2"/><circle cx="24" cy="22" r="2"/><circle cx="31" cy="22" r="2"/></g></>);
/** הודעה עם טקסט */
export const MessageSquareText = duo("MessageSquareText", <><path d="M10 12h28a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3H22l-8 6v-6h-4a3 3 0 0 1-3-3V15a3 3 0 0 1 3-3Z" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M15 20h18M15 25.5h11" className="ic-d" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none"/></>);
/** ניווט */
export const Navigation = duo("Navigation", <><path d="M39 9 9 21.5l13.2 4.3L26.5 39 39 9Z" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M22.2 25.8 39 9" className="ic-l" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" fill="none"/></>);
/** הודעות לבניינים: מטוס נייר */
export const PaperPlane = duo("PaperPlane", <><path d="M40.5 8.5 7.6 21.2c-1.2.5-1.1 2.2.1 2.6l11.4 3.7 3.7 11.4c.4 1.2 2.1 1.3 2.6.1L40.5 8.5Z" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M19 27.5 40.5 8.5" className="ic-d" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" fill="none"/></>);
/** השהיה */
export const PauseCircle = duo("PauseCircle", <><circle cx="24" cy="24" r="17" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M20 17.5v13M28 17.5v13" className="ic-d" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none"/></>);
/** אחוז */
export const Percent = duo("Percent", <><circle cx="24" cy="24" r="17" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M30.5 17.5l-13 13" className="ic-d" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none"/><circle cx="18.6" cy="18.6" r="2.7" className="ic-d" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none"/><circle cx="29.4" cy="29.4" r="2.7" className="ic-d" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none"/></>);
/** טלפון (של bloc) */
export const Phone = duo("Phone", <><path className="ic-f ic-l" d="M14 8c2 0 2.8.8 3.4 2.4l2 5a3.2 3.2 0 0 1-.8 3.6l-2 1.8a22 22 0 0 0 9.6 9.6l1.8-2a3.2 3.2 0 0 1 3.6-.8l5 2c1.6.6 2.4 1.4 2.4 3.4v4A4 4 0 0 1 36 42C20.6 40.6 7.4 27.4 6 12A4 4 0 0 1 10 8Z" strokeWidth={1.4} strokeLinejoin="round"/></>);
/** עוגה */
export const PieChart = duo("PieChart", <><circle cx="22.5" cy="25.5" r="15" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M27 7.5v14h14A14 14 0 0 0 27 7.5Z" className="ic-df"/></>);
/** ניגון (של bloc) */
export const PlayCircle = duo("PlayCircle", <><circle className="ic-f ic-l" cx="24" cy="24" r="17" strokeWidth={1.4}/> <path className="ic-lf" d="M20.5 16.8v14.4a1 1 0 0 0 1.5.86l11.6-7.2a1 1 0 0 0 0-1.72L22 15.94a1 1 0 0 0-1.5.86Z"/></>);
/** חיבור / webhook: תקע */
export const Plug = duo("Plug", <><path d="M18 7v8M30 7v8" className="ic-d" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none"/><path d="M13 15h22v6a11 11 0 0 1-22 0v-6Z" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M24 32v9" className="ic-l" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none"/></>);
/** מדפסת */
export const Printer = duo("Printer", <><rect x="14" y="7" width="20" height="10" rx="2" className="ic-c ic-l" strokeWidth={1.4}/><rect x="7" y="16" width="34" height="16" rx="4" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><rect x="14" y="27" width="20" height="13" rx="2" className="ic-c ic-l" strokeWidth={1.4}/><path d="M18 32h12M18 36h8" className="ic-d" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" fill="none"/><circle cx="35" cy="21.5" r="1.7" className="ic-df"/></>);
/** חי (של bloc) */
export const Radio = duo("Radio", <><circle className="ic-f ic-l" cx="24" cy="24" r="17" strokeWidth={1.4}/> <path className="ic-df ic-d" d="M26.5 11 16 26.5h7.5L21.5 37 32 21.5h-7.5L26.5 11Z" strokeWidth={1.2} strokeLinejoin="round"/></>);
/** קבלה: משלמים והחזרים */
export const Receipt = duo("Receipt", <><path d="M11 7h26v34l-4.3-3-4.4 3-4.3-3-4.3 3-4.4-3L11 41V7Z" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M17 16h14M17 22h14M17 28h8" className="ic-d" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none"/></>);
/** מחלוקת: מאזניים */
export const Scale = duo("Scale", <><path d="M24 9v30M15 40h18" className="ic-l" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" fill="none"/><path d="M10 14h28" className="ic-d" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none"/><path d="M5.5 27 10 15.5 14.5 27" className="ic-l" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" fill="none"/><path d="M5.5 27a4.5 4.5 0 0 0 9 0Z" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M33.5 27 38 15.5 42.5 27" className="ic-l" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" fill="none"/><path d="M33.5 27a4.5 4.5 0 0 0 9 0Z" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><circle cx="24" cy="9.5" r="2.2" className="ic-df"/></>);
/** לוג פעולות: דף ושעון */
export const ScrollText = duo("ScrollText", <><rect x="8" y="7" width="27" height="33" rx="4" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M14 15h15M14 21h15M14 27h8" className="ic-d" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" fill="none"/><circle cx="34" cy="34" r="8" className="ic-c ic-l" strokeWidth={1.4}/><path d="M34 30.5v4l2.6 1.6" className="ic-d" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none"/></>);
/** חיפוש (מסך) */
export const SearchDuo = duo("SearchDuo", <><circle cx="21" cy="21" r="12.5" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M30.5 30.5 39 39" className="ic-d" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" fill="none"/><path d="M15.5 19a6.5 6.5 0 0 1 4.5-4.4" className="ic-l" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" fill="none"/></>);
/** הגדרות (של bloc) */
export const Settings = duo("Settings", <><path className="ic-f ic-l" d="M21 4h6l1 4.2a16 16 0 0 1 4.3 1.8l3.7-2.3 4.3 4.3-2.3 3.7a16 16 0 0 1 1.8 4.3L44 21v6l-4.2 1a16 16 0 0 1-1.8 4.3l2.3 3.7-4.3 4.3-3.7-2.3a16 16 0 0 1-4.3 1.8L27 44h-6l-1-4.2a16 16 0 0 1-4.3-1.8l-3.7 2.3-4.3-4.3 2.3-3.7A16 16 0 0 1 8.2 28L4 27v-6l4.2-1a16 16 0 0 1 1.8-4.3L7.7 12l4.3-4.3 3.7 2.3A16 16 0 0 1 20 8.2L21 4Z" strokeWidth={1.4} strokeLinejoin="round"/> <circle className="ic-c ic-l" cx="24" cy="24" r="6" strokeWidth={1.4}/></>);
/** מגן (של bloc) */
export const Shield = duo("Shield", <><path className="ic-f ic-l" d="M24 6l14 5v9c0 8.5-5.6 16.3-14 19-8.4-2.7-14-10.5-14-19v-9l14-5Z" strokeWidth={1.4} strokeLinejoin="round"/> <path className="ic-d" d="M17.5 24l4.5 4.5 8.5-9" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round"/></>);
/** מגן וסימן קריאה */
export const ShieldAlert = duo("ShieldAlert", <><path d="M24 6l14 5v9c0 8.5-5.6 16.3-14 19-8.4-2.7-14-10.5-14-19v-9l14-5Z" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M24 15v10" className="ic-d" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none"/><circle cx="24" cy="31" r="1.9" className="ic-df"/></>);
/** אבטחה (של bloc) */
export const ShieldCheck = duo("ShieldCheck", <><path className="ic-f ic-l" d="M24 6l14 5v9c0 8.5-5.6 16.3-14 19-8.4-2.7-14-10.5-14-19v-9l14-5Z" strokeWidth={1.4} strokeLinejoin="round"/> <path className="ic-d" d="M17.5 24l4.5 4.5 8.5-9" strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round"/></>);
/** בקרת כסף: מגן ו-₪ */
export const ShieldShekel = duo("ShieldShekel", <><path d="M24 6l14 5v9c0 8.5-5.6 16.3-14 19-8.4-2.7-14-10.5-14-19v-9l14-5Z" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><text className="ic-df" x="24" y="22.5" textAnchor="middle" dominantBaseline="central" fontSize="17" fontWeight="900" fontFamily="Arial, sans-serif">₪</text></>);
/** מגן ואיקס */
export const ShieldX = duo("ShieldX", <><path d="M24 6l14 5v9c0 8.5-5.6 16.3-14 19-8.4-2.7-14-10.5-14-19v-9l14-5Z" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M19 18.5l10 10M29 18.5l-10 10" className="ic-d" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none"/></>);
/** שטר ₪ (של bloc) */
export const Shekel = duo("Shekel", <><rect className="ic-f ic-l" x="4" y="10" width="40" height="28" rx="6" strokeWidth={1.4}/> <text className="ic-lf" x="24" y="25" textAnchor="middle" dominantBaseline="central" fontSize="20" fontWeight="900" fontFamily="Arial, sans-serif">₪</text></>);
/** טלפון נייד (של bloc) */
export const Smartphone = duo("Smartphone", <><rect className="ic-f ic-l" x="14" y="6" width="20" height="36" rx="5" strokeWidth={1.4}/> <path className="ic-d" d="M20 37h8" strokeWidth={1.4} strokeLinecap="round"/></>);
/** חיוך (של bloc) */
export const Smile = duo("Smile", <><circle className="ic-f ic-l" cx="24" cy="24" r="18" strokeWidth={1.4}/> <circle className="ic-lf" cx="17.5" cy="20" r="2"/> <circle className="ic-lf" cx="30.5" cy="20" r="2"/> <path className="ic-l" d="M16 28c2 3.5 5 5.2 8 5.2s6-1.7 8-5.2" strokeWidth={1.4} strokeLinecap="round"/></>);
/** ניצוץ (של bloc) */
export const Sparkles = duo("Sparkles", <><path className="ic-f ic-l" d="M24 6l3.5 10.5a5 5 0 0 0 3.2 3.2L41 23l-10.3 3.3a5 5 0 0 0-3.2 3.2L24 40l-3.5-10.5a5 5 0 0 0-3.2-3.2L7 23l10.3-3.3a5 5 0 0 0 3.2-3.2L24 6Z" strokeWidth={1.4} strokeLinejoin="round"/> <path className="ic-lf" d="M37 8l1 3 3 1-3 1-1 3-1-3-3-1 3-1 1-3Z"/></>);
/** כוכב (של bloc) */
export const Star = duo("Star", <><path className="ic-f ic-l" d="M24 7.5l4.9 10 11 1.6-8 7.8 1.9 11L24 32.7l-9.8 5.2 1.9-11-8-7.8 11-1.6 4.9-10Z" strokeWidth={1.4} strokeLinejoin="round"/> <path className="ic-d" d="M24 16.5l2.2 4.5 5 .7" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round"/></>);
/** דירוג ספק (של bloc) */
export const StarReview = duo("StarReview", <><path className="ic-f ic-l" d="m24 7 5.2 10.6 11.6 1.7-8.4 8.2 2 11.6L24 33.6l-10.4 5.5 2-11.6-8.4-8.2 11.6-1.7L24 7Z" strokeWidth={1.4} strokeLinejoin="round"/> <path className="ic-df ic-d" d="m24 15.5 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7" strokeWidth={1} strokeLinejoin="round"/></>);
/** סטורי */
export const Story = duo("Story", <><circle cx="24" cy="24" r="17.5" className="ic-l" strokeWidth={1.6} strokeDasharray="7 3.2" strokeLinecap="round" fill="none"/><circle cx="24" cy="24" r="12" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M21.5 18.5v11l8.5-5.5-8.5-5.5Z" className="ic-df"/></>);
/** תגית (של bloc) */
export const TagIcon = duo("TagIcon", <><path className="ic-f ic-l" d="M24.5 8H13a5 5 0 0 0-5 5v11.5a4 4 0 0 0 1.17 2.83l13.5 13.5a4 4 0 0 0 5.66 0l11.5-11.5a4 4 0 0 0 0-5.66L26.33 9.17A4 4 0 0 0 23.5 8Z" strokeWidth={1.4} strokeLinejoin="round" strokeLinecap="round"/> <circle className="ic-lf" cx="17" cy="17" r="3"/></>);
/** שעון עצר */
export const Timer = duo("Timer", <><circle cx="24" cy="27" r="14.5" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M24 27v-7" className="ic-d" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none"/><path d="M20 6.5h8M24 6.5v6M35 15.5l2.5-2.5" className="ic-l" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none"/></>);
/** חובות: גרף יורד */
export const TrendingDown = duo("TrendingDown", <><rect x="8" y="8" width="32" height="32" rx="5" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M13.5 16.5l8.5 8.5 5-5 8.5 9.5" className="ic-d" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none"/><path d="M35.5 22.5v7h-7" className="ic-d" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none"/></>);
/** גרף עולה */
export const TrendingUp = duo("TrendingUp", <><rect x="8" y="8" width="32" height="32" rx="5" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M13.5 31.5l8.5-8.5 5 5 8.5-9.5" className="ic-d" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none"/><path d="M35.5 25.5v-7h-7" className="ic-d" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none"/></>);
/** המשכיות ועד (של bloc) */
export const UserCheck = duo("UserCheck", <><circle className="ic-f ic-l" cx="14" cy="21" r="5.5" strokeWidth={1.4}/> <path className="ic-f ic-l" d="M5 39a9 9 0 0 1 18 0" strokeWidth={1.4} strokeLinejoin="round"/> <circle className="ic-l" cx="34" cy="21" r="5.5" fill="none" strokeWidth={1.4}/> <path className="ic-l" d="M25 39a9 9 0 0 1 18 0" fill="none" strokeWidth={1.4} strokeLinejoin="round"/> <path className="ic-l" d="M17 9.5c3.5-3 10.5-3 14 0" strokeWidth={1.6} strokeLinecap="round" fill="none"/> <path className="ic-l" d="m28.5 6.5 2.8 3.1-3.3 2.4" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" fill="none"/></>);
/** פרופיל (של bloc) */
export const UserCircle = duo("UserCircle", <><circle className="ic-f ic-l" cx="24" cy="17" r="8" strokeWidth={1.4}/> <path className="ic-f ic-l" d="M9 39a15 15 0 0 1 30 0" strokeWidth={1.4} strokeLinejoin="round"/> <circle className="ic-lf" cx="24" cy="17" r="3"/></>);
/** דיירים (של bloc) */
export const Users = duo("Users", <><circle className="ic-f ic-l" cx="18" cy="17" r="7" strokeWidth={1.4}/> <path className="ic-f ic-l" d="M7 38a11 11 0 0 1 22 0" strokeWidth={1.4} strokeLinejoin="round"/> <circle className="ic-l" cx="33" cy="19" r="5.5" fill="none" strokeWidth={1.4}/> <path className="ic-l" d="M31 33a9 9 0 0 1 10 5" strokeWidth={1.4} fill="none" strokeLinecap="round"/></>);
/** הצבעה (של bloc) */
export const Vote = duo("Vote", <><rect className="ic-f ic-l" x="9" y="12" width="30" height="26" rx="4" strokeWidth={1.4}/> <path className="ic-l" d="M9 19h30" strokeWidth={1.4}/> <path className="ic-d" d="M17 28l4.5 4.5L31 23" strokeWidth={2.8} fill="none" strokeLinecap="round" strokeLinejoin="round"/></>);
/** ארנק: מנויים (של bloc) */
export const Wallet = duo("Wallet", <><rect className="ic-f ic-l" x="8" y="13" width="32" height="24" rx="4" strokeWidth={1.4}/> <path className="ic-l" d="M8 17a4 4 0 0 1 4-4h20l-4 6H8" strokeWidth={1.4} fill="none" strokeLinejoin="round"/> <path className="ic-lf" d="M30 24h10v8H30a4 4 0 0 1 0-8Z"/> <circle className="ic-c" cx="35" cy="28" r="2"/></>);
/** תקלות (של bloc) */
export const Wrench = duo("Wrench", <><path className="ic-f ic-l" d="M32 11a8 8 0 0 0-9.9 10.4L10 33.5 14.5 38l11.1-11.1A8 8 0 0 0 37 16l-4 4-3.2-.8-.8-3.2 4-4a8 8 0 0 0-1-1Z" strokeWidth={1.4} strokeLinejoin="round"/></>);
/** עיגול ואיקס (של bloc) */
export const XCircle = duo("XCircle", <><circle className="ic-f ic-l" cx="24" cy="24" r="16" strokeWidth={1.4}/> <path className="ic-d" d="M18.5 18.5l11 11M29.5 18.5l-11 11" strokeWidth={2.4} strokeLinecap="round"/></>);
/** ברק (של bloc) */
export const Zap = duo("Zap", <><path className="ic-f ic-l" d="M26 6 12 27h9l-3 15 16-22h-9l1-14Z" strokeWidth={1.4} strokeLinejoin="round"/></>);
/** באנר מערכת */
export const Banner = duo("Banner", <><rect x="6" y="10" width="36" height="28" rx="4" className="ic-f ic-l" strokeWidth={1.4} strokeLinejoin="round"/><path d="M6 14a4 4 0 0 1 4-4h28a4 4 0 0 1 4 4v5H6v-5Z" className="ic-lf"/><path d="M12 26h17M12 31h11" className="ic-d" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none"/></>);
/** לחיצת יד (של bloc) */
export const Handshake = duo("Handshake", <><path className="ic-f ic-l" d="M6 20l8-6 8 3 4-1 8 4 6-3v14l-6 2-8-4-4 2-8-3-8 2V20Z" strokeWidth={1.4} strokeLinejoin="round"/> <path className="ic-d" d="M14 24l5 4M20 22l5 4" strokeWidth={1.4} strokeLinecap="round"/></>);
/** חבילה (של bloc) */
export const Package = duo("Package", <><path className="ic-f ic-l" d="M24 8l15 8v16l-15 8-15-8V16l15-8Z" strokeWidth={1.4} strokeLinejoin="round"/> <path className="ic-l" d="M9 16l15 8 15-8M24 24v16" strokeWidth={1.4} strokeLinejoin="round"/> <path className="ic-d" d="M16.5 12l15 8" strokeWidth={1.4}/></>);
/** מצלמה (של bloc) */
export const Camera = duo("Camera", <><path className="ic-f ic-l" d="M9 16a4 4 0 0 1 4-4h4l2.4-3.2A2 2 0 0 1 21 8h6a2 2 0 0 1 1.6.8L31 12h4a4 4 0 0 1 4 4v18a4 4 0 0 1-4 4H13a4 4 0 0 1-4-4V16Z" strokeWidth={1.4} strokeLinejoin="round"/> <circle className="ic-c ic-d" cx="24" cy="25" r="7" strokeWidth={1.4}/> <circle className="ic-lf" cx="33.5" cy="17.5" r="1.6"/></>);
/** מכשיר (של bloc) */
export const Device = duo("Device", <><rect className="ic-f ic-l" x="13" y="6" width="22" height="36" rx="5" strokeWidth={1.4}/> <path className="ic-l" d="M21 10.5h6" strokeWidth={1.4} strokeLinecap="round"/> <g className="ic-df"><rect x="17.5" y="16" width="5" height="5" rx="1.4"/><rect x="25.5" y="16" width="5" height="5" rx="1.4"/><rect x="17.5" y="24" width="5" height="5" rx="1.4"/><rect x="25.5" y="24" width="5" height="5" rx="1.4"/></g> <circle className="ic-lf" cx="24" cy="36.5" r="1.6"/></>);
/** רענון (של bloc) */
export const Refresh = duo("Refresh", <><path className="ic-l" d="M39 24a15 15 0 1 1-4.4-10.6" strokeWidth={1.4} fill="none" strokeLinecap="round" strokeLinejoin="round"/> <path className="ic-l" d="M39 8v8h-8" strokeWidth={1.4} fill="none" strokeLinecap="round" strokeLinejoin="round"/></>);
/** הוראת קבע (של bloc) */
export const Recurring = duo("Recurring", <><circle className="ic-f ic-l" cx="24" cy="24" r="12.3" strokeWidth={1.4}/> <path className="ic-d" d="M17.84 30.16V20.64a2.8 2.8 0 0 1 2.8-2.8h2.58a2.8 2.8 0 0 1 2.8 2.8v5.04M30.16 17.84v9.52a2.8 2.8 0 0 1-2.8 2.8h-2.58a2.8 2.8 0 0 1-2.8-2.8v-5.04" strokeWidth={1.9} fill="none" strokeLinecap="round" strokeLinejoin="round"/> <path className="ic-l" d="M6.37 20.89A17.9 17.9 0 0 1 32.95 8.5M41.63 27.11A17.9 17.9 0 0 1 15.05 39.5" strokeWidth={1.8} fill="none" strokeLinecap="round"/> <path className="ic-lf ic-l" d="M36.1 10.22 33.63 4.96l-3.36 5.82ZM11.9 37.78l2.47 5.26 3.36-5.82Z" strokeWidth={1} strokeLinejoin="round"/></>);
/** חוזר (של bloc) */
export const Repeat = duo("Repeat", <><path className="ic-l" d="M8 20v-2a6 6 0 0 1 6-6h22" strokeWidth={1.4} fill="none" strokeLinecap="round" strokeLinejoin="round"/> <path className="ic-l" d="M30 6l6 6-6 6" strokeWidth={1.4} fill="none" strokeLinecap="round" strokeLinejoin="round"/> <path className="ic-l" d="M40 28v2a6 6 0 0 1-6 6H12" strokeWidth={1.4} fill="none" strokeLinecap="round" strokeLinejoin="round"/> <path className="ic-l" d="M18 42l-6-6 6-6" strokeWidth={1.4} fill="none" strokeLinecap="round" strokeLinejoin="round"/></>);
export const Check = glyph("Check", <><path d="m5 12.5 4.5 4.5L19 7"/></>);
export const CheckCheck = glyph("CheckCheck", <><path d="m3 12.5 4 4L15 8"/><path d="m10 16.5 1 1L21 8"/></>);
export const X = glyph("X", <><path d="M6 6l12 12M18 6 6 18"/></>);
export const ChevronDown = glyph("ChevronDown", <><path d="m6 9 6 6 6-6"/></>);
export const ChevronLeft = glyph("ChevronLeft", <><path d="m15 6-6 6 6 6"/></>);
export const ChevronRight = glyph("ChevronRight", <><path d="M9 6l6 6-6 6"/></>);
export const ChevronUp = glyph("ChevronUp", <><path d="m6 15 6-6 6 6"/></>);
export const Plus = glyph("Plus", <><path d="M12 5v14M5 12h14"/></>);
export const Menu = glyph("Menu", <><path d="M4 7h16M4 12h16M4 17h16"/></>);
export const MoreHorizontal = glyph("MoreHorizontal", <><circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/></>);
export const Search = glyph("Search", <><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></>);
export const Copy = glyph("Copy", <><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></>);
export const Download = glyph("Download", <><path d="M12 4v11"/><path d="m7.5 11 4.5 4.5 4.5-4.5"/><path d="M5 19.5h14"/></>);
export const Upload = glyph("Upload", <><path d="M12 15.5V4.5"/><path d="m7.5 9 4.5-4.5L16.5 9"/><path d="M5 19.5h14"/></>);
export const Pencil = glyph("Pencil", <><path d="M4 20h4L18.5 9.5a2 2 0 0 0-2.8-2.8L5 17v3Z"/><path d="M14.5 8 17 10.5"/></>);
export const Trash2 = glyph("Trash2", <><path d="M5 7h14"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7"/><path d="M6.5 7l1 12a1.5 1.5 0 0 0 1.5 1.4h6a1.5 1.5 0 0 0 1.5-1.4l1-12"/><path d="M10 11v6M14 11v6"/></>);
export const Send = glyph("Send", <><path d="M3.9 11.3 19.7 4.6a.75.75 0 0 1 1 .95L18.1 12l2.6 6.45a.75.75 0 0 1-1 .95L3.9 12.7a.76.76 0 0 1 0-1.4Z"/> <path d="M18.1 12h-8.6"/></>);
export const Filter = glyph("Filter", <><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></>);
export const Eye = glyph("Eye", <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/></>);
export const EyeOff = glyph("EyeOff", <><path d="M9.9 5.8A9.8 9.8 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.6 3.4M6.4 7.6C3.9 9.4 2.5 12 2.5 12S6 18.5 12 18.5c1.6 0 3-.4 4.3-1.1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/><path d="M4 4l16 16"/></>);
export const Pause = glyph("Pause", <><path d="M9 6v12M15 6v12"/></>);
export const Play = glyph("Play", <><path d="M8 5.5v13a.8.8 0 0 0 1.2.7l10.3-6.5a.8.8 0 0 0 0-1.4L9.2 4.8A.8.8 0 0 0 8 5.5Z"/></>);
export const Square = glyph("Square", <><rect x="5" y="5" width="14" height="14" rx="3"/></>);
export const Power = glyph("Power", <><path d="M12 3.5v8"/><path d="M7.4 6.6a7.5 7.5 0 1 0 9.2 0"/></>);
export const RefreshCw = glyph("RefreshCw", <><path d="M19.5 10.5A7.7 7.7 0 0 0 6.2 7.3L4.5 9"/><path d="M4.5 4.5V9H9"/><path d="M4.5 13.5a7.7 7.7 0 0 0 13.3 3.2l1.7-1.7"/><path d="M19.5 19.5V15H15"/></>);
export const ExternalLink = glyph("ExternalLink", <><path d="M14 4.5h5.5V10"/><path d="M19.5 4.5 11 13"/><path d="M17.5 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8.5a2 2 0 0 1 2-2h4"/></>);
export const ArrowRight = glyph("ArrowRight", <><path d="M4 12h16"/><path d="m14 6 6 6-6 6"/></>);
export const ArrowDown = glyph("ArrowDown", <><path d="M12 4v16"/><path d="m6 14 6 6 6-6"/></>);
export const ArrowUp = glyph("ArrowUp", <><path d="M12 20V4"/><path d="m6 10 6-6 6 6"/></>);
export const ArrowLeftRight = glyph("ArrowLeftRight", <><path d="M5 8.5h13.5M15 5l3.5 3.5L15 12"/><path d="M19 15.5H5.5M9 12l-3.5 3.5L9 19"/></>);
export const ArrowUpDown = glyph("ArrowUpDown", <><path d="M8 20V4M4.5 7.5 8 4l3.5 3.5"/><path d="M16 4v16M12.5 16.5 16 20l3.5-3.5"/></>);
export const Save = glyph("Save", <><path d="M5 4.5h11l3.5 3.5v10a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 18V6A1.5 1.5 0 0 1 6 4.5Z"/><path d="M8 4.5V9h7V4.5"/><rect x="8" y="13" width="8" height="6.5" rx="1"/></>);
export const UserPlus = glyph("UserPlus", <><circle cx="9.5" cy="8" r="3.5"/><path d="M3.5 19.5a6 6 0 0 1 12 0"/><path d="M18.5 8v6M15.5 11h6"/></>);
export const UserMinus = glyph("UserMinus", <><circle cx="9.5" cy="8" r="3.5"/><path d="M3.5 19.5a6 6 0 0 1 12 0"/><path d="M15.5 11h6"/></>);
export const Wifi = glyph("Wifi", <><path d="M4 9.5a11.5 11.5 0 0 1 16 0"/><path d="M7 12.8a7 7 0 0 1 10 0"/><path d="M10 16a2.8 2.8 0 0 1 4 0"/><circle cx="12" cy="19" r=".8"/></>);
export const WifiOff = glyph("WifiOff", <><path d="M4 4l16 16"/><path d="M9.5 6.2A11.6 11.6 0 0 1 20 9.5"/><path d="M4 9.5c.9-.9 2-1.6 3.1-2.2"/><path d="M7 12.8a7 7 0 0 1 3.3-1.8"/><path d="M10 16a2.8 2.8 0 0 1 4 0"/></>);
