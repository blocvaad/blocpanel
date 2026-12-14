// src/lib/emailLayout.ts (blocpanel)
//
// אותה מעטפת של המיילים של bloc (bloc: src/lib/emails/layout.ts), בצבעים של הפאנל. טהור, נבדק ביחידה.
// שינוי במבנה? לשנות בשני הריפואים יחד.
//
// למה טבלאות ו-inline styles: Gmail / Outlook לא טוענים CSS חיצוני ומתעלמים
// מ-<style> במקרים רבים. כפתור = תא טבלה עם צבע (לא רק <a>), כדי שיופיע גם
// ב-Outlook. RTL מוגדר בכל תא — חלק מהלקוחות מאבדים את dir של ה-<html>.
//
// כל ערך שמגיע ממשתמש עובר esc(). התמונה היחידה היא הלוגו (מהדומיין שלנו,
// עם alt), כך שמייל עם תמונות חסומות עדיין קריא לגמרי.

const ORIGIN = 'https://www.blocvaad.co.il'

// panel 69 (bloc MAIL-1, החלטות 1495 ו-1497; הבעלים 14/12 07:36: "עם זה קוד מהפנאל אז שיהיה בצבע סגול לבן אפור... תעשה לי עיצוב
// חדש ויפה לכל המיילים שנשלחים מכל הפלטפורמות כולל הפנאל"): אותו מבנה כמו המיילים של bloc, בסגול של הפאנל (globals.css: ‎--brand,
// ‎--brand-grad, ‎--brand-soft), על רקע אפור בהיר ובכרטיס לבן. מתחת לכל מעבר יש צבע מלא (תוכנות דואר שמתעלמות ממעבר מציגות
// אותו). אין כפתור "העתקת הקוד": הקישור לדף /code הוציא את המשתמש מהמסך שבו מקלידים את הקוד. במקומו: הקוד במחרוזת אחת שלחיצה
// ארוכה מסמנת, ובראש הנושא ובשורת התצוגה של התיבה.
/** הצבע המלא מתחת למעבר: הסגול של הפאנל. גם הקישורים והמספרים. */
export const BRAND = '#7605E9'
export const BRAND_GRAD = 'linear-gradient(135deg,#B105FB 0%,#9205F1 30%,#7605E9 60%,#5C04CD 100%)'
/**
 * הלוגו של bloc כ-PNG לבן שקוף, 3x, מהאתר של bloc. panel 68 (bloc BRAND-4, הבעלים 13/12 20:02): המילה החדשה, הלבנה עם ההצללה הרכה;
 * אותה כתובת, ולכן גם המיילים של הפאנל מקבלים אותה בלי שינוי כאן. נוצר ב-bloc מ-lib/brand/wordmark, לא שרטוט חדש. PNG ולא SVG —
 * Gmail/Outlook לא מציגים SVG במייל. כתובת קנונית: Gmail מושך את התמונה
 * דרך ה-proxy שלו מהדומיין הציבורי. אם התמונות חסומות — alt "bloc" בלבן.
 */
export const LOGO_URL = `${ORIGIN}/brand/bloc-logo-white.png`
const INK = '#0F172A', SOFT = '#475569', FAINT = '#64748B', LINE = '#E7E4EF', BG = '#F3F3F7', PANEL = '#F8F8FB'
/** הגוון הרך של הסגול (פאנל "brand", העיגולים של הצעדים) והטקסט הבהיר על הסגול. */
const TINT = '#F3EAFE', TINT_LINE = '#E2CFFD', ON_BRAND = '#EEDCFF'
const FONT = "Arial,'Helvetica Neue',Helvetica,sans-serif"
const MONO = "'SFMono-Regular',Menlo,Consolas,'Courier New',monospace"
/** אחרי שורת התצוגה: תווים ריקים, כדי ש-Gmail לא ימשוך לתצוגה בתיבה את תחילת הגוף. */
const PREHEADER_PAD = '&#847;&zwnj;&nbsp;'.repeat(40)

