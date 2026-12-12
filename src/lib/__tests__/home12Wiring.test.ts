// bloc HOME-12 (החלטה 947) — "סרט הערב" בפאנל, נעוץ:
//   • מי: צפייה — כולם בצוות; שמירה ומחיקה — מנהל וסופר-אדמין; פריט בתפריט עם אייקון משלו; הדף מעטפת (הנתונים מ-/api).
//   • רק דרך bloc החתום: אין מסד, אין אחסון; הנתיב הפנימי מגיע רק מה-route (ומהרשימה המותרת של callBloc).
//   • כל פעולה שכותבת — שורה ביומן עם תווית בעברית; טקסטים חדשים בלי מקף ארוך; בלי תמונות (רק המזהה של יוטיוב).
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { can } from "../permissions";
import { NAV_GROUPS, pageTitle } from "../nav";
import { AUDIT_LABELS } from "../auditLabels";
import { CR_SOURCES, CR_SOURCE_LABEL } from "../contentReports";

const ROOT = process.cwd();
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const code = (p: string) => read(p).replace(/\/\*[\s\S]*?\*\//g, "").split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");
const walk = (d: string): string[] => readdirSync(d).flatMap((n: string) => { const p = join(d, n); return statSync(p).isDirectory() ? (n === "__tests__" ? [] : walk(p)) : /\.(ts|tsx)$/.test(n) ? [p] : []; });
const FILES = ["src/lib/homeMovies.ts", "src/app/api/home-movies/route.ts", "src/app/(panel)/home-movies/page.tsx", "src/components/homeStudio/HomeMoviesManager.tsx",
  "src/lib/homeTrailers.ts", "src/app/api/home-trailers/route.ts", "src/components/homeStudio/HomeTrailersManager.tsx"];

describe("HOME-12 movies — who and where", () => {
  it("everyone reads, admin and super admin manage; the menu entry after the home studio, with the Film icon; the page title", () => {
    expect([can("viewer", "home_studio.read"), can("admin", "home_studio.manage"), can("superadmin", "home_studio.manage"), can("viewer", "home_studio.manage")])
      .toEqual([true, true, true, false]);
    const items = NAV_GROUPS.flatMap((g) => g.items);
    const i = items.findIndex((x) => x.href === "/home-movies");
    expect(items[i]).toMatchObject({ label: "סרט הערב", icon: "Film", permission: "home_studio.read" });
    expect(items[i - 1].href).toBe("/home-studio");
    expect(pageTitle("/home-movies")).toBe("סרט הערב");
    const sb = read("src/components/layout/Sidebar.tsx");
    expect(sb).toMatch(/import \{[\s\S]*\bFilm\b[\s\S]*\} from "@\/components\/icons"/);
    expect(sb).toMatch(/const ICONS[^=]*= \{[\s\S]*\bFilm\b[\s\S]*?\};/);
  });
  it("the page is a shell behind the read permission; GET checks read, POST checks manage, before bloc", () => {
    const page = code("src/app/(panel)/home-movies/page.tsx");
    expect(page).toContain('await requirePageSession("home_studio.read")');
    expect(page).toContain("<HomeMoviesManager />");
    const r = code("src/app/api/home-movies/route.ts");
    expect(r.indexOf('guard({ permission: "home_studio.read" })')).toBeLessThan(r.indexOf('callBloc("/api/internal/home-movies", { action: "list"'));
    expect(r.indexOf('guard({ permission: "home_studio.manage" })')).toBeLessThan(r.indexOf('callBloc("/api/internal/home-movies", { ...body'));
    expect(r).toContain('"Cache-Control": "no-store"');
  });
});

describe("HOME-12 movies — only through the signed bloc", () => {
  it("no database or storage client in any movies file", () => {
    for (const f of FILES) expect([f, /adminClient|@\/lib\/supabase|panelDb|panel-db|createClient\(/.test(read(f))]).toEqual([f, false]);
  });
  it("the internal path is reached only by the route (and the allowed list of callBloc)", () => {
    const reach = walk(join(ROOT, "src")).filter((f) => readFileSync(f, "utf8").includes('"/api/internal/home-movies"')).map((f) => f.slice(ROOT.length + 1)).sort();
    // bloc HOME-14 (980): the trailers of the shelf go through the same signed path
    expect(reach).toEqual(["src/app/api/home-movies/route.ts", "src/app/api/home-trailers/route.ts", "src/lib/blocApi.ts"]);
  });
});

describe("HOME-12 movies — the log and the words", () => {
  it("every action the route writes has a Hebrew label", () => {
    const r = code("src/app/api/home-movies/route.ts");
    const actions = [...r.matchAll(/auditLog\(g\.session, "([A-Z_]+)"/g)].map((m) => m[1]);
    expect([...new Set(actions)].sort()).toEqual(["HOME_MOVIE_DELETED", "HOME_MOVIE_FAILED", "HOME_MOVIE_SAVED"]);
    for (const a of actions) expect([a, /[א-ת]/.test(AUDIT_LABELS[a]?.label ?? "")]).toEqual([a, true]);
    // bloc HOME-14 (980): the trailers of the shelf
    const t = code("src/app/api/home-trailers/route.ts");
    const ta = [...t.matchAll(/auditLog\(g\.session, "([A-Z_]+)"/g)].map((m) => m[1]);
    // panel 49 (bloc HOME-15, 998): "חיפוש עכשיו" — HOME_TRAILERS_FOUND
    expect([...new Set(ta)].sort()).toEqual(["HOME_TRAILERS_FOUND", "HOME_TRAILER_CLEARED", "HOME_TRAILER_FAILED", "HOME_TRAILER_SET"]);
    for (const a of ta) expect([a, /[א-ת]/.test(AUDIT_LABELS[a]?.label ?? "")]).toEqual([a, true]);
    expect(t.indexOf('guard({ permission: "home_studio.read" })')).toBeLessThan(t.indexOf('callBloc("/api/internal/home-movies", { action: "trailers"'));
    expect(t.indexOf('guard({ permission: "home_studio.manage" })')).toBeLessThan(t.indexOf('callBloc("/api/internal/home-movies", { ...body'));
    // panel 49: the search runs only for whoever manages, waits up to 55 seconds, and the route itself runs up to 60
    expect(t.indexOf('guard({ permission: "home_studio.manage" })')).toBeLessThan(t.indexOf('callBloc("/api/internal/home-movies", { action: "find_trailers"'));
    expect(t).toContain('{ timeoutMs: FIND_TIMEOUT_MS }');
    expect(t).toContain("export const maxDuration = 60;");
  });
  it("no long dash in a new string the screen shows; no image upload or img tag (the card is drawn in bloc)", () => {
    for (const f of ["src/components/homeStudio/HomeMoviesManager.tsx", "src/lib/homeMovies.ts", "src/components/homeStudio/HomeTrailersManager.tsx", "src/lib/homeTrailers.ts"]) {
      const strings = [...code(f).matchAll(/"([^"\n]*[א-ת][^"\n]*)"|`([^`\n]*[א-ת][^`\n]*)`|>([^<>{}\n]*[א-ת][^<>{}\n]*)</g)].map((m) => m[1] ?? m[2] ?? m[3]);
      expect(strings.length, f).toBeGreaterThan(5);
      for (const s of strings) expect([f, s, s.includes("—")]).toEqual([f, s, false]);
    }
    for (const f of ["src/components/homeStudio/HomeMoviesManager.tsx", "src/components/homeStudio/HomeTrailersManager.tsx"]) {
      expect([f, /<img|type="file"|uploadStudioImage|dangerouslySetInnerHTML/.test(code(f))]).toEqual([f, false]);
    }
  });
});

describe("HOME-12 recipes — reports on a neighbor's recipe reach the panel (bloc SAFETY-1, source 'recipe')", () => {
  it("the source and its words, like bloc (lib/safety/view SOURCE_LABEL)", () => {
    expect([...CR_SOURCES]).toEqual(["chat", "post", "response", "market", "market_comment", "recipe", "recipe_comment"]);
    expect(CR_SOURCE_LABEL.recipe).toBe("מתכון של שכן");
  });
});

describe("COOK-1 recipe comments — reports on a comment reach the panel (bloc 1171, SQL 290, source 'recipe_comment')", () => {
  it("the source, its words like bloc (lib/safety/view SOURCE_LABEL), and a filter chip of its own", () => {
    expect(CR_SOURCE_LABEL.recipe_comment).toBe("תגובה על מתכון");
    // the list of sources is the one the panel validates against (z.enum) — a report on a comment can be hidden, restored, referred
    expect(code("src/lib/contentReports.ts")).toContain("const Source = z.enum(CR_SOURCES);");
    expect(code("src/components/contentReports/ContentReportsClient.tsx")).toContain("{CR_SOURCES.map((s) => <a key={s}");
  });
});
