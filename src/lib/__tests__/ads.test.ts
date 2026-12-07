// פרסומות ממומנות (bloc ADS-1): מה הפאנל מציג ומחשב — מצב קמפיין, קצב מול היעד (כמו ad_next), שווי לפי
// החוזה, CTR, הדוח (מספרים מצטברים בלבד) וה-CSV למפרסם, זיהוי תמונה לפי הבייטים, ושגיאות ה-DB בעברית.
import { describe, it, expect } from "vitest";
import {
  campaignPhase, pacing, contractValue, ctrPct, fmtCtr, fmtIls, fmtRange, fmtDays, fmtHours, parseReport, reportCsv,
  reportFileName, sniffImage, adsSqlMissing, adsDbMessage, ilMidnightMs, ADS_SQL_MISSING, DEFAULT_PLANS, PLAN_LABEL,
  audienceSummary, screensWarning, liveNow, ilNowParts, SCREEN_IN,
} from "../ads";
import { ilDateText, reachFrozenText, reachValueText, REACH_UPPER_BOUND_TEXT, AD_LOCKED_TEXT } from "../ads";
import { can } from "../permissions";
import { NAV_GROUPS } from "../nav";

const camp = (o: Record<string, unknown> = {}) => ({ status: "active", starts_on: "2026-10-01", ends_on: "2026-10-30", goal_views: null, ...o }) as any;
const con = (o: Record<string, unknown> = {}) => ({ status: "active", starts_on: "2026-09-01", ends_on: "2026-12-31", ...o }) as any;

describe("campaignPhase — what the manager sees", () => {
  const today = "2026-10-13";
  it("running, scheduled, ended, paused, draft", () => {
    expect(campaignPhase(camp(), con(), 0, today)).toEqual({ phase: "running", label: "פעיל", tone: "ok" });
    expect(campaignPhase(camp({ starts_on: "2026-10-20" }), con(), 0, today).label).toBe("מתוזמן");
    expect(campaignPhase(camp(), con({ starts_on: "2026-10-15" }), 0, today).label).toBe("מתוזמן");
    expect(campaignPhase(camp({ ends_on: "2026-10-12" }), con(), 0, today).label).toBe("הסתיים");
    expect(campaignPhase(camp({ ends_on: "2026-10-13" }), con(), 0, today).label).toBe("פעיל");
    expect(campaignPhase(camp({ status: "paused" }), con(), 0, today)).toMatchObject({ phase: "paused", tone: "wait" });
    expect(campaignPhase(camp({ status: "draft" }), con(), 0, today)).toMatchObject({ phase: "draft", label: "טיוטה" });
    expect(campaignPhase(camp({ status: "ended" }), con(), 0, today).label).toBe("הסתיים");
  });
  it("the goal reached; a contract that is not active (or over) blocks", () => {
    expect(campaignPhase(camp({ goal_views: 100 }), con(), 100, today)).toMatchObject({ phase: "goal", label: "היעד הושג" });
    expect(campaignPhase(camp({ goal_views: 100 }), con(), 99, today).phase).toBe("running");
    expect(campaignPhase(camp(), con({ status: "draft" }), 0, today)).toMatchObject({ phase: "blocked", label: "החוזה לא פעיל", tone: "danger" });
    expect(campaignPhase(camp(), con({ status: "cancelled" }), 0, today).phase).toBe("blocked");
    expect(campaignPhase(camp(), null, 0, today).phase).toBe("blocked");
    expect(campaignPhase(camp(), con({ ends_on: "2026-10-12" }), 0, today).label).toBe("החוזה הסתיים");
  });
});

