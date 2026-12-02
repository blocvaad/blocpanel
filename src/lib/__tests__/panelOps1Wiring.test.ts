// bloc PANEL-OPS-1 wiring (החלטות 917–925; ביקורת הפאנל #1–#19): הכללים החדשים של הפאנל, נעוצים בקוד.
//   • כל route חדש שומר הרשאה מפורשת (guard עם permission / role) — חוץ מקבלת ההזמנה, שהיא ציבורית עם הגבלת קצב;
//   • פעולות שמשנות (הארכת ניסיון, הזמנה) דורשות קוד אישור אחרי הבדיקה ולפני הכתיבה;
//   • יצירת מנהל עם סיסמה שנבחרה בשבילו — נמחקה; רק הזמנה בקישור חד-פעמי;
//   • middleware: רק /invite/<token>, /api/auth/invite ו-/robots.txt נפתחו (לא קידומת רחבה);
//   • כותרות אבטחה, בלי X-Powered-By, robots.txt חוסם, דף ההזמנה noindex;
//   • Sentry: בלי sendDefaultPii, בלי הקלטת מסך, וכל אירוע עובר ניקוי;
//   • מסך הכניסה בלי מייל ממולא מראש; יומן שנכשל — מנסים שוב ומתריעים;
//   • הפאנל לא כותב ל-buildings / trial_extensions / system_banners — רק דרך bloc.
import { describe, it, expect } from "vitest";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.cwd();
const SRC = join(ROOT, "src");
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
function files(d: string, out: string[] = []): string[] {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) { if (n !== "__tests__" && n !== "node_modules" && !n.startsWith(".")) files(p, out); }
    else if (/\.(ts|tsx)$/.test(n) && !/\.test\.(ts|tsx)$/.test(n) && n !== "credentials.ts" && !n.startsWith(".__mt")) out.push(p);
  }
  return out;
}
/** the code without comments (a comment may tell the story of what was removed) */
const code = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
const ALL = files(SRC).map((f) => ({ f: relative(ROOT, f), src: readFileSync(f, "utf8") }));

describe("routes: an explicit permission on each new route; step-up before what changes", () => {
  const GUARDED: Array<[string, string[]]> = [
    ["src/app/api/search/route.ts", ['guard({ permission: "search.read" })']],
    ["src/app/api/staff-notes/route.ts", ['guard({ permission: "staff_notes.manage" })']],
    ["src/app/api/system-banner/route.ts", ['guard({ permission: "banner.read" })', 'guard({ permission: "banner.manage" })']],
    ["src/app/api/buildings/[id]/trial/route.ts", ['guard({ permission: "trial.extend" })']],
    ["src/app/api/settings/invites/route.ts", ['guard({ role: "superadmin" })']],
    ["src/app/api/logs/export/route.ts", ['guard({ permission: "audit.read" })']],
  ];
  it.each(GUARDED)("%s", (p: string, needles: string[]) => {
    const s = read(p);
    for (const n of needles) expect([p, s.includes(n)]).toEqual([p, true]);
  });
  it("trial and invite creation: parse → step-up → write (the code never comes before the body check, the write never before the code)", () => {
    for (const p of ["src/app/api/buildings/[id]/trial/route.ts"]) {
      const s = read(p);
      const parse = s.indexOf("parseBody(req"), su = s.indexOf("requireStepUp(session, req)"), bloc = s.indexOf("callBloc(");
      expect([p, parse > 0 && parse < su && su < bloc]).toEqual([p, true]);
    }
    const inv = read("src/app/api/settings/invites/route.ts");
    const post = inv.slice(inv.indexOf("export async function POST"));
    expect(post.indexOf("requireStepUp(")).toBeGreaterThan(0);
    expect(post.indexOf("requireStepUp(")).toBeLessThan(post.indexOf('.from("panel_admin_invites")'));
  });
  it("accepting an invite is public but rate limited, and stores only bcrypt", () => {
    const s = read("src/app/api/auth/invite/route.ts");
    expect(s).not.toContain("guard(");
    expect(s).toContain("loginRatelimit.limit(`invite:${");
    expect(s).toContain("bcrypt.hash(");
    expect(s).toContain("inviteHash(");
  });
  it("the pages: the log for audit.read, the banner page for banner.read", () => {
    expect(read("src/app/(panel)/logs/page.tsx")).toContain('requirePageSession("audit.read")');
    expect(read("src/app/(panel)/system-banner/page.tsx")).toContain('requirePageSession("banner.read")');
  });
});

