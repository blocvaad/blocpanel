// src/lib/__tests__/p65DesignWiring.test.ts: panel 65 (הבעלים 11/12 16:04-16:10): המראה של הפאנל מאפס.
// רקע לבן, הסגול של ה-P לפעולה, אפור בהיר חלש לשטחים, כתב שחור; גלולות במקום ריבועים, אייקונים חדשים בשני גוונים,
// סרגל תחתון בטלפון (כמו ב-bloc) והקטגוריות כגלולות בסקירה. הבדיקה מצמידה את מה שקל לשבור בשקט:
// חזרה לרקע כהה, ייבוא של הספרייה הישנה, אייקון שהתפריט מבקש ואין, כפתור פעיל שחור, ברכה קבועה בשם אחד.
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "fs";
import { join } from "path";
import { NAV_GROUPS, navFor, bottomNavFor, navItemOf } from "@/lib/nav";
import { PANEL_ROLES } from "@/lib/permissions";

const ROOT = process.cwd();
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
function walk(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(join(ROOT, dir))) {
    const rel = `${dir}/${n}`;
    if (statSync(join(ROOT, rel)).isDirectory()) { if (n !== "__tests__" && n !== "node_modules") walk(rel, out); }
    else if (/\.(tsx?|css)$/.test(n)) out.push(rel);
  }
  return out;
}
const SRC = walk("src");
/** הסטודיו של הפרסומות והתצוגות של bloc מציירים את הצבעים של המפרסם או של האפליקציה של הדיירים, לא של הפאנל. */
const OWN_COLORS = /emailLayout|adsFormats|lib\/homeStudio|adsStudio|systemBanner|AdPreview|AccentPicker|FormatGallery|StudioPhone|contactGlyphs|LogoutButton|print\/page|report\/page|icons\/index/;

