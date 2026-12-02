// bloc PANEL-OPS-1 (blocpanel 45; החלטות 917–924): התפקיד "תמיכה", החיפוש, מצב החשבון, הערות הצוות, הארכת הניסיון, יומן
// הפעולות, באנר המערכת, הזמנות לצוות, Sentry בלי מידע אישי וכותרות האבטחה — הספריות הטהורות.
import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ auditLog: vi.fn(async () => true) }));

import { can, permissionsFor, PANEL_ROLES, ROLE_LABELS, isPanelRole, type Permission } from "../permissions";
import { NAV_GROUPS } from "../nav";
import { searchTerms, orExpr, runSearch, SEARCH_LIMITS } from "../search";
import { canDeleteNote, noteViews, isNoteEntity, NOTE_ENTITIES, listNotes } from "../staffNotes";
import { loadPersonStatus, denialNext, LEGAL_VIA_LABEL } from "../personStatus";
import { logPersonView, PERSON_VIEW_WINDOW_MS } from "../personView";
import { trialState, extendedExpiry, roleMayExtend, TRIAL_DAY_OPTIONS, TRIAL_MAX_DAYS, loadExtensions, type Extension } from "../trialExtend";
import { parseLogFilters, ilStartOfDay, nextDay, applyLogFilters, logsQuery, hasFilters, metaText, LOG_PAGE } from "../auditQuery";
import { bannerFailure, isLive, withoutStaffEmails, AUDIENCE_LABEL, SEVERITY_TITLE, BANNER_DURATIONS } from "../systemBanner";
import { newInviteToken, inviteHash, inviteState, panelOrigin, inviteLink, inviteExpiry, INVITE_TOKEN_RE, INVITE_TTL_HOURS } from "../invites";
import { scrubText, scrubUrl, scrubEvent, scrubBreadcrumb } from "../sentryScrub";
import { readFileSync } from "node:fs";
import { join } from "node:path";
// the security headers live in next.config.ts itself (Next 16 loads the compiled config as native ESM: a local import is not found there)
const SECURITY_HEADERS = [...readFileSync(join(process.cwd(), "next.config.ts"), "utf8").matchAll(/\{ key: "([^"]+)", value: "([^"]*)" \}/g)]
  .map((m) => ({ key: m[1], value: m[2] }));
import { moneyFailure } from "../moneyActions";
import { HEALTH_CHECKS } from "../securityHealth";
import { AUDIT_LABELS } from "../auditLabels";

const U = "00000000-0000-4000-8000-000000000001";
const NOW = new Date("2026-12-02T10:00:00Z");

type Call = { table: string; select?: string; opts?: any; filters: any[][] };
function fakeDb(answer: (c: Call) => any) {
  const calls: Call[] = [];
  const db = {
    from(table: string) {
      const call: Call = { table, filters: [] };
      calls.push(call);
      const chain: any = {};
      chain.select = (s: string, o?: any) => { call.select = s; call.opts = o; return chain; };
      for (const f of ["eq", "in", "is", "or", "ilike", "gte", "lt", "order", "limit", "maybeSingle"]) chain[f] = (...a: any[]) => { call.filters.push([f, ...a]); return f === "maybeSingle" ? Promise.resolve(answer(call)) : chain; };
      chain.then = (res: any, rej: any) => Promise.resolve(answer(call)).then(res, rej);
      return chain;
    },
  };
  return { db, calls };
}