describe("pacing — the same even spread as ad_next", () => {
  it("Israel midnight, summer and winter", () => {
    expect(new Date(ilMidnightMs("2026-10-13")).toISOString()).toBe("2026-10-12T21:00:00.000Z");
    expect(new Date(ilMidnightMs("2026-12-01")).toISOString()).toBe("2026-11-30T22:00:00.000Z");
  });
  it("expected so far; behind / on track / ahead", () => {
    // נובמבר — בלי מעבר שעון באמצע (הקצב לפי שעון הקיר, כמו ב-SQL: ביום המעבר יש שעה יותר / פחות)
    const c = camp({ starts_on: "2026-11-01", ends_on: "2026-11-30", goal_views: 3000 });
    const mid = ilMidnightMs("2026-11-16"); // 15 of 30 days
    expect(pacing(c, 1500, mid)).toMatchObject({ expected: 1500, state: "on_track", label: "בקצב" });
    expect(pacing(c, 1000, mid)).toMatchObject({ state: "behind", label: "מפגר אחרי הקצב" });
    expect(pacing(c, 2000, mid)).toMatchObject({ state: "ahead" });
    expect(pacing(c, 0, ilMidnightMs("2026-10-20")).label).toBe("עוד לא התחיל");
    expect(pacing(camp({ goal_views: null }), 10).state).toBe("none");
  });
});

describe("money and rates", () => {
  it("value by the contract's model", () => {
    expect(contractValue("cpm", 50, { views: 12_345, clicks: 10 })).toBe(617.25);
    expect(contractValue("cpc", 2.5, { views: 1000, clicks: 33 })).toBe(82.5);
    expect(contractValue("flat", 4000, { views: 0, clicks: 0 })).toBe(4000);
  });
  it("CTR — none without views", () => {
    expect(ctrPct(1000, 25)).toBe(2.5);
    expect(ctrPct(0, 0)).toBeNull();
    expect(fmtCtr(0, 0)).toBe("—");
    expect(fmtCtr(3, 1)).toMatch(/^33\.3%$/);
  });
  it("formatting", () => {
    expect(fmtIls(1234.5)).toBe("₪1,234.50");
    expect(fmtIls(4000)).toBe("₪4,000");
    expect(fmtRange("2026-10-13", "2026-10-31")).toBe("13.10–31.10.2026");
    expect(fmtRange("2026-12-20", "2027-01-10")).toBe("20.12.2026–10.1.2027");
    expect(fmtDays([0, 1, 2, 3, 4, 5, 6])).toBe("כל הימים");
    expect(fmtDays([4, 0, 1, 2, 3])).toBe("ראשון עד חמישי");
    expect(fmtDays([5, 6])).toBe("ו׳, ש׳");
    expect(fmtHours(0, 24)).toBe("כל השעות");
    expect(fmtHours(8, 22)).toBe("08:00–22:00");
  });
  it("the default audience is decision 74's: trial and Core", () => {
    expect(DEFAULT_PLANS).toEqual(["free", "building"]);
    expect(PLAN_LABEL.building).toBe("Core");
  });
});

