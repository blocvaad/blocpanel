// src/lib/codeCopy.ts (blocpanel)
//
// panel 67 (bloc UI-R9h; הבעלים 13/12 16:01, עם תמונה של מייל הקוד לפאנל: "ותוסיף כפתור העתקה תעשה ככה בכלל המיילים"): במייל אין
// JavaScript, ולכן "העתקת הקוד" במייל הוא קישור לדף קטן של הפאנל (/code) שמעתיק בנגיעה. הקוד עובר אחרי ה-# בכתובת: החלק הזה לא
// נשלח לשרת בכלל (לא ב-log, לא ב-CDN), והדף מוחק אותו מהכתובת ומההיסטוריה מיד כשהוא נטען. אותו קוד כמו ב-bloc (src/lib/codeCopy.ts),
// עם הכתובת של הפאנל: קוד של הפאנל לא עובר דרך הדף של bloc. pure.
// panel 69 (bloc MAIL-1, החלטה 1495; הבעלים 14/12 07:36: "שיהיה לי רק העתקת קוד במייל עצמו שלא יעביר אותי החוצה"): המיילים כבר לא
// מקשרים לכאן. הדף נשאר רק למיילים שנשלחו לפני כן (קוד של 10 דקות), ויוצא בחבילת הניקוי (MG-S1628).

/** הדף שמעתיק. */
export const CODE_PAGE_PATH = "/code";

/** קוד חד-פעמי: 4 עד 12 ספרות או אותיות לטיניות (הקודים של הפאנל הם 6 ספרות). */
const CODE_RE = /^[0-9A-Za-z]{4,12}$/;

/** הקוד מתוך ה-# של הכתובת ("#466505", גם עם רווחים או מקפים שהעתיקו), או null כשאין קוד תקין. */
export function codeFromHash(hash: string | null | undefined): string | null {
  let raw = String(hash ?? "");
  if (raw.startsWith("#")) raw = raw.slice(1);
  try { raw = decodeURIComponent(raw); } catch { return null; }
  const code = raw.replace(/[\s-]/g, "");
  return CODE_RE.test(code) ? code : null;
}

/** הקישור שהיה בכפתור ההעתקה במיילים שלפני panel 69: הדף, והקוד אחרי ה-#. */
export function codeCopyHref(origin: string, code: string): string {
  return `${origin.replace(/\/+$/, "")}${CODE_PAGE_PATH}#${code}`;
}

/** הקוד מוצג בקבוצות של שלוש ("466 505"): קל לקרוא ולהקליד; ההעתקה היא של הקוד עצמו, בלי רווחים. */
export function codeGroups(code: string): string {
  return code.length > 4 ? code.replace(/(.{3})(?=.)/g, "$1 ") : code;
}
