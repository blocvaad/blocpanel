// panel 66 (הבעלים 12/12 21:46): מרכז ההתראות במסך מלא, מכל הפלטפורמות — ברינדור לשרת עם הצורה שהקריאות מחזירות.
// וגם (21:43): לכל קטגוריה אייקון משלה בסגנון של bloc, בלי שתיים עם אותו ציור; כל שם אייקון שהלוגיקה מחזירה קיים בסט;
// והסט עצמו: מוסתר מקוראי מסך, בלי צבע קשיח (אפור או לבן מה-CSS), רשת 48 לנושאים ו-24 לגליפים.
import { describe, it, expect, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({ usePathname: () => "/overview", useRouter: () => ({ push: () => {}, replace: () => {} }) }));
vi.mock("@/hooks/usePoll", () => ({ usePoll: () => {} }));

import NotificationCenter, { NotificationCenterView, type Notif } from "../NotificationCenter";
import CategoryPills from "../CategoryPills";
import { ACTIVITY_KEY, TIMEOUT_MS, WARNING_MS, lastActivity, secondsLeft } from "../SessionTimeout";
import { readFileSync } from "fs";
import { join } from "path";
import { NAV_ICON, iconByName, navIcon } from "../navIcons";
import * as I from "@/components/icons";
import { NAV_GROUPS } from "@/lib/nav";
import { EVENT_KIND, NOTIF_KIND, buildQueues } from "@/lib/notifications";
import { MONEY_TILE_ICON } from "@/lib/money";
import { liveBucket, liveHeadline, liveRow } from "@/components/ui/LiveDashboard";
import { analyticsCsv } from "@/components/ui/AnalyticsExportBtn";
import type { LiveEvent } from "@/lib/liveEvents";

const NOW = Date.parse("2026-12-12T10:00:00Z"); // 12:00 in Israel
const NOTIFS: Notif[] = [
  { id: "n1", type: "dm_report", title: "דיווח חדש על שיחה פרטית", content: "איום או הפחדה", link: "/dm-reports/r1", is_read: false, created_at: "2026-12-12T09:00:00Z" },
  { id: "n2", type: "review_report", title: "בקשה לבדוק ביקורת", content: "", link: "/review-reports", is_read: false, created_at: "2026-12-11T09:00:00Z" },
  { id: "n3", type: "payment", title: "תשלום התקבל", content: "₪350", link: null, is_read: true, created_at: "2026-12-01T09:00:00Z" },
];
const EVENTS: LiveEvent[] = [
  { id: "e1", type: "urgent_ticket", message: "תקלה דחופה: המעלית תקועה (בניין לדוגמה 1)", at: "2026-12-12T09:58:00Z", href: "/tickets", kind: "תקלה דחופה", detail: "המעלית תקועה", place: "בניין לדוגמה 1" },
  { id: "e2", type: "new_tenant", message: "דיירת חדשה: יעל דוגמה (בניין לדוגמה 2)", at: "2026-12-12T08:00:00Z", href: "/tenants/u1", kind: "דייר חדש", detail: "יעל דוגמה", place: "בניין לדוגמה 2" },
];
const LOADED = {
  events: EVENTS, live: { pending_approvals: 2, open_tickets: 0, pending_reports: null, supplier_queue: 1 },
  nav: { companies: 1, links: 0, leads: 0, feedback: 3 }, money: 2 as number | null | undefined, at: NOW,
};
const noop = () => {};
const view = (p: Partial<Parameters<typeof NotificationCenterView>[0]> = {}) => renderToStaticMarkup(createElement(NotificationCenterView, {
  notifs: NOTIFS, loading: false, failed: false, extra: LOADED, extraLoading: false,
  onPick: noop, onGo: noop, onMarkAll: noop, onRefresh: noop, onClose: noop, now: NOW, ...p,
}));
const fact = (html: string, key: string) => html.match(new RegExp(`data-nc-fact="${key}"[^>]*><b[^>]*>([^<]*)</b>`))?.[1];
const all = (html: string, attr: string) => [...html.matchAll(new RegExp(`${attr}="([^"]*)"`, "g"))].map((m) => m[1]);

