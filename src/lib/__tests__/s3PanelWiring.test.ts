// bloc SUPPLIER-3 (SQL 275; החלטות 903–904) — הכללים של חבילת הפאנל, נעוצים:
//   • הבקשות לבדיקת ביקורת — מנהל וסופר-אדמין בלבד (אותה הרשאה כמו הדיווחים על תוכן); רק דרך bloc החתום (אין קריאה למסד, אין
//     panel-db); הדף מעטפת — הנתונים מ-/api (no-store), לא בתוך ה-HTML שה-service worker שומר.
//   • הפעמון: בקשה (entity_type 'review_report') מקשרת לתור, ורק למי שרואה אותו; התפריט; התוויות ביומן.
import { describe, it, expect, vi } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
vi.mock("@/lib/supabase", () => ({ adminClient: { from: () => { throw new Error("no direct db"); } } }));
vi.mock("@/lib/auth", () => ({ auditLog: vi.fn(async () => {}) }));
import { can } from "../permissions";
import { NAV_GROUPS, pageTitle } from "../nav";
import { notificationLink } from "../committee";
import { AUDIT_LABELS } from "../auditLabels";
import { reportRowsFilter } from "../dmReports";
import { loadReviewReports } from "../reviewReportsServer";
import { rrFilterOf } from "../reviewReports";

const ROOT = process.cwd();
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const walk = (d: string): string[] => readdirSync(d).flatMap((n: string) => { const p = join(d, n); return statSync(p).isDirectory() ? (n === "__tests__" ? [] : walk(p)) : /\.(ts|tsx)$/.test(n) ? [p] : []; });
const RR_FILES = ["src/lib/reviewReports.ts", "src/lib/reviewReportsServer.ts", "src/components/reviewReports/ReviewReportsClient.tsx", "src/app/(panel)/review-reports/page.tsx", "src/app/api/review-reports/route.ts"];
const ADMIN = { id: "44444444-4444-4444-8444-444444444444", email: "tal@bloc.co.il", full_name: "טל", role: "admin" as const };

describe("SUPPLIER-3 — review check requests in the panel: who", () => {
  it("admin and super admin (content_reports.*); the menu entry carries the permission; the page asks for it", () => {
    for (const p of ["content_reports.read", "content_reports.manage"] as const) expect([can("viewer", p), can("admin", p), can("superadmin", p)]).toEqual([false, true, true]);
    expect(NAV_GROUPS.flatMap((g) => g.items).find((i) => i.href === "/review-reports")).toMatchObject({ permission: "content_reports.read", icon: "Star", label: "ביקורות על ספקים" });
    expect(pageTitle("/review-reports")).toBe("ביקורות על ספקים");
    expect(read("src/app/(panel)/review-reports/page.tsx")).toContain('requirePageSession("content_reports.read")');
    expect(read("src/app/(panel)/review-reports/page.tsx")).toContain('can(session.role, "content_reports.manage")');
  });
  it("the route: the queue with read, the decisions with manage — checked before anything", () => {
    const r = read("src/app/api/review-reports/route.ts");
    expect(r.indexOf('guard({ permission: "content_reports.read" })')).toBeLessThan(r.indexOf("loadReviewReports("));
    expect(r.indexOf('guard({ permission: "content_reports.manage" })')).toBeLessThan(r.indexOf("parseBody(req, rrActionSchema)"));
  });
});

describe("SUPPLIER-3 — only through the signed bloc", () => {
  it("no direct database, no panel-db; the signed path only from the route and its server lib", () => {
    for (const f of RR_FILES) expect([f, /adminClient|@\/lib\/supabase|panelDb|panel-db/.test(read(f))]).toEqual([f, false]);
    const reach = walk(join(ROOT, "src")).filter((f) => readFileSync(f, "utf8").includes('"/api/internal/review-reports"')).map((f) => f.slice(ROOT.length + 1)).sort();
    expect(reach).toEqual(["src/app/api/review-reports/route.ts", "src/lib/blocApi.ts", "src/lib/reviewReportsServer.ts"]);
  });
  it("the page is a shell: the data comes from /api (no-store)", () => {
    expect(read("src/app/(panel)/review-reports/page.tsx")).not.toContain("loadReviewReports");
    const client = read("src/components/reviewReports/ReviewReportsClient.tsx");
    expect(client).toContain('cache: "no-store"');
    expect(client).toContain('fetch("/api/review-reports", { method: "POST"');
  });
});

describe("SUPPLIER-3 — the bell, the log", () => {
  it("a request links to the queue; a role without content_reports.read does not get it", () => {
    expect(notificationLink({ type: "review_report", entity_type: "review_report", entity_id: "d0000000-0000-4000-8000-000000000001" })).toBe("/review-reports");
    expect(reportRowsFilter(true, false)).toContain("entity_type.neq.review_report");
    expect(reportRowsFilter(false, false)).toContain("entity_type.neq.review_report");
    expect(reportRowsFilter(false, true)).not.toContain("review_report");
    expect(read("src/lib/notifications.ts")).toContain('review_report: { platform: "suppliers", icon: "StarReview"');   // panel 66: the center
  });
  it("the panel log names the two decisions in Hebrew", () => {
    for (const a of ["REVIEW_REPORT_HIDE", "REVIEW_REPORT_KEEP"]) expect(AUDIT_LABELS[a]?.label).toMatch(/^[א-ת]/);
  });
});

describe("SUPPLIER-3 — lib/reviewReportsServer", () => {
  it("the queue: the signed route with the staff member and the filter; missing; a failure is the sentence, never an empty queue", async () => {
    const calls: Array<{ path: string; payload: Record<string, unknown> }> = [];
    const caller = (answer: unknown) => (async (path: string, payload: Record<string, unknown>) => { calls.push({ path, payload }); return answer; }) as never;
    const r = await loadReviewReports(ADMIN, rrFilterOf({ status: "closed" }), caller({ ok: true, status: 200, data: { ok: true, items: [], open_total: 0, truncated: false } }));
    expect(calls).toEqual([{ path: "/api/internal/review-reports", payload: { actor: { id: ADMIN.id, email: ADMIN.email, role: "admin" }, action: "list", status: "closed" } }]);
    expect(r).toEqual({ state: "ok", items: [], openTotal: 0, truncated: false });
    expect(await loadReviewReports(ADMIN, rrFilterOf({}), caller({ ok: false, status: 503, code: "sql_missing", error: "x" }))).toEqual({ state: "missing" });
    expect(await loadReviewReports(ADMIN, rrFilterOf({}), caller({ ok: false, status: 403, code: "forbidden", error: "x" }))).toEqual({ state: "error", message: "אין הרשאה לבקשות לבדיקת ביקורת." });
    expect((await loadReviewReports(ADMIN, rrFilterOf({}), caller({ ok: true, status: 200, data: { items: [] } }))).state).toBe("error");
  });
});

describe("SUPPLIER-3 — our stars (the owner, 02/12)", () => {
  it("the review page draws the bloc stars (RrStars), not a ★ / ☆ string and not a yellow star; the snapshot goes through RrSnapshot", () => {
    const src = read("src/components/reviewReports/ReviewReportsClient.tsx");
    expect(src).toMatch(/export function RrStars\(/);
    expect(src).toContain('fill="#2563EB"');
    expect(src).not.toMatch(/"★"\.repeat|"☆"/);
    expect(src).not.toMatch(/#F5B301|#D97706/i);
    expect(src).toContain("<RrSnapshot text={i.snapshot}/>");
    expect(src).toContain("<RrStars n={i.review.rating}/>");
  });
});
