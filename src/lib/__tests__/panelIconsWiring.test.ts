// src/lib/__tests__/panelIconsWiring.test.ts — panel 64 (bloc M4, הבעלים 11/12): הלוגו החדש "bloc Panel" לאפליקציה המותקנת (PWA).
// האייקונים הם הקבצים שהבעלים אישר (רסטר); ה-manifest והכותרת של הדף נשארו כמו שהוגדרו ב-MOD-1 (21/11), כך שרק התמונה מתחלפת.
// Android מעדכן אייקון של אפליקציה מותקנת כשהתוכן שלו משתנה (Chrome משווה את התמונה); ב-iPhone האייקון נשמר בזמן "הוספה למסך הבית".
import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "fs";
import { createHash } from "crypto";
import { join } from "path";

const ROOT = process.cwd();
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const bytes = (p: string) => readFileSync(join(ROOT, p));
const md5 = (p: string) => createHash("md5").update(bytes(p)).digest("hex");
/** הרוחב והגובה מה-IHDR של PNG (אחרי החתימה של 8 בתים ואורך + סוג של 8). */
function pngSize(p: string): { w: number; h: number; png: boolean } {
  const b = bytes(p);
  const png = b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) && b.subarray(12, 16).toString("ascii") === "IHDR";
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), png };
}

// הקבצים שאושרו (11/12) — החלפה בטעות של אחד מהם נעצרת כאן
const APPROVED: Record<string, string> = {
  "public/icon-panel-180.png": "0b2d2bdd03922b90198bcc7a1d00bb31",
  "public/icon-panel-192.png": "1c31bd2833d7fa56f0d459f5f9364629",
  "public/icon-panel-512.png": "c935e138d3b568af7ccbfe0da034b878",
  "public/icon-panel-maskable-512.png": "c935e138d3b568af7ccbfe0da034b878",
};

describe("panel 64 — the bloc Panel logo for the installed app", () => {
  it("the manifest lists the four icons, with the sizes of the files and one maskable", () => {
    const m = JSON.parse(read("public/manifest.json")) as { icons: Array<{ src: string; sizes: string; type: string; purpose: string }> };
    expect(m.icons.map((i) => `${i.src} ${i.sizes} ${i.purpose}`)).toEqual([
      "/icon-panel-192.png 192x192 any",
      "/icon-panel-512.png 512x512 any",
      "/icon-panel-maskable-512.png 512x512 maskable",
      "/icon-panel-180.png 180x180 any",
    ]);
    for (const i of m.icons) {
      const f = `public${i.src}`;
      expect(existsSync(join(ROOT, f)), f).toBe(true);
      const s = pngSize(f);
      expect(s.png, f).toBe(true);
      expect(`${s.w}x${s.h}`, f).toBe(i.sizes);
      expect(i.type).toBe("image/png");
    }
  });

  it("the files are the approved design", () => {
    for (const [f, h] of Object.entries(APPROVED)) expect(md5(f), f).toBe(h);
  });

  it("the page still points to the same icons: the manifest, and the 180 for the iPhone home screen", () => {
    const l = read("src/app/layout.tsx");
    expect(l).toContain('manifest: "/manifest.json"');
    expect(l).toContain('apple: { url: "/icon-panel-180.png", sizes: "180x180", type: "image/png" }');
    // the icons are public files: the middleware lets them through before sign-in (the install prompt has no session)
    expect(read("src/middleware.ts")).toContain('pathname.startsWith("/icon-")');
  });
});
