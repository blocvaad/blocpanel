import { Resend } from "resend";
import { emailLayout, codeBox, esc, panel, para, rows, textVersion } from "@/lib/emailLayout";
import { codeCopyLink, codeCopyOrigin } from "@/lib/codeCopy";

const resend = new Resend(process.env.RESEND_API_KEY);

// שולח מהדומיין המאומת ב-Resend (blocvaad.co.il) — בדיוק כמו ב-bloc.
// משתמש באותו משתנה סביבה RESEND_FROM ששל bloc, כדי ששני הפרויקטים
// יישארו מיושרים. ה-fallback הוא כתובת @blocvaad.co.il מאומתת, ולכן
// שליחה עובדת מיד לכל נמען (לא רק לבעל חשבון Resend כמו בדומיין הבדיקה).
// אפשר לדרוס ל-blocpanel בלבד עם PANEL_RESEND_FROM אם רוצים כתובת נפרדת
// (למשל panel@blocvaad.co.il) בלי לגעת ב-RESEND_FROM של bloc.
const FROM =
  process.env.PANEL_RESEND_FROM ||
  process.env.RESEND_FROM ||
  "blocpanel <alerts@blocvaad.co.il>";

export interface SendResult { ok: boolean; error?: string }

/**
 * תוכן מייל קוד הכניסה לפאנל — טהור, נבדק ביחידה. אותה מעטפת של כל מיילי bloc
 * (לוגו, פס כחול, RTL), עם קופסת קוד גדולה. תוקף: 10 דקות (api/auth/2fa).
 * panel 67 (bloc UI-R9h; הבעלים 13/12 16:01, עם תמונה של המייל הזה): הקופסה בכחול של הלוגו והקוד בלבן, ומתחתיו "העתקת הקוד"
 * לדף /code של הפאנל (origin: הכתובת של הפאנל; בלי כתובת, בלי הכפתור). פסיק במקום נקודה באמצע.
 */
export function twoFactorEmail(otp: string, at: Date = new Date(), origin: string | null = codeCopyOrigin()): { subject: string; html: string; text: string } {
  const when = at.toLocaleString("he-IL", { timeZone: "Asia/Jerusalem" });
  return {
    // הקוד בנושא — כמו קודם: אדמין מעתיק אותו ישר מההתראה.
    subject: `קוד אימות blocpanel: ${otp}`,
    html: emailLayout({
      preheader: "קוד חד-פעמי לכניסה ל-blocpanel, תקף 10 דקות",
      kicker: "blocpanel, ניהול מרכזי",
      title: "קוד הכניסה לפאנל",
      body: para("הזינו את הקוד במסך האימות של blocpanel כדי להשלים את הכניסה.", { muted: true })
        + codeBox(otp, "קוד כניסה חד-פעמי, תקף 10 דקות", { copyHref: codeCopyLink(otp, origin) })
        + rows(null, [["נשלח", esc(when)]])
        + panel("<strong>לא ניסיתם להיכנס?</strong> מישהו יודע את הסיסמה שלכם לפאנל. החליפו אותה מיד ועדכנו סופר-אדמין. אל תשתפו את הקוד עם אף אחד.", "warn"),
      note: "נשלח אוטומטית מ-blocpanel לאדמין רשום.",
    }),
    text: textVersion([`קוד הכניסה ל-blocpanel: ${otp}`, "תקף 10 דקות.", `נשלח: ${when}`, "לא ניסיתם להיכנס? החליפו סיסמה ועדכנו סופר-אדמין."]),
  };
}

/** Send the 2FA one-time code to a panel admin. Returns a normalized result. */
export async function send2FACode(to: string, otp: string): Promise<SendResult> {
  const m = twoFactorEmail(otp);
  const { error } = await resend.emails.send({
    from: FROM,
    to: [to],
    subject: m.subject,
    html: m.html,
    text: m.text,
  });

  if (error) {
    const message = (error as { message?: string })?.message || JSON.stringify(error);
    return { ok: false, error: message };
  }
  return { ok: true };
}