describe("the notification center", () => {
  it("one look at every platform: the headline, the facts, the open queues, the notifications by day and the last 24 hours", () => {
    const out = view();
    expect(out).toContain("data-nc-pulse");
    expect(out).toContain("2 התראות חדשות");
    expect(out).toContain("5 תורים מחכים לטיפול.");
    expect(fact(out, "unread")).toBe("2");
    expect(fact(out, "queues")).toBe("5");
    // urgent: the urgent ticket in the feed and the unread private-message report
    expect(fact(out, "urgent")).toBe("2");
    expect(fact(out, "events")).toBe("2");
    // the queues with something in them, each opening its screen; zero queues are not rows
    expect(all(out, "data-nc-queue")).toEqual(["tenants", "feedback", "companies", "suppliers", "money"]);
    // a counter that did not load is said by name, not shown as zero
    expect(out).toMatch(/data-nc-missing=""[^>]*>[^]*דיווחי תשלום ממתינים לוועד/);
    // the notifications, each with its topic icon, grouped by the Israel calendar day
    expect(all(out, "data-nc-notif")).toEqual(["dm_report", "review_report", "payment"]);
    expect(out).toContain('data-icon="ChatLock"');
    expect(out).toContain('data-icon="StarReview"');
    expect(out.indexOf(">היום<")).toBeLessThan(out.indexOf(">אתמול<"));
    expect(out.indexOf(">אתמול<")).toBeLessThan(out.indexOf(">קודם<"));
    // the last 24 hours, the urgent one tagged
    expect(all(out, "data-nc-event")).toEqual(["urgent_ticket", "new_tenant"]);
    expect(out).toContain("המעלית תקועה");
    expect(out).toContain(">דחוף<");
    // the filters: all, new, and only the platforms that have something
    expect(all(out, "data-seg")).toEqual(["all", "unread", "tenants", "companies", "suppliers", "money"]);
    expect(out).toContain("data-nc-markall");
    expect(out).toContain("סגירה");
  });

  it("without money permission there is no money queue; with nothing new there is no 'mark all'", () => {
    const out = view({ notifs: NOTIFS.map((n) => ({ ...n, is_read: true })), extra: { ...LOADED, money: undefined } });
    expect(all(out, "data-nc-queue")).not.toContain("money");
    expect(out).not.toContain("data-nc-markall");
    expect(out).toContain("אין התראות חדשות");
    expect(fact(out, "unread")).toBe("0");
  });

  it("while the queues load it says so, and unknown facts are a dash, not zero", () => {
    const out = view({ extra: { events: null, live: undefined, nav: undefined, money: undefined, at: null }, extraLoading: true });
    expect(out).toContain("בודק את התורים בכל הפלטפורמות…");
    expect(out).toContain("בודק מה מחכה לטיפול…");
    expect(out).not.toContain("שום תור");
    expect(out).toContain("טוען את הפעילות…");
    expect(fact(out, "queues")).toBe("—");
    expect(fact(out, "events")).toBe("—");
    expect(out).toContain("מרענן…");
  });

  it("a failed read is said: the activity and every queue that did not load, by name", () => {
    const out = view({ extra: { events: null, live: null, nav: null, money: null, at: NOW } });
    expect(out).toContain("הפעילות לא נטענה מ-bloc.");
    expect(out).toContain("התורים לא נטענו כרגע, ולכן לא ידוע אם משהו מחכה.");
    expect(fact(out, "queues")).toBe("—");
    expect(out).toContain("לא נטען כרגע:");
    for (const q of buildQueues({ live: null, nav: null, money: null })) expect(out).toContain(q.label);
    expect(out).not.toContain("שום תור לא מחכה לטיפול");
  });

  it("a quiet day: nothing waits and nothing happened, said in words", () => {
    const quiet = { events: [], live: { pending_approvals: 0, open_tickets: 0, pending_reports: 0, supplier_queue: 0 }, nav: { companies: 0, links: 0, leads: 0, feedback: 0 }, money: 0, at: NOW };
    const out = view({ notifs: [], extra: quiet });
    expect(out).toContain("שום תור לא מחכה לטיפול.");
    expect(out).toContain("לא היה כלום ב-24 השעות האחרונות.");
    expect(out).toContain("אין התראות");
    expect(all(out, "data-seg")).toEqual(["all", "unread"]);
  });

  it("wiring: a notification link opens only inside the panel; a read that left before 'read' cannot bring the dot back", () => {
    const src = (f: string) => readFileSync(join(process.cwd(), f), "utf8");
    const center = src("src/components/layout/NotificationCenter.tsx");
    expect(center).toContain("const href = internalHref(n.link);");
    expect(center).not.toMatch(/go\(n\.link\)/);
    const top = src("src/components/layout/TopBar.tsx");
    expect(top).toContain("if (my !== seq.current || my <= staleUpTo.current) return;");
    expect(top.match(/staleUpTo\.current = seq\.current;/g)).toHaveLength(2);
    expect(top).toContain('fetchWithTimeout("/api/notifications"');
  });

  it("opens as a full-screen dialog with a named close button", () => {
    const out = renderToStaticMarkup(createElement(NotificationCenter, {
      role: "viewer", notifs: NOTIFS, loading: false, failed: false, onPick: noop, onNavigate: noop, onMarkAll: noop, onRefreshNotifs: noop, onClose: noop,
    }));
    expect(out).toContain('role="dialog"');
    expect(out).toContain('aria-modal="true"');
    expect(out).toContain('aria-label="מרכז ההתראות"');
    expect(out).toContain('aria-label="סגירת ההתראות"');
    expect(out).toContain('class="nc"');
  });
});

