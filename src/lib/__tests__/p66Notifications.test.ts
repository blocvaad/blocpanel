// panel 66 (הבעלים 12/12 21:46): מרכז ההתראות מכל הפלטפורמות. הלוגיקה בלי React: התורים (מונה שלא נטען — null ונאמר בשמו,
// לא 0), הסוג והפלטפורמה של כל התראה, ימים בשעון ישראל (לא "עכשיו פחות 24 שעות"), המשפט של הראש, וקישור שנפתח רק בתוך הפאנל.
import { describe, it, expect } from "vitest";
import {
  BUCKET_LABEL, EVENT_KIND, NOTIF_KIND, PLATFORM_LABEL, buildQueues, centerHeadline, dayBucket, eventKind, ilDayKey, internalHref, kindOf, openQueues,
} from "@/lib/notifications";

const LIVE = { pending_approvals: 2, open_tickets: 0, pending_reports: null, supplier_queue: 1 };
const NAV = { companies: 1, links: 0, leads: 0, feedback: 3 };

describe("the queues of every platform", () => {
  it("every counter becomes a queue with its platform and screen; zero stays a queue, but only non-zero ones are open", () => {
    const qs = buildQueues({ live: LIVE, nav: NAV, money: 2 });
    expect(qs.map((q) => q.key)).toEqual(["tenants", "tickets", "feedback", "companies", "links", "leads", "suppliers", "reports", "money"]);
    const by = Object.fromEntries(qs.map((q) => [q.key, q]));
    expect(by.tenants).toMatchObject({ count: 2, href: "/tenants", platform: "tenants" });
    expect(by.suppliers).toMatchObject({ count: 1, href: "/suppliers", platform: "suppliers" });
    expect(by.companies).toMatchObject({ count: 1, href: "/management-companies", platform: "companies" });
    expect(by.links.href).toBe("/management-companies#links");
    expect(by.money).toMatchObject({ count: 2, href: "/money", platform: "money" });
    expect(by.reports).toMatchObject({ count: null, href: "/debt", platform: "money" });
    const { open, missing, waiting } = openQueues(qs);
    expect(open.map((q) => q.key)).toEqual(["tenants", "feedback", "companies", "suppliers", "money"]);
    expect(waiting).toBe(2 + 3 + 1 + 1 + 2);
    // a counter that did not load is said by name, never counted as zero
    expect(missing).toEqual(["דיווחי תשלום ממתינים לוועד"]);
  });

  it("a read that failed whole (null) makes all of its counters unknown; a read that is not part of the call (undefined) shows nothing", () => {
    const failed = buildQueues({ live: null, nav: null, money: null });
    expect(failed).toHaveLength(9);
    expect(failed.every((q) => q.count === null)).toBe(true);
    expect(openQueues(failed).missing).toHaveLength(9);
    expect(openQueues(failed).waiting).toBe(0);
    // no money permission: the money check is not part of the read, so no queue (and nothing "missing")
    const noMoney = buildQueues({ live: LIVE, nav: NAV, money: undefined });
    expect(noMoney.map((q) => q.key)).not.toContain("money");
    expect(buildQueues({})).toEqual([]);
    // the menu counters the route did not send (older route): no queue for them, not "missing"
    const partNav = buildQueues({ nav: { companies: 4, links: null } });
    expect(partNav.map((q) => [q.key, q.count])).toEqual([["companies", 4], ["links", null]]);
  });
});

describe("the kind of every notification", () => {
  it("each saved kind has a platform, a topic icon and a label; unknown kinds are a system notification", () => {
    expect(kindOf("dm_report")).toMatchObject({ platform: "tenants", icon: "ChatLock", urgent: true });
    expect(kindOf("review_report")).toMatchObject({ platform: "suppliers", icon: "StarReview" });
    expect(kindOf("payment")).toMatchObject({ platform: "money", icon: "CreditCard" });
    expect(kindOf("committee_recurring_not_stopped")).toMatchObject({ platform: "money", urgent: true });
    for (const t of ["", null, undefined, "something_new"]) expect(kindOf(t)).toEqual({ platform: "system", icon: "Bell", label: "התראה" });
    for (const k of Object.values(NOTIF_KIND)) expect(PLATFORM_LABEL[k.platform]).toBeTruthy();
    for (const k of Object.values(EVENT_KIND)) expect(PLATFORM_LABEL[k.platform]).toBeTruthy();
  });

  it("a type named like an Object.prototype member is not a kind (no inherited function as a kind)", () => {
    for (const t of ["constructor", "toString", "__proto__", "hasOwnProperty", "valueOf"]) {
      expect(kindOf(t)).toEqual({ platform: "system", icon: "Bell", label: "התראה" });
      expect(eventKind(t)).toBeUndefined();
    }
    expect(eventKind("urgent_ticket")).toMatchObject({ platform: "tenants", urgent: true });
    expect(eventKind("declined_payment")?.platform).toBe("money");
  });
});

