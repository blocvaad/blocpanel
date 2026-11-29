// bloc LAUNCH-2 (שלב 11, החלטות 774–777) — הכללים של הפאנל, נעולים בקוד:
//   • אין פיילוט סגור (774): אין רשימת פיילוט; "בניינים חדשים" ליד "בניינים", לכל מי שרואה בניינים;
//   • המשוב (775): "משוב" עם מונה של החדשים; קריאה לכולם, ניהול ל-admin וסופר-אדמין; בלי user_id; פעמון → /feedback; ביומן;
//   • הלוח (776): הנתיב החתום של bloc ברשימה של callBloc, קריאה בלבד.
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { NAV_GROUPS, badgeCount } from "../nav";
import { can, permissionsFor } from "../permissions";
import { notificationLink } from "../committee";
import { AUDIT_LABELS } from "../auditLabels";
import { FEEDBACK_COLS } from "../feedback";

const ROOT = process.cwd();
const read = (rel: string) => readFileSync(join(ROOT, rel), "utf8");
function walk(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(join(ROOT, dir))) {
    const rel = `${dir}/${n}`;
    if (statSync(join(ROOT, rel)).isDirectory()) walk(rel, out);
    else if (/\.(ts|tsx)$/.test(n)) out.push(rel);
  }
  return out;
}
const item = (href: string) => NAV_GROUPS.flatMap((g) => g.items.map((i) => ({ ...i, group: g.title }))).find((i) => i.href === href);

describe("774 — no closed pilot", () => {
  it("no pilot list anywhere in the panel", () => {
    for (const f of walk("src")) if (!f.includes("__tests__")) expect(read(f), f).not.toMatch(/launch_pilot/);
  });
  it("'בניינים חדשים' next to 'בניינים', for whoever reads buildings", () => {
    const nb = item("/new-buildings")!;
    expect(nb).toMatchObject({ label: "בניינים חדשים", permission: "buildings.read", group: "בניינים ואנשים" });
    const group = NAV_GROUPS.find((g) => g.title === "בניינים ואנשים")!.items.map((i) => i.href);
    expect(group.indexOf("/new-buildings")).toBe(group.indexOf("/buildings") + 1);
  });
});

describe("775 — feedback", () => {
  it("'משוב' with the count of new feedback", () => {
    expect(item("/feedback")).toMatchObject({ label: "משוב", permission: "feedback.read", badge: "feedback" });
    expect(badgeCount("feedback", { companies: 1, links: 1, feedback: 3 })).toBe(3);
    expect(badgeCount("feedback", { companies: 1, links: 1, feedback: null })).toBeNull();
    expect(badgeCount("feedback", { companies: 1, links: 1 })).toBeNull();
    // the companies badge is unchanged
    expect(badgeCount("companies", { companies: 1, links: 2, feedback: 9 })).toBe(3);
  });
  it("everyone reads; admin and superadmin manage; a viewer does not", () => {
    for (const r of ["viewer", "admin", "superadmin"] as const) expect(can(r, "feedback.read")).toBe(true);
    expect(can("viewer", "feedback.manage")).toBe(false);
    expect(permissionsFor("admin")).toContain("feedback.manage");
    expect(permissionsFor("superadmin")).toContain("feedback.manage");
  });
  it("the panel never reads who sent it", () => {
    expect(FEEDBACK_COLS).not.toMatch(/user_id/);
    const route = read("src/app/api/feedback/route.ts").replace(/^\s*\/\/.*$/gm, "");
    expect(route).not.toMatch(/user_id/);
    expect(route).toContain('.select(FEEDBACK_COLS)');
  });
  it("review #4: every view is filtered and counted in the DB; the inbox asks the server for the view, and only the last answer lands", () => {
    const route = read("src/app/api/feedback/route.ts");
    expect(route).toContain('applyFilter(db.from("product_feedback").select(FEEDBACK_COLS), view)');
    expect(route).toContain("...FEEDBACK_FILTERS.map((f) => applyFilter(head(), f.key))");
    expect(route).not.toMatch(/matchesFilter|\.filter\(\(r\) => matchesFilter/);
    const inbox = read("src/components/ui/FeedbackInbox.tsx");
    expect(inbox).toContain("fetch(`/api/feedback?view=${view}&size=${n}`");
    expect(inbox).toContain("if (my !== seq.current) return;");
    expect(inbox).not.toContain("matchesFilter");
  });
  it("the bell opens the inbox; the changes are labeled in the log", () => {
    expect(notificationLink({ type: "product_feedback", entity_type: "product_feedback", entity_id: "f1" })).toBe("/feedback");
    expect(AUDIT_LABELS.feedback_status?.label).toBeTruthy();
    expect(AUDIT_LABELS.feedback_note?.label).toBeTruthy();
  });
  it("the sidebar has the two icons, and reads the feedback count", () => {
    const sb = read("src/components/layout/Sidebar.tsx");
    expect(sb).toMatch(/Sparkles, Star,\n\};/);
    expect(sb).toContain('feedback: typeof j.feedback === "number" ? j.feedback : null');
  });
});

describe("776 — the board", () => {
  it("the signed bloc path is one callBloc knows; the panel route only reads", () => {
    expect(read("src/lib/blocApi.ts")).toContain('| "/api/internal/new-buildings"');
    const route = read("src/app/api/new-buildings/route.ts");
    expect(route).toContain('callBloc("/api/internal/new-buildings", {}, { timeoutMs: BOARD_TIMEOUT_MS })');
    // review #5: bloc builds the board for up to 60 seconds — the panel waits for it accordingly
    expect(route).toContain("export const maxDuration = 60;");
    expect(route).toMatch(/const BOARD_TIMEOUT_MS = 55_000;/);
    expect(route).not.toMatch(/export async function (POST|PUT|PATCH|DELETE)/);
  });
});