describe("panel 65: the light palette with the purple of the P", () => {
  it("the tokens are white, black text and the brand purple; the old dark palette is gone", () => {
    const css = read("src/app/globals.css");
    const root = css.slice(css.indexOf(":root"), css.indexOf("}", css.indexOf(":root")));
    expect(root).toMatch(/--bg:\s*#FFFFFF/i);
    expect(root).toMatch(/--text:\s*#0B0B12/i);
    expect(root).toMatch(/--brand:\s*#7605E9/i);
    expect(root).toMatch(/--blue:\s*var\(--brand\)/);
    expect(root).toMatch(/--pill:\s*999px/);
    for (const old of ["#09090b", "#18181b", "#fafafa", "#3b82f6"]) expect(root.toLowerCase()).not.toContain(old);
  });

  it("no screen keeps a color of the old dark theme", () => {
    const OLD = /#(09090b|0f0f12|18181b|27272a|3f3f46|fafafa|a1a1aa|52525b|3b82f6|1d4ed8)\b/i;
    const bad = SRC.filter((f) => !OWN_COLORS.test(f) && !f.endsWith("globals.css") && OLD.test(read(f)));
    expect(bad).toEqual([]);
  });

  it("the browser bar and the installed app open white", () => {
    expect(read("src/app/layout.tsx")).toContain('<meta name="theme-color" content="#FFFFFF" />');
    const m = JSON.parse(read("public/manifest.json"));
    expect(m.background_color).toBe("#FFFFFF");
    expect(m.theme_color).toBe("#FFFFFF");
  });

  it("an active chip or a main button is purple, not black", () => {
    const BLACK_FILL = /background: *[^,;{}]*\? *"var\(--text\)"|background: *[^,;{}?]*\? *"var\(--border\)" *: *"var\(--text\)"|solidBtn\("var\(--text\)"|okColor="var\(--text\)"/;
    const bad = SRC.filter((f) => BLACK_FILL.test(read(f)));
    expect(bad).toEqual([]);
  });
});

describe("panel 65: the new two-tone icons", () => {
  const icons = read("src/components/icons/index.tsx");
  // panel 66: the set is bloc's style: duo (a soft fill and a thin line, 48) for subjects, glyph (bloc's thin line, 24) for small marks
  const exported = new Set([...icons.matchAll(/export const (\w+) = (?:icon|duo|glyph)\(/g)].map((m) => m[1]));

  it("nothing imports the old icon library any more", () => {
    expect(SRC.filter((f) => /from "lucide-react"/.test(read(f)))).toEqual([]);
  });

  it("every icon a screen imports exists in the new set", () => {
    const missing: string[] = [];
    for (const f of SRC) {
      for (const m of read(f).matchAll(/import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*"@\/components\/icons"/g)) {
        for (const part of m[1].split(",")) {
          const name = part.trim().replace(/^type\s+/, "").split(/\s+as\s+/)[0].trim();
          if (!name || name === "IconType" || name === "IconProps") continue;
          if (!exported.has(name)) missing.push(`${f}: ${name}`);
        }
      }
    }
    expect(missing).toEqual([]);
    expect(exported.size).toBeGreaterThanOrEqual(100);
  });

  it("the color goes through style, so a var() color works in every browser", () => {
    // panel 66: glyphs take the color of the text (gray in the screens, white on purple); a subject icon is colored by CSS classes
    expect(icons).toContain('style={{ ...style, color: color ?? style?.color ?? "var(--ic, currentColor)" }}');
    expect(icons).toContain('className={className ? `ico ${className}` : "ico"}');
    expect(icons).toContain('"--icf": `color-mix(in srgb, ${c} 14%, transparent)`');
    expect(icons).not.toContain("fill={color}");
    const css = read("src/app/globals.css");
    for (const c of [".ico .ic-f { fill:var(--icf); }", ".ico .ic-l { stroke:var(--icl); }", ".content { --ic: var(--icon);"]) expect(css).toContain(c);
    // panel 66 (owner 12/12 22:33): the overview pills take the personal icon of each category too, so one set ships to the browser
    expect(SRC.filter((f) => /\.tsx?$/.test(f) && /from "@\/components\/icons\/duo"/.test(read(f)))).toEqual([]);
  });


  it("every category of the menu has its icon", () => {
    const side = read("src/components/layout/Sidebar.tsx");
    const block = side.slice(side.indexOf("export const ICONS"), side.indexOf("};", side.indexOf("export const ICONS")));
    const keys = new Set(block.split("{")[1].split(",").map((s) => s.trim()).filter(Boolean));
    const used = NAV_GROUPS.flatMap((g) => g.items.map((it) => it.icon));
    expect(used.filter((n) => !keys.has(n))).toEqual([]);
    expect(used.filter((n) => !exported.has(n))).toEqual([]);
  });
});

describe("panel 65: pills, the bottom bar and the overview", () => {
  it("each role gets one to four places in the bottom bar, only places it may open", () => {
    for (const role of PANEL_ROLES) {
      const bar = bottomNavFor(role);
      const visible = new Set(navFor(role).flatMap((g) => g.items.map((it) => it.href)));
      expect(bar.length).toBeGreaterThanOrEqual(1);
      expect(bar.length).toBeLessThanOrEqual(4);
      for (const it of bar) expect(visible.has(it.href)).toBe(true);
    }
    expect(bottomNavFor("superadmin").map((i) => i.href)[0]).toBe("/overview");
  });

  it("the menu groups follow the same permissions as before, with no empty group", () => {
    for (const role of PANEL_ROLES) for (const g of navFor(role)) expect(g.items.length).toBeGreaterThan(0);
    const all = navFor("superadmin").flatMap((g) => g.items).length;
    expect(all).toBe(NAV_GROUPS.flatMap((g) => g.items).length);
    expect(navItemOf("/buildings/abc")?.href).toBe("/buildings");
    expect(navItemOf("/nowhere")).toBeNull();
  });

  it("the shell renders the bottom bar, and its fifth button opens the full menu", () => {
    const shell = read("src/components/layout/PanelShell.tsx");
    expect(shell).toContain("<BottomNav admin={admin} onAll={() => setOpen(true)} menuOpen={open} />");
    const bn = read("src/components/layout/BottomNav.tsx");
    expect(bn).toContain('data-bottom-nav=""');
    expect(bn).toContain("data-bottom-all");
    expect(bn).toContain("bottomNavFor(");
    const css = read("src/app/globals.css");
    expect(css).toMatch(/\.bottom-nav\s*\{[^}]*display:\s*none/);
  });

  it("the overview greets whoever signed in, and shows the categories as pills", () => {
    const ov = read("src/app/(panel)/overview/page.tsx");
    expect(ov).not.toMatch(/\{greeting\}, טל/);
    expect(ov).toContain("session.full_name");
    expect(ov).toContain('data-overview-hero=""');
    expect(ov).toContain('<CategoryPills role={session.role} skip={["/overview"]} />');
    expect(read("src/components/layout/CategoryPills.tsx")).toContain("navFor(role)");
  });

  it("the sign-in and the invite show only the P, without the word blocpanel beside it", () => {
    for (const f of ["src/app/login/page.tsx", "src/app/invite/[token]/page.tsx"]) {
      const s = read(f);
      expect(s).toContain('src="/icon-panel-192.png"');
      const body = s.slice(s.indexOf("return ("));
      expect(body).not.toMatch(/>\s*blocpanel\s*</);
      expect(body).not.toContain("blocpanel</");
    }
  });
});