describe("a notification link opens only inside the panel", () => {
  it("a panel path is kept; anything else is not followed", () => {
    for (const ok of ["/dm-reports/77777777-7777-4777-8777-777777777771", "/content-reports", "/money#m-billing", "/payments?q=x"]) expect(internalHref(ok)).toBe(ok);
    for (const bad of [null, undefined, "", "https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", "dm-reports", "/\t/evil.example", "/x\ny", " /money"]) {
      expect(internalHref(bad)).toBeNull();
    }
  });
});

describe("days on the Israel calendar", () => {
  // 12/12/2026 10:00 in Israel (winter, UTC+2) = 08:00Z
  const NOW = Date.parse("2026-12-12T08:00:00Z");
  it("today, yesterday, this week and older follow the calendar in Israel, not 'now minus 24 hours'", () => {
    expect(ilDayKey(NOW)).toBe("2026-12-12");
    // 00:30 Israel today = 22:30Z the day before: still today
    expect(dayBucket("2026-12-11T22:30:00Z", NOW)).toBe("today");
    // 23:30 Israel yesterday = 21:30Z: yesterday, though it is less than 24 hours ago
    expect(dayBucket("2026-12-11T21:30:00Z", NOW)).toBe("yesterday");
    // 00:01 Israel on 11/12 is yesterday; 23:59 Israel on 10/12 is already "this week"
    expect(dayBucket("2026-12-10T22:01:00Z", NOW)).toBe("yesterday");
    expect(dayBucket("2026-12-10T21:59:00Z", NOW)).toBe("week");
    expect(dayBucket("2026-12-06T12:00:00Z", NOW)).toBe("week");
    expect(dayBucket("2026-12-05T12:00:00Z", NOW)).toBe("older");
    // a clock a little ahead of the browser: still today; a broken date: older
    expect(dayBucket("2026-12-12T09:00:00Z", NOW)).toBe("today");
    // a server clock a little ahead across midnight (already tomorrow in Israel): still "today", never "this week"
    expect(dayBucket("2026-12-12T22:30:00Z", NOW)).toBe("today");
    expect(dayBucket("not a date", NOW)).toBe("older");
    expect(BUCKET_LABEL).toEqual({ today: "היום", yesterday: "אתמול", week: "השבוע", older: "קודם" });
  });

  it("across the summer-time change and a month boundary", () => {
    // 1/4/2026 09:00 Israel (summer, UTC+3) = 06:00Z; 23:30 on 31/3 Israel = 20:30Z
    const APR1 = Date.parse("2026-04-01T06:00:00Z");
    expect(dayBucket("2026-03-31T20:30:00Z", APR1)).toBe("yesterday");
    expect(dayBucket("2026-03-31T21:30:00Z", APR1)).toBe("today");
    expect(dayBucket("2026-03-26T12:00:00Z", APR1)).toBe("week");
    expect(dayBucket("2026-03-25T12:00:00Z", APR1)).toBe("older");
  });
});

describe("the headline of the center", () => {
  const Q = (open: number, missing = 0, loaded = true) => ({ open, missing, loaded });
  it("says how many are new and how many queues wait, in Hebrew grammar", () => {
    expect(centerHeadline(0, Q(0))).toEqual({ title: "אין התראות חדשות", sub: "שום תור לא מחכה לטיפול כרגע." });
    expect(centerHeadline(1, Q(1))).toEqual({ title: "התראה חדשה אחת", sub: "תור אחד מחכה לטיפול." });
    expect(centerHeadline(12, Q(3))).toEqual({ title: "12 התראות חדשות", sub: "3 תורים מחכים לטיפול." });
    expect(centerHeadline(1200, Q(2)).title).toBe("1,200 התראות חדשות");
  });

  it("never says 'nothing waits' while loading or when queues failed", () => {
    expect(centerHeadline(0, Q(0, 0, false)).sub).toBe("בודק מה מחכה לטיפול…");
    expect(centerHeadline(0, Q(0, 9)).sub).toBe("התורים לא נטענו כרגע, ולכן לא ידוע אם משהו מחכה.");
    expect(centerHeadline(0, Q(2, 1)).sub).toBe("2 תורים מחכים לטיפול. חלק מהתורים לא נטענו.");
    expect(centerHeadline(0, Q(1, 3)).sub).toBe("תור אחד מחכה לטיפול. חלק מהתורים לא נטענו.");
    for (const q of [Q(0, 0, false), Q(0, 1), Q(3, 2)]) expect(centerHeadline(0, q).sub).not.toContain("שום תור");
  });
});