describe("the report — aggregates only", () => {
  const raw = {
    totals: { serves: 120, views: 100, clicks: 4, closes: 80, reach: 70 },
    days: [{ day: "2026-10-12", serves: 60, views: 50, clicks: 2, closes: 40, reach: 40 }, { day: "bad", views: 9 }],
    creatives: [{ creative_id: "c1", serves: 70, views: 60, clicks: 3, closes: 50 }],
    screens: [{ screen: "home", views: 90, clicks: 4 }, { screen: "payments", views: 1, clicks: 0 }],
    cities: [{ city: "תל אביב", views: 80, clicks: 3 }, { city: null, views: 20, clicks: 1 }],
  };
  it("parses numbers, drops what does not belong", () => {
    const r = parseReport(raw);
    expect(r.totals).toEqual({ serves: 120, views: 100, clicks: 4, closes: 80, reach: 70, copies: 0 });   // ADS-2ב1: copies — 0 before SQL 232
    expect(r.days).toHaveLength(1);
    expect(r.screens.map((s) => s.screen)).toEqual(["home"]);
    expect(r.cities[1].city).toBeNull();
    expect(parseReport(null).totals).toEqual({ serves: 0, views: 0, clicks: 0, closes: 0, reach: 0, copies: 0 });
  });
  it("CSV for the advertiser: BOM, every section, no user or building fields, formulas neutralised", () => {
    const csv = reportCsv({ advertiser: "=פיצה", campaign: "סתיו", starts_on: "2026-10-01", ends_on: "2026-10-30", creatives: { c1: "פיצה ב-49" } }, parseReport(raw));
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    for (const part of ["מפרסם", "קמפיין", "תקופה", "חשיפות", "אנשים שונים", "הקלקות", "CTR", "2026-10-12", "פיצה ב-49", "מסך הבית", "תל אביב", "לא ידוע"])
      expect(csv).toContain(part);
    expect(csv).toContain("'=פיצה");
    // סה"כ: חשיפות (לא הגשות), אנשים שונים, הקלקות, CTR, סגירות
    expect(csv).toContain("\r\n,100,70,4,4%,80\r\n");
    expect(csv).toContain("\r\n2026-10-12,50,40,2,4%,40\r\n");
    expect(csv).not.toMatch(/user_id|building_id|serve_id|@/);
  });
  it("a safe file name", () => {
    expect(reportFileName("פיצה / סתיו 2026!", "2026-10-13")).toBe("bloc-ad-report-פיצה-סתיו-2026-2026-10-13.csv");
    expect(reportFileName("///", "2026-10-13")).toBe("bloc-ad-report-campaign-2026-10-13.csv");
  });
});

describe("images by their bytes", () => {
  it("JPEG, PNG, WebP — anything else is refused", () => {
    expect(sniffImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toEqual({ ext: "jpg", type: "image/jpeg" });
    expect(sniffImage(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toEqual({ ext: "png", type: "image/png" });
    expect(sniffImage(new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50]))).toEqual({ ext: "webp", type: "image/webp" });
    expect(sniffImage(new Uint8Array([0x47, 0x49, 0x46, 0x38]))).toBeNull(); // GIF
    expect(sniffImage(new Uint8Array([0xff, 0xd8, 0x00, 0xe0]))).toBeNull(); // לא JPEG (שני בייטים בלבד מתאימים)
    expect(sniffImage(new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x58, 0x45, 0x42, 0x50]))).toBeNull(); // RIFF....XEBP
    expect(sniffImage(new TextEncoder().encode("<svg xmlns"))).toBeNull();
    expect(sniffImage(new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x41, 0x56, 0x49, 0x20]))).toBeNull(); // AVI
    expect(sniffImage(new Uint8Array([]))).toBeNull();
  });
});

describe("database errors in Hebrew", () => {
  it("SQL 175 missing", () => {
    for (const e of [{ code: "42P01" }, { code: "PGRST205" }, { code: "PGRST202" }, { code: "42883" }, { message: 'relation "public.ad_campaigns" does not exist' }])
      expect(adsSqlMissing(e)).toBe(true);
    expect(adsSqlMissing({ code: "23503" })).toBe(false);
    expect(adsSqlMissing(null)).toBe(false);
    expect(adsDbMessage({ code: "42P01" }, "x")).toBe(ADS_SQL_MISSING);
  });
  it("history is kept: locked contract / campaign / creative, and what has history is not deleted", () => {
    expect(adsDbMessage({ code: "P0001", message: "AD_CONTRACT_LOCKED" }, "x")).toContain("חוזה חדש");
    expect(adsDbMessage({ code: "P0001", message: "AD_CAMPAIGN_LOCKED" }, "x")).toContain("נשאר בחוזה שלו");
    expect(adsDbMessage({ code: "P0001", message: "AD_CREATIVE_LOCKED" }, "x")).toContain("פרסומת חדשה");
    expect(adsDbMessage({ code: "23503" }, "x")).toContain("אי אפשר למחוק");
    expect(adsDbMessage({ code: "23514" }, "x")).toContain("לא תקין");
    expect(adsDbMessage({ code: "XX000" }, "נכשל")).toBe("נכשל");
  });
});