describe("the live feed rows", () => {
  const base: LiveEvent = { id: "x", type: "new_ticket", message: "תקלה חדשה: נזילה (בניין לדוגמה 3)", at: "2026-12-12T09:00:00Z", href: "/tickets" };
  it("the detail is the title, the kind and the building below; a declined payment shows its amount at the end", () => {
    expect(liveRow(base)).toEqual({ title: base.message, meta: null, value: null });
    expect(liveRow({ ...base, kind: "תקלה חדשה", detail: "נזילה", place: "בניין לדוגמה 3" })).toEqual({ title: "נזילה", meta: "תקלה חדשה · בניין לדוגמה 3", value: null });
    expect(liveRow({ ...base, kind: "תקלה חדשה", detail: null, place: "בניין לדוגמה 3" })).toEqual({ title: "תקלה חדשה", meta: "בניין לדוגמה 3", value: null });
    expect(liveRow({ ...base, type: "declined_payment", kind: "סליקה נדחתה", detail: "₪350", place: "בניין לדוגמה 3" })).toEqual({ title: "סליקה נדחתה", meta: "בניין לדוגמה 3", value: "₪350" });
  });

  it("the time windows and the headline", () => {
    const at = (min: number) => new Date(NOW - min * 60_000).toISOString();
    expect([1, 4.9, 5, 59, 60, 300].map((m) => liveBucket(at(m), NOW))).toEqual([0, 0, 1, 1, 2, 2]);
    expect(liveBucket("not a date", NOW)).toBe(0);
    expect(liveHeadline([], null, true)).toBe("המסך החי לא נטען");
    expect(liveHeadline([], null, false)).toBe("טוען את מה שקורה עכשיו…");
    expect(liveHeadline([], "t", false)).toBe("שקט כרגע");
    // some sources did not load: not "quiet"
    expect(liveHeadline([], "t", false, true)).toBe("לא כל המקורות נטענו כרגע");
    expect(liveHeadline([base], "t", false, true)).toBe("אירוע אחד מהשעה האחרונה");
    expect(liveHeadline([base], "t", false)).toBe("אירוע אחד מהשעה האחרונה");
    expect(liveHeadline([base, base, base], "t", false)).toBe("3 אירועים מהשעה האחרונה");
    expect(liveHeadline([base, { ...base, type: "urgent_ticket" }], "t", false)).toBe("תקלה דחופה בפיד");
    expect(liveHeadline([{ ...base, type: "urgent_ticket" }, { ...base, type: "urgent_ticket" }], "t", false)).toBe("2 תקלות דחופות בפיד");
  });
});