/**
 * קוד אישור לפעולה רגישה בפאנל (PANEL-PAY א1, החלטה 364; א2, החלטה 369 — גם ארכוב / השעיה / הפעלה של בניין ואימות ספק)
 * — טהור, נבדק ביחידה. אותה מעטפת כמו קוד הכניסה; הקוד בנושא (מעתיקים מההתראה). תוקף: 10 דקות, רק לחיבור שביקש אותו
 * (api/auth/stepup).
 */
export function stepUpEmail(otp: string, at: Date = new Date(), origin: string | null = codeCopyOrigin()): { subject: string; html: string; text: string } {
  const when = at.toLocaleString("he-IL", { timeZone: "Asia/Jerusalem" });
  return {
    subject: `קוד אישור לפעולה רגישה ב-blocpanel: ${otp}`,
    html: emailLayout({
      preheader: "קוד חד-פעמי לאישור פעולה רגישה ב-blocpanel, תקף 10 דקות",
      kicker: "blocpanel, אישור פעולה רגישה",
      title: "קוד לאישור פעולה רגישה",
      body: para("ביקשתם לבצע בפאנל פעולה שמשנה כסף, זכאות או גישה (מסלול, קרדיטים, ספקי סליקה, ראשות ועד, השעיה או ארכוב של בניין, אימות ספק). הזינו את הקוד בחלון האישור.", { muted: true })
        + codeBox(otp, "קוד אישור חד-פעמי, תקף 10 דקות", { copyHref: codeCopyLink(otp, origin) })
        + rows(null, [["נשלח", esc(when)]])
        + panel("<strong>לא ביקשתם?</strong> מישהו מחובר לפאנל בחשבון שלכם. התנתקו מכל המכשירים, החליפו סיסמה ועדכנו סופר-אדמין. אל תשתפו את הקוד עם אף אחד.", "warn"),
      note: "נשלח אוטומטית מ-blocpanel לאדמין רשום.",
    }),
    text: textVersion([`קוד לאישור פעולה רגישה ב-blocpanel: ${otp}`, "תקף 10 דקות.", `נשלח: ${when}`, "לא ביקשתם? התנתקו, החליפו סיסמה ועדכנו סופר-אדמין."]),
  };
}

/**
 * bloc ENTRY-2 (הבעלים 10/12 21:03): קוד לאישור חריג של חברת ניהול בלי כל המסמכים שחובה — לסופר-אדמין שביקש. טהור, נבדק ביחידה.
 * מה חסר ושם החברה — כדי שמי שמקבל יודע בדיוק מה הוא מאשר.
 */
export function exceptionEmail(p: { otp: string; company: string; missing: string[] }, at: Date = new Date(), origin: string | null = codeCopyOrigin()): { subject: string; html: string; text: string } {
  const when = at.toLocaleString("he-IL", { timeZone: "Asia/Jerusalem" });
  const missing = p.missing.length ? p.missing.join(", ") : "לא ידוע";
  return {
    subject: `קוד לאישור חריג של ${p.company} ב-blocpanel: ${p.otp}`,
    html: emailLayout({
      preheader: `אישור חברה בלי כל המסמכים. קוד חד-פעמי, תקף 10 דקות`,
      kicker: "blocpanel, אישור חריג",
      title: "קוד לאישור חריג של חברת ניהול",
      body: para(`ביקשתם לאשר את <strong>${esc(p.company)}</strong> בלי כל המסמכים שחובה. הקוד מאשר רק את החברה הזו, פעם אחת.`, { html: true })
        + codeBox(p.otp, "קוד חד-פעמי, תקף 10 דקות", { copyHref: codeCopyLink(p.otp, origin) })
        + rows(null, [["מה חסר", esc(missing)], ["נשלח", esc(when)]])
        + panel("<strong>לא ביקשתם?</strong> מישהו מחובר לפאנל בחשבון שלכם. אל תמסרו את הקוד, התנתקו מכל המכשירים והחליפו סיסמה.", "warn"),
      note: "נשלח אוטומטית מ-blocpanel לסופר-אדמין רשום.",
    }),
    text: textVersion([`קוד לאישור חריג של ${p.company} ב-blocpanel: ${p.otp}`, `מה חסר: ${missing}`, "תקף 10 דקות, לחברה הזו בלבד.", `נשלח: ${when}`,
      "לא ביקשתם? אל תמסרו את הקוד, התנתקו והחליפו סיסמה."]),
  };
}