describe("roles and permissions (917)", () => {
  it("four roles with Hebrew names", () => {
    expect(PANEL_ROLES).toEqual(["superadmin", "admin", "support", "viewer"]);
    expect(ROLE_LABELS).toEqual({ superadmin: "סופר-אדמין", admin: "מנהל", support: "תמיכה", viewer: "צפייה" });
    expect(isPanelRole("support")).toBe(true);
    expect(isPanelRole("root")).toBe(false);
  });
  it("support: search, full contact, status, notes, trial extension — and reads; nothing that moves money, people, companies or roles", () => {
    const yes: Permission[] = ["search.read", "contact.read", "user_status.read", "staff_notes.manage", "trial.extend", "buildings.read", "tenants.read", "payments.read", "ops.read", "feedback.read", "banner.read"];
    for (const p of yes) expect([p, can("support", p)]).toEqual([p, true]);
    const no: Permission[] = ["tenants.modify", "buildings.modify", "payments.create", "management.approve", "suppliers.verify", "committee.manage",
      "admins.manage", "security.manage", "billing.manage", "broadcast.send", "broadcast.manage", "audit.read", "banner.manage", "documents.open",
      "dm_reports.read", "content_reports.read", "ads.manage", "stories.manage", "home_studio.manage", "ops.manage", "feedback.manage"];
    for (const p of no) expect([p, can("support", p)]).toEqual([p, false]);
  });
  it("viewer: search and the banner page only of the new ones (contact stays masked)", () => {
    expect(can("viewer", "search.read")).toBe(true);
    expect(can("viewer", "banner.read")).toBe(true);
    for (const p of ["contact.read", "user_status.read", "staff_notes.manage", "trial.extend", "audit.read", "banner.manage"] as Permission[]) expect([p, can("viewer", p)]).toEqual([p, false]);
  });
  it("admin and superadmin: all of the new ones", () => {
    for (const r of ["admin", "superadmin"] as const) {
      for (const p of ["search.read", "contact.read", "user_status.read", "staff_notes.manage", "trial.extend", "audit.read", "banner.read", "banner.manage"] as Permission[]) {
        expect([r, p, can(r, p)]).toEqual([r, p, true]);
      }
    }
    expect(permissionsFor("superadmin").length).toBeGreaterThan(permissionsFor("admin").length);
  });
  it("nav (#19): search, logs, archive and the banner page carry an explicit permission; the log is hidden from support and viewer", () => {
    const items = NAV_GROUPS.flatMap((g) => g.items);
    const by = (h: string) => items.find((i) => i.href === h)!;
    expect(by("/search").permission).toBe("search.read");
    expect(by("/logs").permission).toBe("audit.read");
    expect(by("/archive").permission).toBe("buildings.read");
    expect(by("/system-banner").permission).toBe("banner.read");
    expect(can("support", by("/logs").permission!)).toBe(false);
    expect(can("viewer", by("/logs").permission!)).toBe(false);
  });
});