describe("access", () => {
  it("everyone reads ads; admins and superadmins manage them", () => {
    expect(can("viewer", "ads.read")).toBe(true);
    expect(can("viewer", "ads.manage")).toBe(false);
    expect(can("admin", "ads.manage")).toBe(true);
    expect(can("superadmin", "ads.manage")).toBe(true);
  });
  it("in the navigation, under communication, by ads.read", () => {
    const g = NAV_GROUPS.find((x) => x.items.some((i) => i.href === "/ads"))!;
    expect(g.title).toBe("תקשורת");
    expect(g.items.find((i) => i.href === "/ads")).toMatchObject({ label: "פרסומות", icon: "Megaphone", permission: "ads.read" });
  });
});

describe("ADS-1b — where, when and for whom, in one sentence; and \"running now?\"", () => {
  // ADS-2ג1: five screens (+ the inbox and the committee's announcements)
  const all = { screens: ["home", "market", "events", "inbox", "announcements"], days: [0, 1, 2, 3, 4, 5, 6], hour_from: 0, hour_to: 24, plans: ["free", "building", "large", "tower", "company"], roles: ["tenant", "committee"] } as any;
  it("everything", () => {
    expect(audienceSummary(all)).toBe("יוצג בכל חמשת המסכים, כל הימים, כל השעות. דיירים וועד הבית, כל המסלולים.");
    // the three of before are not "all" any more — said by name
    expect(audienceSummary({ ...all, screens: ["home", "market", "events"] })).toBe("יוצג רק במסך הבית, ב-bloc Market ובלוח האירועים, כל הימים, כל השעות. דיירים וועד הבית, כל המסלולים.");
    expect(audienceSummary({ ...all, screens: ["announcements", "inbox"] })).toBe("יוצג רק בדואר הנכנס ובהודעות הוועד, כל הימים, כל השעות. דיירים וועד הבית, כל המסלולים.");
  });
  it("REGRESSION (13.10): only the events board, five days, 06–24 — said exactly", () => {
    const c = { ...all, screens: ["events"], days: [0, 1, 4, 5, 6], hour_from: 6 };
    expect(audienceSummary(c)).toBe("יוצג רק בלוח האירועים, א׳, ב׳, ה׳, ו׳, ש׳, 06:00–24:00. דיירים וועד הבית, כל המסלולים.");
  });
  it("two screens with \"ו\"; the order is the screens' (not the click order); plans and the audience by name", () => {
    const c = { ...all, screens: ["events", "home"], plans: ["building", "free"], roles: ["committee"] };
    expect(audienceSummary(c)).toBe("יוצג רק במסך הבית ובלוח האירועים, כל הימים, כל השעות. ועד הבית, מסלולים: התנסות, Core.");
    expect(SCREEN_IN.market).toBe("ב-bloc Market");
  });
  it("without the home screen — a warning; with it — none", () => {
    expect(screensWarning(["events"])).toContain("רוב הדיירים לא יראו");
    expect(screensWarning(["market", "events"])).not.toBeNull();
    expect(screensWarning(["home"])).toBeNull();
  });
  it("Israel's day and hour (summer and winter, midnight)", () => {
    expect(ilNowParts(new Date("2026-10-13T13:40:00Z"))).toEqual({ dow: 2, hour: 16 });
    expect(ilNowParts(new Date("2026-12-05T22:10:00Z"))).toEqual({ dow: 0, hour: 0 });   // מוצאי שבת → ראשון 00:10
    expect(ilNowParts(new Date("2026-10-13T21:00:00Z"))).toEqual({ dow: 3, hour: 0 });
  });
  it("REGRESSION (13.10): today not among the days — not running, with the day by name", () => {
    const tue = new Date("2026-10-13T13:40:00Z");
    const c = { days: [0, 1, 4, 5, 6], hour_from: 6, hour_to: 24, creatives_active: 1 };
    expect(liveNow(c, tue)).toEqual({ live: false, reason: "היום (שלישי) לא בימים שנבחרו: א׳, ב׳, ה׳, ו׳, ש׳." });
    expect(liveNow({ ...c, days: [0, 1, 2, 3, 4, 5, 6] }, tue)).toEqual({ live: true, reason: null });
  });
  it("outside the hours — not running (the end hour itself is out); no active ad — not running", () => {
    const tue = new Date("2026-10-13T13:40:00Z"); // 16:40
    const c = { days: [0, 1, 2, 3, 4, 5, 6], hour_from: 8, hour_to: 16, creatives_active: 1 };
    expect(liveNow(c, tue)).toEqual({ live: false, reason: "השעה עכשיו מחוץ לשעות שנבחרו: 08:00–16:00." });
    expect(liveNow({ ...c, hour_to: 17 }, tue).live).toBe(true);
    expect(liveNow({ ...c, hour_from: 17, hour_to: 22 }, tue).live).toBe(false);
    expect(liveNow({ ...c, hour_to: 17, creatives_active: 0 }, tue)).toEqual({ live: false, reason: "אין בו פרסומת פעילה, ולכן הוא לא מוצג לאף אחד." });
  });
});

