// מייל קוד הכניסה לפאנל — אותה מעטפת ממותגת של bloc, קוד גדול, תוקף נכון.
import { describe, it, expect, vi } from "vitest";

vi.mock("resend", () => ({ Resend: class { emails = { send: async () => ({ error: null }) }; } }));

import { twoFactorEmail, exceptionEmail } from "@/lib/email";
import { esc } from "@/lib/emailLayout";

describe("twoFactorEmail", () => {
  const m = twoFactorEmail("482913", new Date("2026-09-28T09:00:00Z"));
  it("the bloc layout in the purple of the panel: RTL, the purple header, the original logo", () => {
    expect(m.html).toContain('dir="rtl"');
    expect(m.html).toContain("#7605E9");   // panel 69 (bloc MAIL-1): the purple of the panel
    expect(m.html).toContain("https://www.blocvaad.co.il/brand/bloc-logo-white.png");
    expect(m.html).not.toContain("#09090b");          // the old dark card is gone
  });
  it("the code, its 10-minute validity, Israel time, and a 'not you?' warning", () => {
    expect(m.html).toContain("482913");
    expect(m.html).toContain("10 דקות");
    expect(m.html).toContain("12:00");               // 09:00Z = 12:00 IDT
    expect(m.html).toContain("לא ניסיתם להיכנס?");
    expect(m.subject).toBe("482913 הוא קוד הכניסה שלך ל-blocpanel");   // panel 69: the code first
    expect(m.text).toContain("482913");
  });
  it("escapes", () => {
    expect(esc('<a href="x">')).toBe("&lt;a href=&quot;x&quot;&gt;");
  });
});

// bloc ENTRY-2 (החלטה 1287): הקוד לאישור חריג — שם החברה, מה חסר, תוקף, ולמי לא ביקש.
describe("exceptionEmail", () => {
  const m = exceptionEmail({ otp: "482913", company: "אלון <b>ניהול</b>", missing: ["אישור זכויות חתימה", "תעודת התאגדות או נסח חברה"] }, new Date("2026-12-10T19:00:00Z"));
  it("the code, the company (escaped) and what is missing; valid 10 minutes; the bloc layout", () => {
    expect(m.subject).toBe("482913 הוא הקוד לאישור חריג של אלון <b>ניהול</b> ב-blocpanel");
    expect(m.html).toContain("482913");
    expect(m.html).toContain("אלון &lt;b&gt;ניהול&lt;/b&gt;");
    expect(m.html).not.toContain("<b>ניהול</b>");
    expect(m.html).toContain("אישור זכויות חתימה, תעודת התאגדות או נסח חברה");
    expect(m.text).toContain("מה חסר: אישור זכויות חתימה, תעודת התאגדות או נסח חברה");
    expect(m.text).toContain("תקף 10 דקות, לחברה הזו בלבד.");
    expect(m.html).toContain('dir="rtl"');
    // the shared footer of the text version is not ours
    expect(`${m.subject} ${m.text.split("\n\n—")[0]}`).not.toContain("—");
  });
});