describe("search (#1, #11)", () => {
  it("cleans the input (no PostgREST / LIKE characters), digits for a phone, a code when it looks like one", () => {
    expect(searchTerms(" דנה,(%_) ")).toEqual({ q: "דנה", digits: "", code: null });
    expect(searchTerms("052-123-4567").digits).toBe("0521234567");
    expect(searchTerms("A7K2Q9").code).toBe("A7K2Q9");
    expect(searchTerms("a b").code).toBeNull();
    expect(searchTerms("ab7").code).toBeNull(); // a code is 4–12 letters / digits
    expect(searchTerms("A7K2Q9A7K2Q9X").code).toBeNull();
    expect(searchTerms("A7K2").code).toBe("A7K2");
  });
  it("orExpr: text in ilike, phone digits only from 4, the code as a whole-value match", () => {
    expect(orExpr({ q: "דנה", digits: "", code: null }, { text: ["full_name", "email"], phone: "phone" })).toBe("full_name.ilike.%דנה%,email.ilike.%דנה%");
    expect(orExpr({ q: "0521", digits: "0521", code: "0521" }, { text: ["name"], phone: "phone", code: "invite_code" })).toBe("name.ilike.%0521%,phone.ilike.%0521%,invite_code.ilike.0521");
    // three digits are not a phone search (too many matches, and "whose number ends in 52" is not a support question)
    expect(orExpr({ q: "דנה 052", digits: "052", code: null }, { text: ["full_name"], phone: "phone" })).toBe("full_name.ilike.%דנה 052%");
  });
  it("runSearch with contact: people by name / email / phone; companies with the code; results link to the right page", async () => {
    const { db, calls } = fakeDb((c) => ({
      data: c.table === "profiles" ? [{ id: U, full_name: "דנה לוי", email: "dana@example.com", phone: "0521234567", deleted_at: null }]
        : c.table === "management_companies" ? [{ id: "c1", name: "נווה", email: "n@x.co", phone: null, status: "pending_approval" }]
        : c.table === "supplier_profiles" ? [{ id: "s1", business_name: "חשמל בע\"מ", category: "חשמל", email: null, phone: "0539999999", verification_status: "pending" }]
        : [], error: null,
    }));
    const r = await runSearch(db, "dana@example.com", { contact: true });
    expect(r.failed).toEqual([]);
    expect(calls.find((c) => c.table === "profiles")!.filters).toContainEqual(["or", "full_name.ilike.%dana@example.com%,email.ilike.%dana@example.com%"]);
    const person = r.results.find((x) => x.type === "person")!;
    expect(person).toEqual({ type: "person", id: U, title: "דנה לוי", href: `/tenants/${U}`, sub: "dana@example.com · 0521234567", badge: null });
    expect(r.results.find((x) => x.type === "company")).toMatchObject({ href: "/management-companies?company=c1", badge: "ממתינה לאישור" });
    expect(r.results.find((x) => x.type === "supplier")).toMatchObject({ href: "/suppliers?supplier=s1", badge: "ממתין לאימות", sub: "חשמל · 0539999999" });
  });
  it("runSearch without contact (viewer): names only as keys, and masked contact in the results", async () => {
    const { db, calls } = fakeDb((c) => ({ data: c.table === "profiles" ? [{ id: U, full_name: "דנה", email: "dana@example.com", phone: "0521234567" }] : [], error: null }));
    const r = await runSearch(db, "0521234567", { contact: false });
    expect(calls.find((c) => c.table === "profiles")!.filters).toContainEqual(["or", "full_name.ilike.%0521234567%"]);
    expect(calls.find((c) => c.table === "management_companies")!.filters).toContainEqual(["or", "name.ilike.%0521234567%"]);
    expect(r.results[0].sub).toBe("d•••@example.com · •••4567");
  });
  it("a failed group is said (failed), the rest still shows; under 2 characters — nothing is asked", async () => {
    const { db } = fakeDb((c) => (c.table === "buildings" ? { data: null, error: { code: "X" } } : { data: [], error: null }));
    expect((await runSearch(db, "השקד", { contact: true })).failed).toEqual(["building"]);
    const empty = fakeDb(() => ({ data: [], error: null }));
    expect(await runSearch(empty.db, "א", { contact: true })).toEqual({ q: "א", results: [], failed: [] });
    expect(empty.calls).toHaveLength(0);
    expect(SEARCH_LIMITS.person).toBe(8);
  });
});

describe("staff notes (922)", () => {
  it("who may delete: the author, or admin / superadmin", () => {
    expect(canDeleteNote({ author_id: "me" }, { id: "me", role: "support" })).toBe(true);
    expect(canDeleteNote({ author_id: "other" }, { id: "me", role: "support" })).toBe(false);
    expect(canDeleteNote({ author_id: "other" }, { id: "me", role: "admin" })).toBe(true);
    expect(canDeleteNote({ author_id: null }, { id: "me", role: "superadmin" })).toBe(true);
    expect(noteViews([{ id: "n", body: "x", author_id: "me", author_email: "a@b.co", created_at: "t" }], { id: "me", role: "support" })[0]).toMatchObject({ mine: true, can_delete: true });
    expect(NOTE_ENTITIES).toEqual(["building", "person", "company", "supplier"]);
    expect(isNoteEntity("ticket")).toBe(false);
  });
  it("listNotes: live notes of the entity, newest first; missing table → missing; a failure → error (not 'no notes')", async () => {
    const { db, calls } = fakeDb(() => ({ data: [], error: null }));
    expect(await listNotes(db, "person", U)).toEqual({ notes: [], error: false });
    expect(calls[0].filters.slice(0, 3)).toEqual([["eq", "entity_type", "person"], ["eq", "entity_id", U], ["is", "deleted_at", null]]);
    expect(await listNotes(fakeDb(() => ({ data: null, error: { code: "42P01" } })).db, "person", U)).toEqual({ notes: [], error: false, missing: true });
    expect(await listNotes(fakeDb(() => ({ data: null, error: { code: "X" } })).db, "person", U)).toEqual({ notes: [], error: true });
  });
});

