// panel 67 (bloc UI-R9h; הבעלים 13/12 16:01): הדף /code של הפאנל שמעתיק. הקוד אחרי ה-# בלבד (לא מגיע לשרת), והדף לא שואל את השרת
// כלום. panel 69 (bloc MAIL-1, 1495; הבעלים 14/12 07:36: "שיהיה לי רק העתקת קוד במייל עצמו שלא יעביר אותי החוצה... עם זה קוד מהפנאל
// אז שיהיה בצבע סגול לבן אפור"): המיילים בסגול של הפאנל, הקוד במחרוזת אחת בלי כפתור; הדף נשאר רק למיילים שנשלחו לפני כן.
import { describe, it, expect, vi } from "vitest";

vi.mock("resend", () => ({ Resend: class { emails = { send: async () => ({ error: null }) }; } }));
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import * as CodeCopyLib from "@/lib/codeCopy";
import { CODE_PAGE_PATH, codeCopyHref, codeFromHash, codeGroups } from "@/lib/codeCopy";
import * as Layout from "@/lib/emailLayout";
import { codeBox, button, emailLayout, panel, steps, textVersion, BRAND, BRAND_GRAD } from "@/lib/emailLayout";
import { twoFactorEmail, stepUpEmail, exceptionEmail, inviteEmail } from "@/lib/email";
import CodeCopy from "@/components/ui/CodeCopy";

describe("the code in the address", () => {
  it("reads the code after the #: digits or Latin letters, 4 to 12, spaces and dashes the person copied are dropped", () => {
    expect(codeFromHash("#466505")).toBe("466505");
    expect(codeFromHash("466505")).toBe("466505");
    expect(codeFromHash("#466 505")).toBe("466505");
    expect(codeFromHash("#466-505")).toBe("466505");
    expect(codeFromHash("#466%20505")).toBe("466505");
    expect(codeFromHash("#Ab12")).toBe("Ab12");
    expect(codeFromHash("#123456789012")).toBe("123456789012");
  });
  it("nothing that is not a code: too short or too long, other characters, a broken escape, empty", () => {
    for (const h of ["", "#", "#123", "#1234567890123", "#12<34", "#12345'6", "#%E0%A4%A", "#%", null, undefined]) expect([h, codeFromHash(h)]).toEqual([h, null]);
  });
  it("the link that was in the button (emails sent before panel 69): the page of the panel and the code after the #", () => {
    expect(CODE_PAGE_PATH).toBe("/code");
    expect(codeCopyHref("https://panel.example.test", "466505")).toBe("https://panel.example.test/code#466505");
    expect(codeCopyHref("https://panel.example.test///", "466505")).toBe("https://panel.example.test/code#466505");
  });
  it("the groups of three on the screen; a short code as it is", () => {
    expect(codeGroups("466505")).toBe("466 505");
    expect(codeGroups("12345678")).toBe("123 456 78");
    expect(codeGroups("1234")).toBe("1234");
  });
});

