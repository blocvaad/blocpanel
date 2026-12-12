// src/lib/__tests__/panelIconsWiring.test.ts: panel 65 (הבעלים 11/12 15:57): הלוגו של הפאנל הוא ה-P הסגול, במקום "bloc Panel" של 64.
// האייקונים הם הקבצים שהבעלים שלח (רסטר): האפליקציה המותקנת (180, 192, 512, ו-maskable שה-P שלו בתוך העיגול של 40%),
// הלשונית (16, 32, 48), והלוגו בתוך הפאנל (192: התפריט, הכניסה וההזמנה). ה-manifest לא השתנה, כך שרק התמונה מתחלפת.
// Android מעדכן אייקון של אפליקציה מותקנת כשהתוכן שלו משתנה (Chrome משווה את התמונה); ב-iPhone האייקון נשמר בזמן "הוספה למסך הבית".
import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "fs";
import { createHash } from "crypto";
import { inflateSync } from "zlib";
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
/** הפיקסלים של PNG בצבע מלא, 8 ביט, בלי שזירה (כמו הקבצים כאן): IDAT מחוברים, inflate, וביטול חמשת המסננים של כל שורה. */
function pngPixels(p: string): { w: number; h: number; ch: number; px: Uint8Array } {
  const b = bytes(p);
  let off = 8, w = 0, h = 0, depth = 0, type = 0, interlace = 0;
  const idat: Buffer[] = [];
  while (off < b.length) {
    const len = b.readUInt32BE(off);
    const kind = b.subarray(off + 4, off + 8).toString("ascii");
    const data = b.subarray(off + 8, off + 8 + len);
    if (kind === "IHDR") { w = data.readUInt32BE(0); h = data.readUInt32BE(4); depth = data[8]; type = data[9]; interlace = data[12]; }
    else if (kind === "IDAT") idat.push(data);
    else if (kind === "IEND") break;
    off += 12 + len;
  }
  if (depth !== 8 || interlace !== 0 || (type !== 2 && type !== 6)) throw new Error(`${p}: PNG ${depth} bit, type ${type}, interlace ${interlace}`);
  const ch = type === 2 ? 3 : 4;
  const stride = w * ch;
  const raw = inflateSync(Buffer.concat(idat));
  const px = new Uint8Array(h * stride);
  for (let y = 0; y < h; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? px[y * stride + x - ch] : 0;
      const up = y > 0 ? px[(y - 1) * stride + x] : 0;
      const c = y > 0 && x >= ch ? px[(y - 1) * stride + x - ch] : 0;
      let v = raw[y * (stride + 1) + 1 + x];
      if (filter === 1) v += a;
      else if (filter === 2) v += up;
      else if (filter === 3) v += (a + up) >> 1;
      else if (filter === 4) {
        const pp = a + up - c, pa = Math.abs(pp - a), pb = Math.abs(pp - up), pc = Math.abs(pp - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? up : c;
      }
      px[y * stride + x] = v & 0xff;
    }
  }
  return { w, h, ch, px };
}
/** כמה מהתמונה היא הלוגו (שונה מצבע הרקע בפינה), והמרחק הכי רחוק שלו מהמרכז ביחס לרוחב. */
function logoReach(p: string): { share: number; far: number } {
  const { w, h, ch, px } = pngPixels(p);
  const bg = [px[(2 * w + 2) * ch], px[(2 * w + 2) * ch + 1], px[(2 * w + 2) * ch + 2]];
  let n = 0, far = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * ch;
    if (Math.abs(px[i] - bg[0]) + Math.abs(px[i + 1] - bg[1]) + Math.abs(px[i + 2] - bg[2]) <= 60) continue;
    n++;
    far = Math.max(far, Math.hypot(x - (w - 1) / 2, y - (h - 1) / 2));
  }
  return { share: n / (w * h), far: far / w };
}

// הקבצים שהבעלים שלח (11/12 15:57): החלפה בטעות של אחד מהם נעצרת כאן
const APPROVED: Record<string, string> = {
  "public/icon-panel-180.png": "e9cd7ad189d6da2259ff564b00d7346b",
  "public/icon-panel-192.png": "61be45acb60c1c957def22013c1cb12d",
  "public/icon-panel-512.png": "1648304ce0033b1fb2fedc719a8cf846",
  "public/icon-panel-maskable-512.png": "754a2392b153e7aa5e6629f649636053",
  "public/favicon-16.png": "30dc84c9cb96f5fc7f370cb872a24462",
  "public/favicon-32.png": "477a2493cfbb04bcd0f515e98eae8c35",
  "public/favicon-48.png": "24fd2948412f406ba0c5d74d08571b97",
};

describe("panel 65: the purple P logo of the panel", () => {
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

  it("the files are the ones the owner sent; the tab files are PNG of their sizes", () => {
    for (const [f, h] of Object.entries(APPROVED)) expect(md5(f), f).toBe(h);
    for (const n of [16, 32, 48]) {
      const s = pngSize(`public/favicon-${n}.png`);
      expect(s.png).toBe(true);
      expect(`${s.w}x${s.h}`).toBe(`${n}x${n}`);
    }
  });

  it("the maskable P stays inside the circle of 40% (a round launcher does not cut it); the regular one is the same P", () => {
    const mask = logoReach("public/icon-panel-maskable-512.png");
    expect(mask.share).toBeGreaterThan(0.1);
    expect(mask.far).toBeLessThan(0.4);
    const any = logoReach("public/icon-panel-512.png");
    expect(any.share).toBeGreaterThan(0.1);
    expect(any.share).toBeLessThan(0.4);
  });

  it("the page points to the icons: the tab files, the 180 for the iPhone home screen, and the middleware lets them through", () => {
    const l = read("src/app/layout.tsx");
    expect(l).toContain('manifest: "/manifest.json"');
    for (const n of [16, 32, 48]) expect(l).toContain(`{ url: "/favicon-${n}.png", sizes: "${n}x${n}", type: "image/png" }`);
    expect(l).toContain('apple: { url: "/icon-panel-180.png", sizes: "180x180", type: "image/png" }');
    // the icons are public files: the middleware lets them through before sign-in (the install prompt and the sign-in have no session)
    const mw = read("src/middleware.ts");
    expect(mw).toContain('pathname.startsWith("/icon-")');
    expect(mw).toContain('pathname.startsWith("/favicon")');
  });
});