describe("the account status card (921)", () => {
  it("counts and dates; a failed read is null (not 0); 276 tables missing → 'missing'", async () => {
    const { db, calls } = fakeDb((c) => {
      if (c.table === "push_subscriptions") return { data: [{ id: "p", created_at: "2026-11-01T00:00:00Z", updated_at: "2026-11-20T00:00:00Z" }], error: null, count: 2 };
      if (c.table === "notifications" && c.opts?.head && c.filters.some((f) => f[1] === "is_read")) return { data: null, error: null, count: 3 };
      if (c.table === "notifications" && c.opts?.head) return { data: null, error: null, count: 9 };
      if (c.table === "notifications") return { data: [{ created_at: "2026-12-01T00:00:00Z" }], error: null };
      if (c.table === "profiles") return { data: { id: U, totp_enabled: true }, error: null };
      if (c.table === "legal_acceptances") return { data: null, error: { code: "42P01" } };
      if (c.table === "building_join_denials") return { data: [{ building_id: "b1", kind: "rejected", denied_at: "2026-12-01T00:00:00Z", retry_after: "2026-12-08T22:00:00Z", reason: "לא מוכר", blocked_at: null }], error: null };
      if (c.table === "buildings") return { data: [{ id: "b1", name: "השקד 104" }], error: null };
      return { data: null, error: null };
    });
    const s = await loadPersonStatus(db, U, NOW);
    expect(s.push).toEqual({ devices: 2, last: "2026-11-20T00:00:00Z" });
    expect(s.notifications).toEqual({ week: 9, unread: 3, last: "2026-12-01T00:00:00Z" });
    expect(s.twoFactor).toBe(true);
    expect(s.legal).toBe("missing");
    expect(s.denials).toEqual([{ building_id: "b1", building_name: "השקד 104", kind: "rejected", denied_at: "2026-12-01T00:00:00Z", retry_after: "2026-12-08T22:00:00Z", reason: "לא מוכר", blocked: false }]);
    expect(calls.find((c) => c.table === "push_subscriptions")!.select).toBe("id, created_at, updated_at");
    expect(calls.filter((c) => c.table === "notifications").every((c) => !/title|content/.test(c.select ?? ""))).toBe(true);
    const bad = await loadPersonStatus(fakeDb(() => ({ data: null, error: { code: "X" } })).db, U, NOW);
    expect(bad).toEqual({ push: null, notifications: null, twoFactor: null, legal: null, denials: null });
    const none = await loadPersonStatus(fakeDb((c) => ({ data: c.table === "profiles" ? { id: U, totp_enabled: false } : [], error: null, count: 0 })).db, U, NOW);
    expect(none).toMatchObject({ push: { devices: 0, last: null }, legal: "none", denials: [], twoFactor: false });
  });
  it("denialNext and the via labels", () => {
    expect(denialNext({ blocked: true, retry_after: "x" }, NOW)).toBe("חסום עד שהוועד מבטל");
    expect(denialNext({ blocked: false, retry_after: "2026-12-08T22:00:00Z" }, NOW)).toBe("אפשר לבקש שוב מ-9.12.2026");
    expect(denialNext({ blocked: false, retry_after: "2026-11-01T00:00:00Z" }, NOW)).toBe("אפשר לבקש שוב");
    expect(LEGAL_VIA_LABEL.login).toBe("במסך הכניסה");
  });
});