describe("a staff account only by invite (#9)", () => {
  it("create-admin (a password chosen for someone else) is gone, and nothing calls it", () => {
    expect(existsSync(join(SRC, "app/api/settings/create-admin/route.ts"))).toBe(false);
    expect(existsSync(join(SRC, "components/ui/CreateAdminForm.tsx"))).toBe(false);
    for (const { f, src } of ALL) { const c = code(src); expect([f, c.includes("create-admin") || c.includes("CreateAdminForm") || c.includes("adminCreateSchema")]).toEqual([f, false]); }
  });
  it("an invite cannot make a superadmin; the link is shown once and only its hash is kept", () => {
    const v = read("src/lib/validation.ts");
    const inv = v.slice(v.indexOf("inviteCreateSchema"), v.indexOf("inviteCreateSchema") + 400);
    expect(inv).toContain('role: z.enum(["admin", "support", "viewer"]');
    const r = read("src/app/api/settings/invites/route.ts");
    expect(r).toContain("const { token, hash } = newInviteToken();");
    expect(r).toContain("token_hash: hash,");
    expect(r).not.toMatch(/token_hash: token\b|token: token\b/);
    expect(read("src/lib/invites.ts")).toContain('createHash("sha256").update(`blocpanel/invite/v1|${token}`)');
  });
});

describe("what is open without a session, and the headers (#13, #14)", () => {
  it("middleware opens exactly /invite/<token>, /api/auth/invite and /robots.txt", () => {
    const s = read("src/middleware.ts");
    expect(s).toContain('pathname.startsWith("/invite/")');
    expect(s).toContain('pathname === "/api/auth/invite"');
    expect(s).toContain('pathname === "/robots.txt"');
    expect(s).not.toMatch(/startsWith\("\/api\/auth\/"\)|startsWith\("\/invite"\)\s*\|\|/);
  });
  it("security headers on every path, no X-Powered-By; robots.txt blocks; the invite page is noindex", () => {
    const c = read("next.config.ts");
    // Next 16 compiles next.config.ts and loads it as native ESM: a local import ("./src/...", no extension) is not found, and the phone
    // build stopped on it (02/12). So the config imports packages only, and the headers are defined in it.
    expect(c).not.toMatch(/from\s+["']\.{1,2}\//);
    expect(c).not.toMatch(/require\(\s*["']\.{1,2}\//);
    expect(c).toContain("const SECURITY_HEADERS: Array<{ key: string; value: string }> = [");
    expect(existsSync(join(SRC, "lib/securityHeaders.ts"))).toBe(false);
    expect(c).toContain("poweredByHeader: false");
    expect(c).toContain('source: "/:path*", headers: SECURITY_HEADERS');
    expect(read("public/robots.txt")).toMatch(/User-agent: \*\s+Disallow: \//);
    expect(read("src/app/invite/[token]/page.tsx")).toContain("robots: { index: false, follow: false }");
  });
});

describe("Sentry without personal data (#16)", () => {
  it.each(["sentry.client.config.ts", "sentry.server.config.ts", "sentry.edge.config.ts", "src/instrumentation-client.ts"])("%s", (p: string) => {
    const s = code(read(p));
    expect(s).toContain("sendDefaultPii: false");
    expect(s).toContain("beforeSend: scrubEvent");
    expect(s).toContain("beforeSendTransaction: scrubEvent");
    expect(s).toContain("beforeBreadcrumb: scrubBreadcrumb");
    expect(s).not.toMatch(/replayIntegration|replaysSessionSampleRate|replaysOnErrorSampleRate/);
    expect(s).not.toContain("sendDefaultPii: true");
  });
});

describe("small things with a big effect", () => {
  it("the login screen has no email filled in for whoever opens it (#12)", () => {
    const s = read("src/app/login/page.tsx");
    expect(s).toMatch(/const \[email, setEmail\]\s*=\s*useState\(""\)/);
    expect(s).toContain('autoComplete="username"');
  });
  it("a failed audit write is retried, then reported (Sentry + the staff bell) — never silent (#17)", () => {
    const s = read("src/lib/auth.ts");
    expect(s).toContain("for (let attempt = 0; attempt < 2; attempt++)");
    expect(s).toContain("await reportAuditFailure(action, entityType)");
    expect(s).toContain('tags: { panel_audit: "failed"');
    expect(s).toContain('.from("panel_notifications").insert(');
  });
  it("the panel never writes buildings / trial_extensions / system_banners itself — bloc does", () => {
    for (const { f, src } of ALL) {
      for (const t of ["trial_extensions", "system_banners"]) {
        const i = src.indexOf(`.from("${t}")`);
        if (i < 0) continue;
        const stmt = src.slice(i, src.indexOf(";", i));
        expect([f, t, /\.(insert|update|upsert|delete)\(/.test(stmt)]).toEqual([f, t, false]);
      }
    }
    for (const p of ["src/app/api/buildings/[id]/trial/route.ts", "src/app/api/system-banner/route.ts"]) {
      expect([p, read(p).includes("adminClient")]).toEqual([p, false]);
    }
    expect(read("src/lib/blocApi.ts")).toContain('"/api/internal/trial-extend"');
    expect(read("src/lib/blocApi.ts")).toContain('"/api/internal/system-banner"');
  });
  it("staff notes: the log keeps the length, never the text", () => {
    const s = read("src/app/api/staff-notes/route.ts");
    const audit = s.slice(s.indexOf('"STAFF_NOTE_ADDED"') - 80, s.indexOf('"STAFF_NOTE_ADDED"') + 200);
    expect(audit).toContain("length:");
    expect(audit).not.toMatch(/body:\s*(body|note|parsed)/);
  });
});