export async function sendExceptionCode(to: string, p: { otp: string; company: string; missing: string[] }): Promise<SendResult> {
  const m = exceptionEmail(p);
  const { error } = await resend.emails.send({ from: FROM, to: [to], subject: m.subject, html: m.html, text: m.text });
  if (error) {
    const message = (error as { message?: string })?.message || JSON.stringify(error);
    return { ok: false, error: message };
  }
  return { ok: true };
}

/** שליחת קוד האישור לפעולה רגישה. */
export async function sendStepUpCode(to: string, otp: string): Promise<SendResult> {
  const m = stepUpEmail(otp);
  const { error } = await resend.emails.send({ from: FROM, to: [to], subject: m.subject, html: m.html, text: m.text });
  if (error) {
    const message = (error as { message?: string })?.message || JSON.stringify(error);
    return { ok: false, error: message };
  }
  return { ok: true };
}

/**
 * bloc PANEL-OPS-1 (החלטה 918): הזמנה לפאנל בקישור חד-פעמי — טהור, נבדק ביחידה. הקישור תקף 72 שעות ומשמש פעם אחת; מי
 * שמקבל בוחר סיסמה בעצמו (אף אחד אחר לא יודע אותה) ונכנס עם קוד במייל.
 */
export function inviteEmail(p: { name: string; roleLabel: string; link: string; by: string; expiresAt: string }): { subject: string; html: string; text: string } {
  const until = new Date(p.expiresAt).toLocaleString("he-IL", { timeZone: "Asia/Jerusalem" });
  return {
    subject: "הוזמנת לפאנל הצוות של bloc",
    html: emailLayout({
      preheader: `הזמנה לפאנל הצוות של bloc, תקפה עד ${until}`,
      kicker: "blocpanel, הזמנה לצוות",
      title: `שלום ${p.name}, הוזמנת לפאנל הצוות`,
      body: para(`${p.by} הזמין אותך לפאנל הצוות של bloc בתפקיד ${p.roleLabel}. בקישור בוחרים סיסמה, ואחר כך נכנסים עם המייל, הסיסמה וקוד שנשלח למייל.`, { muted: true })
        + rows(null, [["תפקיד", esc(p.roleLabel)], ["הקישור תקף עד", esc(until)]])
        + panel("<strong>לא ציפית להזמנה?</strong> אל תפתח/י את הקישור ועדכן/י את מי ששלח. הקישור משמש פעם אחת בלבד.", "warn"),
      cta: { label: "בחירת סיסמה וכניסה", href: p.link },
      note: "נשלח אוטומטית מ-blocpanel.",
    }),
    text: textVersion([`הוזמנת לפאנל הצוות של bloc בתפקיד ${p.roleLabel}.`, `לבחירת סיסמה: ${p.link}`, `הקישור תקף עד ${until} ומשמש פעם אחת.`, "לא ציפית להזמנה? אל תפתח/י את הקישור."]),
  };
}

export async function sendInviteEmail(to: string, p: Parameters<typeof inviteEmail>[0]): Promise<SendResult> {
  const m = inviteEmail(p);
  try {
    const { error } = await resend.emails.send({ from: FROM, to: [to], subject: m.subject, html: m.html, text: m.text });
    if (error) return { ok: false, error: (error as { message?: string })?.message || "send failed" };
    return { ok: true };
  } catch (e: unknown) {
    return { ok: false, error: String((e as Error)?.message ?? e).slice(0, 200) };
  }
}