describe("who looked at a person (#5, 923)", () => {
  it("logs PERSON_VIEWED once per staff member and person per half hour; a failed check still logs", async () => {
    const log = vi.fn(async () => {});
    const admin = { id: "a1", email: "a@b.co", full_name: "א", role: "support" as const };
    const fresh = fakeDb(() => ({ data: [], error: null }));
    expect(await logPersonView(fresh.db, admin, U, "1.2.3.4", NOW, log)).toBe(true);
    expect(log).toHaveBeenCalledWith(admin, "PERSON_VIEWED", "person", U, { contact: true }, "1.2.3.4");
    expect(PERSON_VIEW_WINDOW_MS).toBe(30 * 60_000);
    expect(fresh.calls[0].filters).toContainEqual(["gte", "created_at", new Date(NOW.getTime() - 30 * 60_000).toISOString()]);
    log.mockClear();
    expect(await logPersonView(fakeDb(() => ({ data: [{ id: "x" }], error: null })).db, admin, U, undefined, NOW, log)).toBe(false);
    expect(log).not.toHaveBeenCalled();
    expect(await logPersonView(fakeDb(() => ({ data: null, error: { code: "X" } })).db, admin, U, undefined, NOW, log)).toBe(true);
  });
});

describe("trial extension (919)", () => {
  const b = (o: any = {}) => ({ plan: "tower", plan_expires: "2026-12-05T10:00:00Z", comp_reason: null, subscription_status: null, is_archived: false, ...o });
  it("trialState — a hint for the screen, the same rules as bloc", () => {
    expect(trialState(b(), NOW)).toEqual({ kind: "running", expires: "2026-12-05T10:00:00Z" });
    expect(trialState(b({ plan_expires: "2026-11-28T10:00:00Z" }), NOW).kind).toBe("ended_recently");
    expect(trialState(b({ plan_expires: "2026-11-20T10:00:00Z" }), NOW).kind).toBe("not_trial");
    for (const o of [{ comp_reason: "תקופת ההשקה" }, { plan: "free" }, { plan: null }, { subscription_status: "active" }, { plan_expires: null }, { is_archived: true }]) {
      expect([o, trialState(b(o), NOW).kind]).toEqual([o, "not_trial"]);
    }
  });
  it("extendedExpiry, the day options (≤14), who may still extend", () => {
    expect(extendedExpiry("2026-12-05T10:00:00.000Z", 7)).toBe("2026-12-12T10:00:00.000Z");
    expect(TRIAL_DAY_OPTIONS.every((d) => d >= 1 && d <= TRIAL_MAX_DAYS)).toBe(true);
    const by = (role: string): Extension => ({ id: "e", days: 7, previous_expires: "a", new_expires: "b", reason: "r", by_email: "x", by_role: role, created_at: "c" });
    expect(roleMayExtend("support", [])).toBe(true);
    expect(roleMayExtend("support", [by("admin")])).toBe(false);
    expect(roleMayExtend("admin", [by("superadmin")])).toBe(true);
    expect(roleMayExtend("superadmin", [by("support")])).toBe(true);
    expect(roleMayExtend("viewer", [])).toBe(false);
    expect(roleMayExtend("support", "missing")).toBe(false);
    expect(roleMayExtend("support", null)).toBe(true);
  });
  it("loadExtensions: missing table → 'missing'; failure → null", async () => {
    expect(await loadExtensions(fakeDb(() => ({ data: null, error: { code: "42P01" } })).db, "b1")).toBe("missing");
    expect(await loadExtensions(fakeDb(() => ({ data: null, error: { code: "X" } })).db, "b1")).toBeNull();
  });
  it("the bloc codes in Hebrew (trial)", () => {
    expect(moneyFailure({ status: 409, error: "x", code: "already_extended" }, "trial").error).toBe("לבניין הזה כבר הוארך הניסיון פעם אחת. הארכה נוספת רק אצל סופר-אדמין.");
    expect(moneyFailure({ status: 403, error: "x", code: "forbidden" }, "trial").error).toBe("bloc סירב: הארכת ניסיון מותרת לתמיכה, למנהל ולסופר-אדמין.");
    expect(moneyFailure({ status: 503, error: "x", code: "sql_missing" }, "trial").error).toBe("הארכת ניסיון תפעל אחרי ש-SQL 276 ירוץ ב-Supabase.");
    expect(moneyFailure({ status: 404, error: "x", code: "not_found" }, "trial").error).toBe("הבניין לא נמצא, או שהוא בארכיון.");
  });
});

