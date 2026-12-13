// src/lib/__tests__/brand4Logo.test.ts
//
// panel 68 (bloc BRAND-4; the owner 13/12 20:02, with two pictures: "בכל מקום שמופיע הלוגו הישן תחליף בזה החדש... הכל כולל הכל"):
// the logo of bloc where the panel shows it (the message preview, the building report, the advertiser print page) is the new one,
// generated from the bloc source itself (lib/brand/wordmark: iconSvg() and wordmarkSvg('blue')), not drawn here. The panel's own
// icon (the purple P, panel 64/65) is the panel's and stays. The emails take the bloc logo from bloc's address (src/lib/emailLayout).
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const read = (f: string) => readFileSync(join(ROOT, f), "utf8");
const icon = read("public/brand/bloc-icon.svg");
const word = read("public/brand/bloc-wordmark-blue.svg");
// the blues of the new icon (its round gradient, from the top corner) and of the blue word (from the dark bottom to the light top)
const ICON_STOPS = ["#0180FF", "#015DEB", "#0139C9", "#0123A4", "#011289", "#010963"];
const WORD_STOPS = ["#011289", "#0123A4", "#0139C9", "#015DEB", "#0180FF"];
const stops = (svg: string, id: string) => {
  const g = new RegExp(`<(linear|radial)Gradient id="${id}"[^>]*>([\\s\\S]*?)</\\1Gradient>`).exec(svg)!;
  return [...g[2].matchAll(/stop-color="(#[0-9A-F]{6})"/g)].map((m) => m[1]);
};

describe("the bloc logo in the panel is the new one (bloc BRAND-4)", () => {
  it("both files say where they come from: the bloc source, BRAND-4", () => {
    expect(icon).toContain("<!-- bloc BRAND-4: iconSvg() from bloc lib/brand/wordmark -->");
    expect(word).toContain("<!-- bloc BRAND-4: wordmarkSvg('blue') from bloc lib/brand/wordmark -->");
  });
  it("the icon: the blue of the picture (the round gradient from the top corner) and the white b on it, a full square", () => {
    expect(icon.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">')).toBe(true);
    expect(icon).toContain('<radialGradient id="blocicg" gradientUnits="userSpaceOnUse" cx="425" cy="70" r="582.5">');
    expect(stops(icon, "blocicg")).toEqual(ICON_STOPS);
    expect(stops(icon, "blocicw")[0]).toBe("#D4E1FE");
    expect(stops(icon, "blocicw").slice(-1)).toEqual(["#FFFFFF"]);
    expect(icon).toContain('<rect width="512" height="512" fill="url(#blocicg)"/>');
    expect(icon.match(/<path /g)).toHaveLength(1);
    expect(icon).toMatch(/<path fill="url\(#blocicw\)" fill-rule="evenodd" d="M[^"]+Z"\/><\/svg>$/);
  });
  it("the word: four letters, each with the blues of the logo from its bottom to its top", () => {
    expect(word).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="[\d. ]+">/);
    expect(word).toContain('<linearGradient id="blocwmg" gradientUnits="objectBoundingBox" x1="0" y1="1" x2="0" y2="0">');
    expect(stops(word, "blocwmg")).toEqual(WORD_STOPS);
    expect(word.match(/<path fill="url\(#blocwmg\)" fill-rule="evenodd" d="M[^"]+"\/>/g)).toHaveLength(4);
  });
  it("nothing of the old logo is left anywhere in the panel (its gradient #2B2BD7 to #10C2FE)", () => {
    const hits: string[] = [];
    const walk = (d: string) => {
      for (const n of readdirSync(join(ROOT, d))) {
        const p = `${d}/${n}`;
        if (statSync(join(ROOT, p)).isDirectory()) { if (n !== "node_modules" && n !== "__tests__") walk(p); }
        else if (/\.(tsx?|css|svg|html)$/.test(n) && /#2B2BD7|#10C2FE|#244BE0|#1698F7/i.test(read(p))) hits.push(p);
      }
    };
    walk("src"); walk("public");
    expect(hits).toEqual([]);
  });
  it("the three places point at these two files; the emails take the bloc logo from bloc", () => {
    expect(read("src/components/ui/BroadcastForm.tsx")).toContain('src="/brand/bloc-icon.svg"');
    expect(read("src/app/(panel)/buildings/[id]/report/page.tsx")).toContain('src="/brand/bloc-wordmark-blue.svg"');
    expect(read("src/app/(panel)/ads/campaigns/[id]/print/page.tsx")).toContain('src="/brand/bloc-wordmark-blue.svg"');
    expect(read("src/lib/emailLayout.ts")).toContain("export const LOGO_URL = `${ORIGIN}/brand/bloc-logo-white.png`");
  });
});

// panel 68 (bloc BRAND-4, decision 1461; the owner 13/12 21:10 and 21:17: "עגולים כמו תפריט הצד... בכל הפלטפורמות"): the bottom bar on a
// phone, every icon in a circle like the side menu (.nav-dot), the active one the full purple circle with a white icon.
describe("the bottom bar round like the side menu", () => {
  const css = read("src/app/globals.css");
  const rule = (sel: string) => { const at = css.indexOf(`${sel} {`); return at < 0 ? "" : css.slice(at, css.indexOf("}", at) + 1); };
  it("every icon in a circle of 40 with the background and the icon colors of the menu circle", () => {
    const bn = rule("  .bottom-nav .bn-icon");
    expect(bn).toContain("width:40px; height:40px; border-radius:50%;");
    expect(bn).toContain("background:var(--surface);");
    const dot = rule(".nav-pill .nav-dot");
    for (const v of ["background:var(--surface);", "--ic: var(--icon); --ic-deep: #56556A; --ic-fill: #E9E8F0; --ic-cut: #FFFFFF;"]) {
      expect(dot).toContain(v);
      expect(bn).toContain(v);
    }
    expect(css).toContain(".bottom-nav .active .bn-icon { background:var(--brand-grad); color:#FFFFFF;");
  });
  it("the bar a little taller so the circles fit, and the content keeps clear of it", () => {
    expect(css).toContain("--bottom-nav-h: 80px;");
    expect(css).toContain(".content { padding:16px 16px calc(var(--bottom-nav-h) + 24px); }");
  });
});