describe("the emails in the purple of the panel (bloc MAIL-1, panel 69; the owner 14/12 07:36)", () => {
  it("the purple of the panel and its gradient, the full purple under it (clients without gradients show it)", () => {
    expect(BRAND).toBe("#7605E9");
    expect(BRAND_GRAD).toBe("linear-gradient(135deg,#B105FB 0%,#9205F1 30%,#7605E9 60%,#5C04CD 100%)");
    const css = readFileSync("src/app/globals.css", "utf8");
    for (const c of ["#B105FB", "#7605E9", "#5C04CD"]) expect(css).toContain(c);
  });
  it("the code box: the gradient over the full purple, the caption light, the code white in one string, how to copy, no button and no link", () => {
    const box = codeBox("466505", "קוד כניסה חד-פעמי, תקף 10 דקות");
    expect(box).toContain(`bgcolor="${BRAND}" style="background:${BRAND};background-image:${BRAND_GRAD};border-radius:24px;`);
    expect(box).toContain("color:#EEDCFF;");
    expect(box).toContain('letter-spacing:9px;text-indent:9px;color:#ffffff;-webkit-user-select:all;user-select:all;">466505</div>');
    expect(box).toContain(">להעתקה: לחיצה ארוכה על הקוד</div>");
    expect(box).not.toContain("href=");
    expect("copyButton" in Layout).toBe(false);
    expect("codeCopyLink" in CodeCopyLib || "codeCopyOrigin" in CodeCopyLib).toBe(false);
  });
  it("gray and white around it: the gray background, the white card, the line under the logo in a soft pill, the closing line over a thin line", () => {
    const page = emailLayout({ preheader: "p", kicker: "blocpanel, ניהול מרכזי", title: "t", body: "", note: "n" });
    expect(page).toContain('<body style="margin:0;padding:0;background:#F3F3F7;');
    expect(page).toContain(`style="background:${BRAND};background-image:${BRAND_GRAD};border-radius:28px 28px 0 0;`);
    expect(page).toContain("background:#ffffff;border:1px solid #E7E4EF;border-top:0;border-radius:0 0 28px 28px;");
    expect(page).toContain('background:rgba(255,255,255,0.18);border-radius:999px;padding:6px 12px;');
    expect(page).toContain("padding-top:16px;border-top:1px solid #E7E4EF;");
    expect(page).toContain("blocpanel, ניהול מרכזי של bloc");
    expect(page).not.toMatch(/#0050E0|#1D4ED8|#2563EB|#3B82F6/);
    expect(page.split("&#847;&zwnj;&nbsp;").length - 1).toBe(40);          // the inbox shows only the preview line
  });
  it("the button a pill in the gradient; the panels and the step numbers in the soft purple; the text part signs without a long dash", () => {
    expect(button("כניסה", "https://x.test")).toContain(`border-radius:999px;background:${BRAND};background-image:${BRAND_GRAD};`);
    expect(panel("x", "brand")).toContain("background:#F3EAFE;border:1px solid #E2CFFD;border-radius:18px;");
    expect(steps("מה עכשיו?", ["א"])).toContain(`background:#F3EAFE;color:${BRAND};`);
    expect(textVersion(["שורה"])).toBe("שורה\n\nblocpanel");
  });
  it("the three code emails: the code first in the subject and in the preview line, no link to any copy page; the invite has no code", () => {
    const at = new Date("2026-12-13T14:00:00Z");
    for (const [m, otp] of [[twoFactorEmail("466505", at), "466505"], [stepUpEmail("720318", at), "720318"],
      [exceptionEmail({ otp: "904415", company: "אלון ניהול", missing: [] }, at), "904415"]] as const) {
      expect(m.subject.startsWith(`${otp} הוא `), m.subject).toBe(true);
      expect(m.html).toMatch(new RegExp(`mso-hide:all;">[^<]*${otp}, `));
      expect(m.html).toContain(`user-select:all;">${otp}</div>`);
      expect(m.html).not.toContain("/code#");
      expect(m.html).not.toContain("העתקת הקוד");
      expect(m.html).not.toMatch(/ · |—/);
      expect(m.html).toContain(", תקף 10 דקות");
    }
    expect(twoFactorEmail("466505", at).subject).toBe("466505 הוא קוד הכניסה שלך ל-blocpanel");
    expect(stepUpEmail("720318", at).subject).toBe("720318 הוא הקוד לאישור פעולה רגישה ב-blocpanel");
    expect(exceptionEmail({ otp: "904415", company: "אלון ניהול", missing: [] }, at).subject).toBe("904415 הוא הקוד לאישור חריג של אלון ניהול ב-blocpanel");
    expect(inviteEmail({ name: "דנה לוי", roleLabel: "תמיכה", link: "https://panel.example.test/invite/x", by: "רות כהן", expiresAt: "2026-12-16T14:00:00Z" }).html).not.toContain("/code#");
  });
});

describe("the page /code", () => {
  it("before the code is read: a heading, no code and no button yet, the safety line, the way to the sign-in", () => {
    const h = renderToStaticMarkup(createElement(CodeCopy));
    expect(h).toContain('dir="rtl"');
    expect(h).toContain('data-code-page="reading"');
    expect(h).toContain("הקוד החד-פעמי שלך");
    expect(h).not.toContain("data-code-value");
    expect(h).not.toContain("data-code-copy");
    expect(h).toContain("אל תמסרו אותו לאף אחד");
    expect(h).toContain('href="/login"');
  });
  it("reads the # only, takes the code out of the address at once, and never asks the server", () => {
    const s = readFileSync("src/components/ui/CodeCopy.tsx", "utf8");
    expect(s).toContain("const c = codeFromHash(window.location.hash);");
    expect(s).toContain('window.history.replaceState(null, "", CODE_PAGE_PATH)');
    expect(s.indexOf("replaceState")).toBeLessThan(s.indexOf("setCode(c)"));
    expect(s).not.toMatch(/fetch\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage/);
    const page = readFileSync("src/app/code/page.tsx", "utf8");
    expect(page).toContain("robots: { index: false, follow: false }");
  });
  it("copies by itself where the browser allows it (Chrome), else on a tap; a failed copy selects the code; no code: its own screen", () => {
    const s = readFileSync("src/components/ui/CodeCopy.tsx", "utf8");
    expect(s).toContain('if (!c) { setState("none"); return; }');
    expect(s).toContain('void copyText(c).then((ok) => { if (ok) setState("copied"); });');
    const tap = s.slice(s.indexOf("const copy = async"));
    expect(tap).toContain('if (await copyText(code)) { setState("copied"); return; }');
    expect(tap).toContain('setState("manual");');
    expect(tap.indexOf('setState("manual")')).toBeLessThan(tap.indexOf("selectNodeContents"));
    expect(s).toContain("navigator.clipboard.writeText");
    expect(s).toContain('document.execCommand("copy")');
  });
});