describe("the audit log (#3, 923)", () => {
  const P = (o: Record<string, string>) => ({ get: (k: string) => o[k] ?? null });
  it("parseLogFilters keeps only well-formed values; swapped dates are fixed; page within 1..1000", () => {
    expect(parseLogFilters(P({ admin: " A@B.CO ", action: "trial_extended", entity: "Building", entity_id: U.toUpperCase(), from: "2026-12-05", to: "2026-12-01", page: "3" })))
      .toEqual({ admin: "a@b.co", action: "TRIAL_EXTENDED", entity: "building", entityId: U, from: "2026-12-01", to: "2026-12-05", page: 3 });
    expect(parseLogFilters(P({ admin: "x' or 1=1", action: "DROP TABLE", entity: "a;b", entity_id: "a b", from: "2026-02-30", page: "-4" })))
      .toEqual({ admin: null, action: null, entity: null, entityId: null, from: null, to: null, page: 1 });
    expect(parseLogFilters(P({ page: "99999" })).page).toBe(1000);
  });
  it("Israel days: the start of the day in Israel, winter and summer", () => {
    expect(ilStartOfDay("2026-12-02")).toBe("2026-12-01T22:00:00.000Z");
    expect(ilStartOfDay("2026-07-01")).toBe("2026-06-30T21:00:00.000Z");
    // the clock-change days: the offset at UTC midnight is not the offset at Israel midnight (the second pass fixes it)
    expect(ilStartOfDay("2026-03-27")).toBe("2026-03-26T22:00:00.000Z");
    expect(ilStartOfDay("2026-10-25")).toBe("2026-10-24T21:00:00.000Z");
    expect(nextDay("2026-12-31")).toBe("2027-01-01");
  });
  it("applyLogFilters: the filters in order; 'to' is exclusive at the start of the next Israel day", () => {
    const calls: any[] = [];
    const q: any = { eq: (c: string, v: unknown) => { calls.push(["eq", c, v]); return q; }, gte: (c: string, v: unknown) => { calls.push(["gte", c, v]); return q; }, lt: (c: string, v: unknown) => { calls.push(["lt", c, v]); return q; } };
    applyLogFilters(q, { admin: "a@b.co", action: "X_Y", entity: "building", entityId: "e1", from: "2026-12-01", to: "2026-12-02", page: 1 });
    expect(calls).toEqual([["eq", "admin_email", "a@b.co"], ["eq", "action", "X_Y"], ["eq", "entity_type", "building"], ["eq", "entity_id", "e1"],
      ["gte", "created_at", "2026-11-30T22:00:00.000Z"], ["lt", "created_at", "2026-12-02T22:00:00.000Z"]]);
  });
  it("logsQuery / hasFilters / metaText (no secrets in the export)", () => {
    const f = { admin: "a@b.co", action: null, entity: null, entityId: null, from: "2026-12-01", to: null, page: 2 };
    expect(logsQuery(f)).toBe("?admin=a%40b.co&from=2026-12-01&page=2");
    expect(logsQuery(f, { page: 1 })).toBe("?admin=a%40b.co&from=2026-12-01");
    expect(hasFilters({ ...f, admin: null, from: null })).toBe(false);
    expect(metaText({ reason: "x", token_hash: "abc", password: "p" })).toBe('{"reason":"x","token_hash":"[מוסתר]","password":"[מוסתר]"}');
    expect(metaText({ big: "x".repeat(600) }).length).toBe(500);
    expect(metaText(null)).toBe("");
    expect(LOG_PAGE).toBe(50);
  });
});

