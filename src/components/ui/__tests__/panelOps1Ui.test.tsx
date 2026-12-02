// bloc PANEL-OPS-1 (החלטות 917–924): המסכים החדשים של הפאנל, מצוירים בשרת עם הצורה שה-API וה-lib מחזירים.
//   • הארכת ניסיון: המצב, ההיסטוריה, מי רשאי (תמיכה / מנהל פעם אחת, סופר-אדמין שוב), "לא נטען" ≠ "אין", לפני SQL 276;
//   • מצב החשבון: Push, התראות, 2FA, הסכמה לתקנון, בקשות שנדחו; לא נטען ≠ 0;
//   • הערות צוות: מקופל (כפתור) או פתוח (טופס + טוען); תצוגת באנר; מסך הבאנר בטעינה; טופס הזמנה; ניהול הזמנות בטעינה;
//   • לוח הבניינים החדשים: קישור "הארכת ניסיון" לכרטיס בדף הבניין רק למי שרשאי.
import { describe, it, expect, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {}, push: () => {} }) }));

import TrialExtendCard from "../TrialExtendCard";
import PersonStatusCard from "../PersonStatusCard";
import StaffNotes from "../StaffNotes";
import SystemBannerManager, { BannerPreview, liveSectionState } from "../SystemBannerManager";
import InviteAcceptForm from "../InviteAcceptForm";
import InviteManager from "../InviteManager";
import { NewBuildingsBoardView, type NewBuildingsBoardViewProps } from "../NewBuildingsBoard";
import type { Extension } from "@/lib/trialExtend";
import type { PersonStatus } from "@/lib/personStatus";

const NOW = new Date("2026-12-02T10:00:00Z");
const BID = "22222222-2222-4222-8222-222222222222";
const ext = (o: Partial<Extension> = {}): Extension => ({
  id: "e1", days: 7, previous_expires: "2026-11-28T10:00:00Z", new_expires: "2026-12-05T10:00:00Z", reason: "הוועד ביקש עוד שבוע",
  by_email: "support@bloc.test", by_role: "support", created_at: "2026-11-27T09:00:00Z", ...o,
});
const trial = (o: Partial<Parameters<typeof TrialExtendCard>[0]> = {}) => renderToStaticMarkup(createElement(TrialExtendCard, {
  buildingId: BID, state: { kind: "running", expires: "2026-12-05T10:00:00Z" }, extensions: [], role: "support", canExtend: true, now: NOW, ...o,
}));

describe("TrialExtendCard (919)", () => {
  it("a running trial, never extended: the date, and the button for support (id=trial for the link from the board)", () => {
    const h = trial();
    expect(h).toContain('id="trial"');
    expect(h).toContain('data-trial-card="running"');
    expect(h).toContain("הניסיון נגמר ב-5.12.2026.");
    expect(h).toContain("data-trial-open");
    expect(h).not.toContain("data-trial-once");
    expect(h).not.toContain("data-trial-form"); // the form opens on a tap
  });
  it("already extended once by support / admin: support and admin see 'only a superadmin', the superadmin still gets the button", () => {
    for (const role of ["support", "admin"]) {
      const h = trial({ role, extensions: [ext({ by_role: role === "support" ? "admin" : "support" })] });
      expect([role, h.includes("data-trial-open")]).toEqual([role, false]);
      expect(h).toContain("כבר הוארך פעם אחת. הארכה נוספת רק אצל סופר-אדמין.");
    }
    expect(trial({ role: "superadmin", extensions: [ext()] })).toContain("data-trial-open");
  });
  it("the history: days, until when, who (with the Hebrew role) and why", () => {
    const h = trial({ role: "superadmin", extensions: [ext()] });
    expect(h).toContain('data-trial-history="1"');
    expect(h).toContain("הוארך ב-7 ימים, עד 5.12.2026");
    expect(h).toContain("support@bloc.test (תמיכה)");
    expect(h).toContain("הוועד ביקש עוד שבוע");
  });
  it("history not loaded ≠ none (the button stays, bloc decides); before SQL 276 — said, no button", () => {
    const failed = trial({ extensions: null });
    expect(failed).toContain("ההארכות הקודמות לא נטענו.");
    expect(failed).toContain("data-trial-open");
    const missing = trial({ extensions: "missing" });
    expect(missing).toContain("הארכת ניסיון תפעל אחרי ש-SQL 276 ירוץ ב-Supabase.");
    expect(missing).not.toContain("data-trial-open");
    expect(missing).not.toContain("data-trial-once");
  });
  it("ended this week — still possible; not a trial — the reason, no button; no permission — no button and no 'once'", () => {
    expect(trial({ state: { kind: "ended_recently", expires: "2026-11-30T10:00:00Z" } })).toContain("(בשבוע האחרון, אז עוד אפשר להאריך)");
    const comp = trial({ state: { kind: "not_trial", why: "לבניין מסלול מוענק (או תקופת ההשקה), אז אין שעון ניסיון." } });
    expect(comp).toContain("אין שעון ניסיון");
    expect(comp).not.toContain("data-trial-open");
    const viewer = trial({ role: "viewer", canExtend: false });
    expect(viewer).not.toContain("data-trial-open");
    expect(viewer).not.toContain("data-trial-once");
  });
  it("no long dash in what the card says", () => {
    expect(trial({ extensions: [ext()], role: "admin" }).replace(/<[^>]+>/g, "")).not.toContain("—");
  });
});