describe("an icon for every topic, in bloc's style", () => {
  const draw = (C: (p: { size?: number }) => unknown) => renderToStaticMarkup(createElement(C as never, { size: 24 })).replace(/ data-icon="[^"]*"/, "");

  it("every category of the menu has its own icon, and no two categories share a drawing", () => {
    const hrefs = [...new Set(NAV_GROUPS.flatMap((g) => g.items.map((it) => it.href)))].sort();
    expect(Object.keys(NAV_ICON).sort()).toEqual(hrefs);
    const drawings = Object.values(NAV_ICON).map(draw);
    expect(new Set(drawings).size).toBe(drawings.length);
    expect(navIcon("/money")).toBe(I.ShieldShekel);
    expect(navIcon("/stories")).toBe(I.Story);
    for (const odd of [undefined, null, "", "/nope", "constructor", "toString", "__proto__"]) expect(navIcon(odd)).toBe(I.LayoutDashboard);
  });

  it("the overview pills (owner 12/12 22:33): each category with its personal icon, purple in the lavender circle as before", () => {
    const out = renderToStaticMarkup(createElement(CategoryPills, { role: "superadmin", skip: ["/overview"] }));
    const pills = [...out.matchAll(/data-category="([^"]+)"[^>]*>\s*<span class="icon-circle cat-ic"><svg[^>]*?data-icon="([^"]+)"/g)].map((m) => [m[1], m[2]]);
    const hrefs = [...new Set(NAV_GROUPS.flatMap((g) => g.items.map((it) => it.href)))].filter((h) => h !== "/overview");
    expect(pills.map(([h]) => h).sort()).toEqual([...hrefs].sort());
    for (const [href, icon] of pills) expect(icon, href).toBe(NAV_ICON[href].displayName);
    expect(new Set(pills.map(([, icon]) => icon)).size).toBe(pills.length);
    // the pills keep their shape; the icon is purple (not the gray of the screens) and two-toned
    const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
    const rule = css.slice(css.indexOf(".cat-pill .cat-ic {"), css.indexOf("}", css.indexOf(".cat-pill .cat-ic {")));
    expect(rule).toContain("--ic: var(--brand)");
    expect(rule).toMatch(/--ic-fill: #[0-9A-F]{6}/);
    expect(css).toContain("@media(min-width:769px) { [data-category-pills] { display:none; } }");
  });

  it("every icon name the logic hands out exists in the set", () => {
    const names = [
      ...Object.values(NOTIF_KIND).map((k) => k.icon), ...Object.values(EVENT_KIND).map((k) => k.icon),
      ...buildQueues({ live: null, nav: null, money: null }).map((q) => q.icon), ...Object.values(MONEY_TILE_ICON),
    ];
    const set = I as unknown as Record<string, unknown>;
    for (const n of names) expect(typeof set[n], n).toBe("function");
    expect(iconByName("Wrench")).toBe(I.Wrench);
    for (const odd of ["Nope", "constructor", "toString", "__proto__", ""]) expect(iconByName(odd)).toBe(I.Bell);
  });

  it("the set: hidden from screen readers, named, no hard-coded color, a 48 grid for topics and the thin 24 line for glyphs", () => {
    const entries = Object.entries(I).filter(([, v]) => typeof v === "function") as Array<[string, (p: object) => unknown]>;
    expect(entries.length).toBe(140);
    let duo = 0, glyph = 0;
    for (const [name, C] of entries) {
      const out = renderToStaticMarkup(createElement(C as never, { size: 20 }));
      expect(out, name).toContain('aria-hidden="true"');
      expect(out, name).toContain('focusable="false"');
      expect(out, name).toContain(`data-icon="${name}"`);
      expect(out, name).toContain('width="20"');
      expect(out, name).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgb\(/);
      if (out.includes('viewBox="0 0 48 48"')) {
        duo++;
        expect(out, name).toContain('class="ico"');
        expect(out, name).not.toMatch(/(?:fill|stroke)="(?!none")[^"]*"/);
      } else {
        glyph++;
        expect(out, name).toContain('viewBox="0 0 24 24"');
        expect(out, name).toContain('stroke="currentColor"');
        expect(out, name).toContain('stroke-width="1.5"');
      }
    }
    expect([duo, glyph]).toEqual([104, 36]);
    // one color tints every layer (a topic icon) or the line (a glyph)
    expect(renderToStaticMarkup(createElement(I.Wrench, { color: "var(--red)" }))).toContain("--icl:var(--red)");
    expect(renderToStaticMarkup(createElement(I.X, { color: "var(--red)" }))).toContain("color:var(--red)");
  });
});

describe("the analytics export file", () => {
  it("every cell is safe for Excel: a name with a comma or a quote keeps its column, a formula opens as text", () => {
    const csv = analyticsCsv({
      totalRevenue: 125000, totalDebt: 3400, collectionRate: 97, active: 12, suspended: 1, archived: 2, approvedTenants: 310, pendingTenants: 4,
      revenueByMonth: { "2026-11": 61000, "2026-12": 64000 },
      buildingStats: [
        { name: "=HYPERLINK(\"http://x\",\"y\")", tenant_count: 20, open_tickets: 1 },
        { name: "רחוב הדוגמה 5, תל אביב", tenant_count: 30, open_tickets: 0 },
        { name: "+972", tenant_count: 1, open_tickets: 0 },
        { name: "@SUM(A1)", tenant_count: 1, open_tickets: 0 },
        { name: "-2+3", tenant_count: 1, open_tickets: 0 },
      ],
    });
    expect(csv.startsWith("﻿")).toBe(true);
    const lines = csv.slice(1).trimEnd().split("\r\n");
    expect(lines).toContain(`"'=HYPERLINK(""http://x"",""y"")",20,1`);
    expect(lines).toContain(`"רחוב הדוגמה 5, תל אביב",30,0`);
    expect(lines).toContain("'+972,1,0");
    expect(lines).toContain("'@SUM(A1),1,0");
    expect(lines).toContain("'-2+3,1,0");
    expect(lines).toContain(`גבייה בבניינים כולל,"₪125,000"`);
    expect(lines).toContain("שיעור גבייה,97%");
    expect(lines).toContain(`2026-12,"₪64,000"`);
    // no line starts a formula
    for (const l of lines) expect(l).not.toMatch(/^[=+\-@]/);
  });
});

describe("the session timeout", () => {
  const T = 1_000_000_000_000;
  it("30 minutes without activity, a warning 5 minutes before; activity in another tab counts", () => {
    expect([TIMEOUT_MS, WARNING_MS, ACTIVITY_KEY]).toEqual([30 * 60_000, 5 * 60_000, "blocpanel.lastActivity"]);
    expect(lastActivity(T, () => String(T + 5000), T + 5000)).toBe(T + 5000);
    expect(lastActivity(T, () => String(T - 5000), T)).toBe(T);
    for (const bad of [() => null, () => "abc", () => { throw new Error("blocked"); }]) expect(lastActivity(T, bad, T)).toBe(T);
    // a stamp from the future (more than a minute) does not keep the panel open
    expect(lastActivity(T, () => String(T + 3_600_000), T)).toBe(T);
    expect(lastActivity(T, () => String(T + 30_000), T)).toBe(T + 30_000);
  });

  it("the countdown follows the clock and never goes below zero", () => {
    expect(secondsLeft(T, T)).toBe(1800);
    expect(secondsLeft(T, T + TIMEOUT_MS - 1500)).toBe(2);
    expect(secondsLeft(T, T + TIMEOUT_MS + 10_000)).toBe(0);
  });
});