describe("the system banner (924)", () => {
  it("labels, durations up to a week, live, staff emails hidden from non-managers", () => {
    expect(SEVERITY_TITLE).toEqual({ info: "הודעה מצוות bloc", warning: "שימו לב", critical: "תקלה" });
    expect(AUDIENCE_LABEL.all).toBe("כולם (גם מסך הכניסה)");
    expect(Math.max(...BANNER_DURATIONS.map((d) => d.hours))).toBe(168);
    const r = { id: "b", message: "m", severity: "info" as const, audience: "all" as const, starts_at: "2026-12-02T09:00:00Z", ends_at: "2026-12-02T11:00:00Z", created_by_email: "a@b.co", ended_at: null, ended_by_email: null };
    expect(isLive(r, NOW)).toBe(true);
    expect(isLive({ ...r, ended_at: "x" }, NOW)).toBe(false);
    const hidden = withoutStaffEmails(r);
    expect(hidden).not.toHaveProperty("created_by_email");
    expect(hidden).not.toHaveProperty("ended_by_email");
  });
  it("bannerFailure — Hebrew for each bloc code", () => {
    expect(bannerFailure({ status: 503, error: "x", code: "sql_missing" }).error).toBe("באנר המערכת יפעל אחרי ש-SQL 276 ירוץ ב-Supabase.");
    expect(bannerFailure({ status: 409, error: "x", code: "already_ended" }).error).toBe("הבאנר כבר הסתיים. רעננו את הדף.");
    expect(bannerFailure({ status: 403, error: "x", code: "forbidden" }).error).toMatch(/למנהל ולסופר-אדמין/);
    expect(bannerFailure({ status: 500, error: "boom", code: "failed" }).error).toBe("הפעולה נכשלה ב-bloc. רעננו את הדף ובדקו לפני שמנסים שוב.");
    expect(bannerFailure({ status: 503, error: "החיבור ל-bloc לא מוגדר", code: "NOT_CONFIGURED" }).error).toBe("החיבור ל-bloc לא מוגדר");
  });
});