const status = (o: Partial<PersonStatus> = {}): PersonStatus => ({
  push: { devices: 2, last: "2026-12-01T08:00:00Z" }, notifications: { week: 5, unread: 1, last: "2026-12-02T07:00:00Z" }, twoFactor: true,
  legal: { version: "1.1", via: "signup", accepted_at: "2026-11-20T10:00:00Z" },
  denials: [{ building_id: "b1", building_name: "השקד 104", kind: "rejected", denied_at: "2026-11-29T10:00:00Z", retry_after: "2026-12-06T10:00:00Z", reason: "לא גר בבניין", blocked: false }],
  ...o,
});
const card = (o: Partial<PersonStatus> = {}) => renderToStaticMarkup(createElement(PersonStatusCard, { status: status(o), now: NOW }));

describe("PersonStatusCard (921)", () => {
  it("the facts a support call needs, in Hebrew", () => {
    const h = card();
    expect(h).toContain("מצב החשבון");
    expect(h).toContain("2 · האחרון 1.12.2026");
    expect(h).toContain("5 בשבוע האחרון · 1 לא נקראו");
    expect(h).toContain("פעיל");
    expect(h).toContain("גרסה 1.1 · 20.11.2026 · בהרשמה");
    expect(h).toContain('data-denial="wait"');
    expect(h).toContain("השקד 104");
    expect(h).toContain("הסיבה: לא גר בבניין");
  });
  it("no devices — a warning that push will not arrive; no consent on record — said", () => {
    const h = card({ push: { devices: 0, last: null }, legal: "none" });
    expect(h).toContain("אין (התראות לא יגיעו לטלפון)");
    expect(h).toContain("אין רישום של הסכמה");
  });
  it("a failed read is 'לא נטען', never 0 / 'אין'; before SQL 276 — said", () => {
    const h = card({ push: null, notifications: null, twoFactor: null, legal: null, denials: null });
    expect((h.match(/לא נטען/g) ?? []).length).toBe(5);
    expect(h).not.toContain("אין (התראות");
    const m = card({ legal: "missing", denials: "missing" });
    expect((m.match(/יופיע אחרי SQL 276/g) ?? []).length).toBe(2);
  });
  it("no long dash (an unknown date says 'אין')", () => {
    const h = card({ push: { devices: 1, last: null }, notifications: { week: 0, unread: 0, last: null } }).replace(/<[^>]+>/g, "");
    expect(h).not.toContain("—");
  });
});

