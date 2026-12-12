// bloc LAUNCH-UX בפאנל (החלטה 1229; הבעלים 09/12 14:08: "בכל פלטפורמה שיש לה התנתקות אני רוצה שיהיה בדיוק ככה כמו בהגדרות שלנו"):
// ההתנתקות בפאנל — הכפתור של bloc: לבן, מסגרת אדומה דקה (red-200), המילה באדום (red-600, 17px, 900), 52px, ברוחב מלא, והאייקון
// של bloc (אותם נתיבים כמו IcoLogout danger ב-bloc — נעוצים כאן). בסרגל ובחלון של "פג תוקף הסשן"; בלי lucide LogOut.
import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import LogoutButton, { LOGOUT_COLORS, LOGOUT_PATHS, LOGOUT_STYLE } from "@/components/layout/LogoutButton";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const html = (el: any) => renderToStaticMarkup(el);

describe("the logout button of bloc", () => {
  it("white, a thin red line, the word in red, 52px, full width — like the settings of bloc; a pill (panel 66, the owner 12/12)", () => {
    const h = html(createElement(LogoutButton, { onClick: () => {} }));
    expect(h).toContain('data-panel-logout=""');
    expect(h).toContain('type="button"');
    expect(h).toContain("background:#FFFFFF");
    expect(h).toContain("border:1px solid #FECACA");
    expect(h).toContain("color:#DC2626");
    expect(h).toContain("min-height:52px");
    expect(h).toContain("width:100%");
    expect(h).toContain("font-size:17px");
    expect(h).toContain("font-weight:900");
    expect(h).toContain("border-radius:var(--pill)");
    expect(h).not.toContain("border-radius:16px");
    expect(h.replace(/<[^>]+>/g, "")).toBe("התנתקות");
  });
  it("the icon of bloc: the same three paths, a line of 1.8 on 24 in #EF4444 — not lucide", () => {
    expect([...LOGOUT_PATHS]).toEqual(["M14 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3", "M10 8l-4 4 4 4", "M6 12h9"]);
    const h = html(createElement(LogoutButton, { onClick: () => {} }));
    expect(h).toContain('viewBox="0 0 24 24"');
    expect(h).toContain('stroke="#EF4444"');
    expect(h).toContain('stroke-width="1.8"');
    for (const d of LOGOUT_PATHS) expect(h).toContain(`d="${d}"`);
    expect(h).not.toContain("lucide");
    expect(LOGOUT_COLORS).toEqual({ surface: "#FFFFFF", line: "#FECACA", ink: "#DC2626", icon: "#EF4444" });
  });
  it("a place may add to the style (flex in a row) without losing the look", () => {
    const h = html(createElement(LogoutButton, { onClick: () => {}, style: { flex: 1, width: "auto" }, label: "התנתקות" }));
    expect(h).toContain("flex:1");
    expect(h).toContain("width:auto");
    expect(h).toContain("border:1px solid #FECACA");
    expect(LOGOUT_STYLE.width).toBe("100%");
  });
});

describe("where it is", () => {
  it("the sidebar: the button of bloc at the bottom, no lucide LogOut, the same handler", () => {
    const sb = read("src/components/layout/Sidebar.tsx");
    expect(sb).toContain('import LogoutButton from "./LogoutButton";');
    expect(sb).toContain("<LogoutButton onClick={handleLogout} />");
    expect(sb).not.toMatch(/\bLogOut\b/);
    expect(sb).not.toContain("onMouseEnter={e => { (e.currentTarget).style.color = \"var(--red)\"");
    expect(sb).toContain('await fetch("/api/auth/logout", { method: "POST" });');
  });
  it("the session timeout: the same button next to \"המשך סשן\", the same logout", () => {
    const st = read("src/components/layout/SessionTimeout.tsx");
    expect(st).toContain("<LogoutButton onClick={logout} style={{ flex: 1, width: \"auto\" }} />");
    expect(st).not.toMatch(/>\s*התנתק\s*</);
    expect(st).toContain("המשך סשן");
    expect(st).toContain('window.location.href = "/login?error=timeout";');
  });
});