export function esc(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

/** טקסט חופשי של משתמש — escaped, ושבירות שורה נשמרות. */
export function multiline(v: unknown): string {
  return esc(v).replace(/\r?\n/g, '<br>')
}

/** הכפתור הראשי: גלולה במעבר הסגול, והצבע המלא מתחתיו. */
export function button(label: string, href: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:26px 0 4px;">
<tr><td align="center" bgcolor="${BRAND}" style="border-radius:999px;background:${BRAND};background-image:${BRAND_GRAD};">
<a href="${esc(href)}" target="_blank" style="display:block;padding:16px 22px;font:700 16px/1.2 ${FONT};color:#ffffff;text-decoration:none;border-radius:999px;">${esc(label)}</a>
</td></tr></table>`
}

/** קופסה מודגשת (הודעה, סכום). tone=brand — הסגול הרך של הפאנל. */
export function panel(innerHtml: string, tone: 'plain' | 'brand' | 'warn' | 'danger' = 'plain'): string {
  const bg = tone === 'brand' ? TINT : tone === 'warn' ? '#FFFBEB' : tone === 'danger' ? '#FEF2F2' : PANEL
  const border = tone === 'brand' ? TINT_LINE : tone === 'warn' ? '#FDE68A' : tone === 'danger' ? '#FECACA' : LINE
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:18px 0;">
<tr><td dir="rtl" align="right" style="background:${bg};border:1px solid ${border};border-radius:18px;padding:16px 18px;font:400 15px/1.7 ${FONT};color:${INK};">${innerHtml}</td></tr></table>`
}

/**
 * קוד חד-פעמי (כניסה / אישור): הכותרת, הקוד, ואיך מעתיקים. panel 69 (1495): הקוד מחרוזת אחת, כך שלחיצה ארוכה מסמנת את כולו
 * ו"העתקה" מעתיקה רק אותו (user-select: all מסמן הכל בנגיעה, איפה שתוכנת הדואר מכבדת את זה). text-indent מאזן את הריווח שאחרי
 * הספרה האחרונה. בלי כפתור ובלי קישור.
 */
export function codeBox(code: string, caption: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:22px 0 10px;">
<tr><td align="center" bgcolor="${BRAND}" style="background:${BRAND};background-image:${BRAND_GRAD};border-radius:24px;padding:20px 14px 18px;">
<div dir="rtl" style="font:700 13px/1.4 ${FONT};color:${ON_BRAND};">${esc(caption)}</div>
<div dir="ltr" data-code="" style="margin:12px 0 10px;font:700 38px/1.1 ${MONO};letter-spacing:9px;text-indent:9px;color:#ffffff;-webkit-user-select:all;user-select:all;">${esc(code)}</div>
<div dir="rtl" style="font:400 12.5px/1.5 ${FONT};color:${ON_BRAND};">להעתקה: לחיצה ארוכה על הקוד</div>
</td></tr></table>`
}

/** תווית מצב קטנה ("טופל", "נכשל", "ממתין"). */
export function pill(text: string, tone: 'brand' | 'warn' | 'danger' = 'brand'): string {
  const [bg, fg] = tone === 'danger' ? ['#FEE2E2', '#B91C1C'] : tone === 'warn' ? ['#FEF3C7', '#92400E'] : [TINT, BRAND]
  return `<span style="display:inline-block;background:${bg};color:${fg};font:700 12px/1 ${FONT};padding:6px 11px;border-radius:999px;">${esc(text)}</span>`
}

/** כותרת קטנה של חלק במייל ("פרטים", "מה עכשיו?"). */
export function subhead(text: string): string {
  return `<p dir="rtl" style="margin:24px 0 6px;font:700 13px/1.4 ${FONT};color:${SOFT};">${esc(text)}</p>`
}

/** טבלת "תווית, ערך". ערכים כבר escaped/HTML (כדי לאפשר קישורי mailto/tel). */
export function rows(title: string | null, items: [string, string][]): string {
  if (!items.length) return ''
  const trs = items.map(([k, v]) => `<tr>
<td dir="rtl" align="right" style="padding:9px 0;border-bottom:1px solid ${LINE};font:400 13px/1.5 ${FONT};color:${FAINT};width:38%;vertical-align:top;">${esc(k)}</td>
<td dir="rtl" align="right" style="padding:9px 0;border-bottom:1px solid ${LINE};font:700 14px/1.5 ${FONT};color:${INK};vertical-align:top;">${v}</td>
</tr>`).join('')
  return `${title ? subhead(title) : ''}
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">${trs}</table>`
}

export function para(text: string, opts: { muted?: boolean; html?: boolean } = {}): string {
  return `<p dir="rtl" style="margin:0 0 12px;font:400 15px/1.7 ${FONT};color:${opts.muted ? SOFT : INK};">${opts.html ? text : esc(text)}</p>`
}

/** רשימת צעדים ממוספרת ("מה עכשיו?"): המספר בעיגול בסגול הרך. */
export function steps(title: string, items: string[]): string {
  const trs = items.map((t, i) => `<tr>
<td width="34" valign="top" style="padding:6px 0;"><div style="width:26px;height:26px;border-radius:13px;background:${TINT};color:${BRAND};font:700 13px/26px ${FONT};text-align:center;">${i + 1}</div></td>
<td dir="rtl" align="right" style="padding:9px 8px 6px 0;font:400 14px/1.6 ${FONT};color:${SOFT};">${esc(t)}</td>
</tr>`).join('')
  return `${subhead(title)}
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" dir="rtl">${trs}</table>`
}

export function emailLayout(o: {
  /** הטקסט שמופיע בתיבת הדואר ליד הנושא. */
  preheader: string
  /** השורה בפס הסגול, מתחת ללוגו (בגלולה רכה). */
  kicker: string
  title: string
  body: string
  cta?: { label: string; href: string }
  /** שורת סיום אפורה, מעל קו דק (מעל הפוטר). */
  note?: string
}): string {
  return `<!doctype html>
<html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(o.title)}</title></head>
<body style="margin:0;padding:0;background:${BG};-webkit-text-size-adjust:100%;" dir="rtl">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;mso-hide:all;">${esc(o.preheader)}${PREHEADER_PAD}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${BG}" style="background:${BG};">
<tr><td align="center" style="padding:28px 12px 20px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
<tr><td dir="rtl" align="right" bgcolor="${BRAND}" style="background:${BRAND};background-image:${BRAND_GRAD};border-radius:28px 28px 0 0;padding:26px 28px 24px;">
<img src="${LOGO_URL}" width="85" height="40" alt="bloc" style="display:block;border:0;outline:none;height:40px;width:85px;font:700 26px/40px ${FONT};color:#ffffff;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:14px;"><tr>
<td dir="rtl" style="background:rgba(255,255,255,0.18);border-radius:999px;padding:6px 12px;font:700 12px/1.3 ${FONT};color:#ffffff;">${esc(o.kicker)}</td>
</tr></table>
</td></tr>
<tr><td dir="rtl" align="right" bgcolor="#ffffff" style="background:#ffffff;border:1px solid ${LINE};border-top:0;border-radius:0 0 28px 28px;padding:30px 28px 28px;">
<h1 dir="rtl" style="margin:0 0 12px;font:700 24px/1.3 ${FONT};color:${INK};">${esc(o.title)}</h1>
${o.body}
${o.cta ? button(o.cta.label, o.cta.href) : ''}
${o.note ? `<p dir="rtl" style="margin:24px 0 0;padding-top:16px;border-top:1px solid ${LINE};font:400 12.5px/1.6 ${FONT};color:${FAINT};">${esc(o.note)}</p>` : ''}
</td></tr>
<tr><td dir="rtl" align="center" style="padding:20px 8px 4px;font:400 12px/1.7 ${FONT};color:${FAINT};">
blocpanel, ניהול מרכזי של bloc
</td></tr>
</table>
</td></tr></table>
</body></html>`
}

/** גרסת טקסט (חלק מהלקוחות / סינון ספאם): שורות, בלי HTML, והחתימה בלי קו (panel 67). */
export function textVersion(lines: (string | null | undefined | false)[]): string {
  return lines.filter((l): l is string => typeof l === 'string').join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n\nblocpanel'
}