describe("StaffNotes (922), BannerPreview and the banner page (924)", () => {
  it("collapsible: a button that opens; open: the form, the note rules and 'loading' (not 'no notes') before the answer", () => {
    const closed = renderToStaticMarkup(createElement(StaffNotes, { entity: "company", id: "c1", collapsible: true }));
    expect(closed).toContain('data-staff-notes-open="company"');
    expect(closed).not.toContain("data-staff-note-input");
    const open = renderToStaticMarkup(createElement(StaffNotes, { entity: "person", id: "p1" }));
    expect(open).toContain('data-staff-notes="person"');
    expect(open).toContain("פנימי לצוות bloc. הלקוח לא רואה. בלי פרטי תשלום וסיסמאות.");
    expect(open).toContain("data-staff-note-input");
    expect(open).toContain("data-staff-notes-loading");
    expect(open).not.toContain("data-staff-notes-empty");
  });
  it("the preview looks like the strip in bloc: the title by severity and the text", () => {
    const h = renderToStaticMarkup(createElement(BannerPreview, { b: { message: "יש עיכוב בהתראות", severity: "critical" } }));
    expect(h).toContain('data-banner-preview="critical"');
    expect(h).toContain("תקלה");
    expect(h).toContain("יש עיכוב בהתראות");
  });
  it("what 'מה מוצג עכשיו' says: loading, failed (never 'no banner' after a failed load), none, live", () => {
    const rec = { id: "b1", message: "יש עיכוב", severity: "warning" as const, audience: "all" as const, starts_at: "2026-12-02T09:00:00Z", ends_at: "2026-12-02T15:00:00Z", created_by_email: "a@b.co", created_at: "x", ended_at: null, ended_by_email: null };
    expect(liveSectionState(null, null, NOW)).toBe("loading");
    expect(liveSectionState(null, "הבאנר לא נטען", NOW)).toBe("error");
    expect(liveSectionState({ live: null }, null, NOW)).toBe("none");
    expect(liveSectionState({ live: rec }, null, NOW)).toBe("live");
    expect(liveSectionState({ live: { ...rec, ended_at: "2026-12-02T09:30:00Z" } }, null, NOW)).toBe("none");
    expect(liveSectionState({ live: rec }, "רענון נכשל", NOW)).toBe("live"); // the last good answer stays, the error shows above it
  });
  it("the banner page before the answer: 'loading', not 'no active banner'; no form until we know the role", () => {
    const h = renderToStaticMarkup(createElement(SystemBannerManager));
    expect(h).toContain('data-banner-live-state="loading"');
    expect(h).not.toContain("אין באנר פעיל");
    expect(h).not.toContain("data-banner-form");
  });
});

describe("invites (918)", () => {
  it("the accept form: who invited for what, until when; two password fields of 12+, new-password; no email field to change", () => {
    const h = renderToStaticMarkup(createElement(InviteAcceptForm, { token: "A".repeat(43), name: "דנה", email: "dana@example.com", roleLabel: "תמיכה", expiresAt: "2026-12-05T10:00:00Z" }));
    expect(h).toContain("שלום דנה");
    expect(h).toContain("בתפקיד <b>תמיכה</b>");
    expect(h).toContain("dana@example.com");
    expect((h.match(/autoComplete="new-password"|autocomplete="new-password"/gi) ?? []).length).toBe(2);
    expect((h.match(/minLength="12"|minlength="12"/gi) ?? []).length).toBe(2);
    expect(h).not.toContain('type="email"');
  });
  it("the manager: the three roles a superadmin can invite (no superadmin), Hebrew without long dashes; 'loading' before the list", () => {
    const h = renderToStaticMarkup(createElement(InviteManager));
    const roles = [...h.matchAll(/<option value="([a-z]+)"/g)].map((m) => m[1]);
    expect(roles).toEqual(["support", "admin", "viewer"]);
    // short options (they fit a phone), and what the chosen role allows in a line under the select
    expect([...h.matchAll(/<option value="[a-z]+"[^>]*>([^<]+)</g)].map((m) => m[1])).toEqual(["תמיכה", "מנהל", "צפייה"]);
    expect(h).toContain('data-invite-role-hint="support"');
    expect(h).toContain("תמיכה: חיפוש, פרטי קשר, מצב החשבון, הערות צוות והארכת ניסיון, וקריאה של השאר. בלי פעולות כסף, חסימות, אישורים ותפקידים.");
    expect(h.replace(/<[^>]+>/g, "")).not.toContain("—");
    expect(h).toContain('data-invite-list-state="loading"');
  });
});

describe("the new buildings board — the way to a trial extension", () => {
  const props = (canExtend: boolean): NewBuildingsBoardViewProps & { canExtend: boolean } => ({
    data: {
      snapshotError: null,
      snapshot: {
        generatedAt: "2026-12-02T09:59:00Z", days: 30, checkout: "on", failed: [], buildings: [],
        summary: { total: 0, fresh: 0, moving: 0, quiet: 0, done: 0, unknown: 0 },
        trialsEnding: [{ id: BID, name: "השקד 104", plan_expires: "2026-12-05T10:00:00Z", daysLeft: 3, managed: false } as never],
      },
    } as never,
    loadError: null, loading: false, now: NOW.getTime(), filter: "all", onFilter: () => {}, onRefresh: () => {}, canExtend,
  });
  it("a link to the building's trial card only for whoever may extend", () => {
    expect(renderToStaticMarkup(createElement(NewBuildingsBoardView, props(true)))).toContain(`href="/buildings/${BID}#trial"`);
    expect(renderToStaticMarkup(createElement(NewBuildingsBoardView, props(false)))).not.toContain("#trial");
  });
});