// ── ADS-2א v2: הדוח (format לכל מודעה, reach_frozen_at, reach_upper_bound — לא חובה: הפאנל עובד גם לפני SQL 230), ו"רץ עכשיו?" לפי המודעות ──

describe("ADS-2א v2 — the report's new fields are optional", () => {
  const base = { totals: { serves: 10, views: 8, clicks: 1, closes: 6, reach: 7 }, days: [], creatives: [], screens: [], cities: [] };
  it("before SQL 230: no frozen reach — null; not an upper bound; a creative without format has none (the panel takes it from the creative itself)", () => {
    const r = parseReport({ ...base, creatives: [{ creative_id: "a", serves: 3, views: 2, clicks: 1, closes: 0 }] });
    expect(r.reachFrozenAt).toBeNull();
    expect(r.reachUpperBound).toBe(false);
    expect(r.totals.reach).toBe(7);
    expect(r.creatives[0]).toEqual({ creative_id: "a", serves: 3, views: 2, clicks: 1, closes: 0, copies: 0 });
    expect("format" in r).toBe(false);   // v2: no campaign format any more
  });
  it("reach_upper_bound (review #7): only an explicit true — \"עד N\" with the why; at the top (or inside totals); anything else — the exact number", () => {
    const up = parseReport({ ...base, reach_upper_bound: true });
    expect([up.reachUpperBound, reachValueText(up)]).toEqual([true, "עד 7"]);
    expect(parseReport({ ...base, totals: { ...base.totals, reach: 3100, reach_upper_bound: true } }).reachUpperBound).toBe(true);
    expect(reachValueText(parseReport({ ...base, totals: { ...base.totals, reach: 3100 }, reach_upper_bound: true }))).toBe("עד 3,100");
    for (const v of ["true", 1, null, false]) expect(parseReport({ ...base, reach_upper_bound: v }).reachUpperBound).toBe(false);
    expect(reachValueText(parseReport(base))).toBe("7");
    expect(REACH_UPPER_BOUND_TEXT).toContain("לכל היותר");
    expect(REACH_UPPER_BOUND_TEXT).toContain("נספר פעמיים");
  });
  it("after SQL 230: each creative's format (one of seven) and when the reach was frozen (an ISO time); junk ignored", () => {
    const r = parseReport({ ...base, reach_frozen_at: "2027-01-12T03:00:00Z", creatives: [
      { creative_id: "a", serves: 1, views: 1, clicks: 0, closes: 0, format: "dialog" },
      { creative_id: "b", serves: 1, views: 1, clicks: 0, closes: 0, format: "popup" },
    ] });
    expect(r.reachFrozenAt).toBe("2027-01-12T03:00:00Z");
    expect(r.creatives.map((c) => c.format)).toEqual(["dialog", undefined]);
    expect(parseReport({ ...base, reach_frozen_at: "yesterday" }).reachFrozenAt).toBeNull();
    expect(parseReport({ ...base, reach_frozen_at: 7 }).reachFrozenAt).toBeNull();
  });
  it("the frozen note: Israel's date, what happened and that it no longer changes", () => {
    expect(ilDateText("2027-01-11T22:30:00Z")).toBe("12.01.2027");   // 00:30 in Israel — already the 12th
    const t = reachFrozenText("2027-01-12T03:00:00Z");
    expect(t).toContain("נכון ל-12.01.2027");
    expect(t).toContain("נמחקו ההגשות הישנות");
    expect(t).toContain("לא מתעדכנים");
  });
  it("CSV: the creatives' third column is the format (the report's wins, else the creative's; unknown — empty), the frozen note under the totals", () => {
    const meta = { advertiser: "פיצה", campaign: "סתיו", starts_on: "2026-10-01", ends_on: "2026-10-30", creatives: { a: "מבצע", b: "חדש", c: "ישן" } };
    const rep = parseReport({ ...base, reach_frozen_at: "2027-01-12T03:00:00Z", creatives: [
      { creative_id: "a", serves: 5, views: 4, clicks: 1, closes: 0, format: "story" },
      { creative_id: "b", serves: 5, views: 4, clicks: 0, closes: 1 },
      { creative_id: "c", serves: 1, views: 1, clicks: 0, closes: 0 },
    ] });
    const csv = reportCsv({ ...meta, creativeFormats: { a: "card", b: "banner" } }, rep);
    expect(csv).toContain("\r\nפרסומת,חשיפות,פורמט,הקלקות,CTR,סגירות\r\n");
    expect(csv).toContain("\r\nמבצע,4,סטורי ממומן,1,");
    expect(csv).toContain("\r\nחדש,4,פס,0,");
    expect(csv).toContain("\r\nישן,1,,0,");
    expect(csv).toContain("נכון ל-12.01.2027");
    expect(csv.indexOf("נכון ל-")).toBeGreaterThan(csv.indexOf("\r\n,8,7,1,"));
    expect(reportCsv(meta, parseReport(base))).not.toContain("נכון ל-");
  });
  it("the lock sentences: a campaign stays in its contract (as before — the format is the creative's now); a shown creative — duplicate it", () => {
    expect(AD_LOCKED_TEXT.campaign).toBe("הקמפיין כבר הוצג, ולכן הוא נשאר בחוזה שלו.");
    expect(AD_LOCKED_TEXT.creative).toContain("הפורמט והתוכן שלה קבועים");
    expect(AD_LOCKED_TEXT.creative).toContain("לשכפל");
  });
});

describe("ADS-2א v2 — \"running now?\" counts only creatives that can really be served", () => {
  const tue = new Date("2026-10-13T13:40:00Z");
  const c = { days: [0, 1, 2, 3, 4, 5, 6], hour_from: 8, hour_to: 22, creatives_active: 2 };
  it("every active creative has an outside image — not running, upload them", () => {
    expect(liveNow({ ...c, creatives_ready: 0 }, tue))
      .toEqual({ live: false, reason: "בכל המודעות הפעילות בו יש תמונה מאתר אחר, ולכן הוא לא מוצג לאף אחד. העלו את התמונות בכפתור ההעלאה." });
  });
  it("one ready creative is enough; without the count (an older caller) — as before; no active creative — said first", () => {
    expect(liveNow({ ...c, creatives_ready: 1 }, tue)).toEqual({ live: true, reason: null });
    expect(liveNow(c, tue)).toEqual({ live: true, reason: null });
    expect(liveNow({ ...c, creatives_active: 0, creatives_ready: 0 }, tue).reason).toBe("אין בו פרסומת פעילה, ולכן הוא לא מוצג לאף אחד.");
  });
});