describe("staff invites (918)", () => {
  it("a 43-character random link; only its SHA-256 is kept; states", () => {
    const a = newInviteToken(), b = newInviteToken();
    expect(a.token).toMatch(INVITE_TOKEN_RE);
    expect(a.token).not.toBe(b.token);
    expect(a.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(a.hash).toBe(inviteHash(a.token));
    expect(a.hash).not.toContain(a.token);
    const r = { expires_at: "2026-12-03T10:00:00Z", accepted_at: null, revoked_at: null };
    expect(inviteState(r, NOW)).toBe("open");
    expect(inviteState({ ...r, expires_at: "2026-12-01T00:00:00Z" }, NOW)).toBe("expired");
    expect(inviteState({ ...r, accepted_at: "x" }, NOW)).toBe("accepted");
    expect(inviteState({ ...r, revoked_at: "x" }, NOW)).toBe("revoked");
    expect(INVITE_TTL_HOURS).toBe(72);
    expect(inviteExpiry(NOW)).toBe("2026-12-05T10:00:00.000Z");
  });
  it("the link's origin: the production domain when Vercel gives one, else the request's", () => {
    expect(panelOrigin("https://x.vercel.app/api/settings/invites", { VERCEL_PROJECT_PRODUCTION_URL: "panel.example.co.il" })).toBe("https://panel.example.co.il");
    expect(panelOrigin("https://x.vercel.app/api/settings/invites", {})).toBe("https://x.vercel.app");
    expect(inviteLink("https://p.co", "T".repeat(43))).toBe(`https://p.co/invite/${"T".repeat(43)}`);
  });
});

describe("Sentry without personal data", () => {
  it("scrubText: emails, phones and long tokens are replaced", () => {
    expect(scrubText("שלום dana@example.com, 052-123-4567 ו-+972 52 765 4321")).toBe("שלום [email], [phone] ו-[phone]");
    expect(scrubText(`key ${"a".repeat(40)}`)).toBe("key [token]");
  });
  it("scrubUrl: no parameter values, no invite link", () => {
    expect(scrubUrl("https://p.co/search?q=dana@example.com&page=2")).toBe("https://p.co/search?q=[x]&page=[x]");
    expect(scrubUrl(`/invite/${"A".repeat(43)}`)).toBe("/invite/[token]");
    expect(scrubUrl("/invite/abc123")).toBe("/invite/[token]"); // a short / broken link too (not only what looks like a token)
    expect(scrubUrl("/tenants")).toBe("/tenants");
  });
  it("scrubEvent: user id only; no cookies, body, query or sensitive headers; message, exception and breadcrumbs cleaned", () => {
    const e = scrubEvent({
      user: { id: 7, email: "a@b.co", ip_address: "1.2.3.4" },
      request: { url: "https://p.co/search?q=0521234567", cookies: { s: "x" }, data: "{}", query_string: "q=1", headers: { cookie: "s=1", authorization: "Bearer x", "user-agent": "UA", referer: "https://p.co/x?q=a@b.co" } },
      message: "failed for a@b.co",
      exception: { values: [{ type: "Error", value: "no row for 0521234567" }] },
      breadcrumbs: [{ message: "GET a@b.co", data: { url: "/search?q=a", body: "x" } }],
    } as any) as any;
    expect(e.user).toEqual({ id: "7" });
    expect(e.request).toEqual({ url: "https://p.co/search?q=[x]", headers: { "user-agent": "UA", referer: "https://p.co/x?q=[x]" } });
    expect(e.message).toBe("failed for [email]");
    expect(e.exception.values[0].value).toBe("no row for [phone]");
    expect(e.breadcrumbs[0]).toEqual({ message: "GET [email]", data: { url: "/search?q=[x]" } });
    expect(scrubBreadcrumb({ category: "nav" })).toEqual({ category: "nav" });
    expect(scrubEvent({ user: { email: "a@b.co" } } as any)).toEqual({ user: undefined });
  });
});

describe("the security headers and the labels", () => {
  it("no framing, no sniffing, no referrer, HSTS, not indexed", () => {
    const h = Object.fromEntries(SECURITY_HEADERS.map((x) => [x.key, x.value]));
    expect(SECURITY_HEADERS).toHaveLength(8);
    expect(h["X-Frame-Options"]).toBe("DENY");
    expect(h["Content-Security-Policy"]).toContain("frame-ancestors 'none'");
    expect(h["X-Content-Type-Options"]).toBe("nosniff");
    expect(h["Referrer-Policy"]).toBe("no-referrer");
    expect(h["Strict-Transport-Security"]).toMatch(/^max-age=\d{8}/);
    expect(h["X-Robots-Tag"]).toContain("noindex");
  });
  it("the legal reminder has a title; every new action has a label", () => {
    expect(HEALTH_CHECKS.bloc_legal_details.title).toBe("פרטי המפעיל, מיילים ייעודיים ורכז נגישות");
    for (const a of ["PERSON_VIEWED", "STAFF_NOTE_ADDED", "STAFF_NOTE_DELETED", "LOGS_EXPORTED", "SYSTEM_BANNER_CREATED", "SYSTEM_BANNER_ENDED", "SYSTEM_BANNER_FAILED", "TRIAL_EXTENDED", "INVITE_CREATED", "INVITE_REVOKED", "INVITE_ACCEPTED"]) {
      expect([a, typeof AUDIT_LABELS[a]?.label]).toEqual([a, "string"]);
    }
  });
});
