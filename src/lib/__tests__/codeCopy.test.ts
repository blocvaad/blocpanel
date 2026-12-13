// panel 67 (bloc UI-R9h; הבעלים 13/12 16:01, עם תמונה של מייל הקוד לפאנל: "ותוסיף כפתור העתקה תעשה ככה בכלל המיילים"): הכפתור
// "העתקת הקוד" במייל, והדף /code של הפאנל שמעתיק. הקוד אחרי ה-# בלבד (לא מגיע לשרת), והדף לא שואל את השרת כלום.
import { describe, it, expect, vi } from "vitest";

vi.mock("resend", () => ({ Resend: class { emails = { send: async () => ({ error: null }) }; } }));
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { CODE_PAGE_PATH, codeCopyHref, codeCopyLink, codeCopyOrigin, codeFromHash, codeGroups } from "@/lib/codeCopy";
import { codeBox, copyButton, button, emailLayout, textVersion, BRAND, BRAND_GRAD } from "@/lib/emailLayout";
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
  it("the link of the button: the page of the panel and the code after the #", () => {
    expect(CODE_PAGE_PATH).toBe("/code");
    expect(codeCopyHref("https://panel.example.test", "466505")).toBe("https://panel.example.test/code#466505");
    expect(codeCopyHref("https://panel.example.test///", "466505")).toBe("https://panel.example.test/code#466505");
  });
  it("the groups of three on the screen; a short code as it is", () => {
    expect(codeGroups("466505")).toBe("466 505");
    expect(codeGroups("12345678")).toBe("123 456 78");
    expect(codeGroups("1234")).toBe("1234");
  });
  it("the address of the panel from Vercel (the production domain); none in local development, and then no button", () => {
    expect(codeCopyOrigin({ VERCEL_PROJECT_PRODUCTION_URL: "panel.example.test" })).toBe("https://panel.example.test");
    expect(codeCopyOrigin({ VERCEL_PROJECT_PRODUCTION_URL: "https://panel.example.test/" })).toBe("https://panel.example.test");
    expect(codeCopyOrigin({ VERCEL_PROJECT_PRODUCTION_URL: "  " })).toBeNull();
    expect(codeCopyOrigin({})).toBeNull();
    expect(codeCopyLink("466505", "https://panel.example.test")).toBe("https://panel.example.test/code#466505");
    expect(codeCopyLink("466505", null)).toBeNull();
    expect(codeCopyLink("46<505", "https://panel.example.test")).toBeNull();
  });
});

describe("the emails in the blue of the logo (the owner, 16:01)", () => {
  it("the brand and the light touch of its gradient, the same as bloc", () => {
    expect(BRAND).toBe("#0050E0");
    expect(BRAND_GRAD).toBe("linear-gradient(135deg,#005CEA 0%,#0050E0 50%,#0044D2 100%)");
  });
  it("the code box: the gradient over the full blue, the caption light, the code white; the copy button under it only with an address", () => {
    const with_ = codeBox("466505", "קוד כניסה חד-פעמי, תקף 10 דקות", { copyHref: "https://panel.example.test/code#466505" });
    expect(with_).toContain(`bgcolor="${BRAND}" style="background:${BRAND};background-image:${BRAND_GRAD};`);
    expect(with_).toContain("color:#DBEAFE;");
    expect(with_).toContain('letter-spacing:8px;color:#ffffff;">466505</div>');
    expect(with_).toContain('href="https://panel.example.test/code#466505"');
    expect(with_).toContain(">העתקת הקוד</a>");
    expect(codeBox("466505", "x")).not.toContain("/code#");
    expect(codeBox("466505", "x", { copyHref: null })).not.toContain("העתקת הקוד");
  });
  it("the buttons are pills; the copy button white with a blue line; the header in the gradient; the footer with a comma", () => {
    expect(button("כניסה", "https://x.test")).toContain(`border-radius:999px;background:${BRAND};background-image:${BRAND_GRAD};`);
    expect(copyButton("https://x.test/code#1234")).toContain(`border:1.5px solid ${BRAND};border-radius:999px;background:#ffffff;`);
    const page = emailLayout({ preheader: "p", kicker: "k", title: "t", body: "" });
    expect(page).toContain(`style="background:${BRAND};background-image:${BRAND_GRAD};border-radius:20px 20px 0 0;`);
    expect(page).toContain("blocpanel, ניהול מרכזי של bloc");
    expect(page).not.toMatch(/#1D4ED8|#2563EB|#3B82F6/);
    expect(textVersion(["שורה"])).toBe("שורה\n\nblocpanel");          // the text part signs without a long dash
  });
  it("the three code emails carry the copy button to the panel's own page; the invite has no code and no button", () => {
    const at = new Date("2026-12-13T14:00:00Z"), o = "https://panel.example.test";
    for (const m of [twoFactorEmail("466505", at, o), stepUpEmail("466505", at, o), exceptionEmail({ otp: "466505", company: "אלון ניהול", missing: [] }, at, o)]) {
      expect(m.html).toContain('href="https://panel.example.test/code#466505"');
      expect(m.html).not.toContain("blocvaad.co.il/code");      // a panel code never goes through the page of bloc
      expect(m.html).not.toMatch(/ · /);                         // commas, not dots
      expect(m.html).toContain(", תקף 10 דקות");
    }
    expect(twoFactorEmail("466505", at, null).html).not.toContain("/code#");
    expect(inviteEmail({ name: "דנה לוי", roleLabel: "תמיכה", link: `${o}/invite/x`, by: "רות כהן", expiresAt: "2026-12-16T14:00:00Z" }).html).not.toContain("/code#");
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
