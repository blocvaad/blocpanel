import { describe, it, expect } from "vitest";
import { HEALTH_CHECKS, healthSummary, blocHealthRows } from "../securityHealth";

describe("securityHealth", () => {
  it("known P2 does not count as a failure", () => {
    const s = healthSummary([
      { check_key: "secrets_table_locked", ok: true, detail: null },
      { check_key: "buildings_select_scoped", ok: false, detail: "USING(true)" },
      { check_key: "rls_enabled", ok: false, detail: "x" },
    ]);
    expect(s).toEqual({ ok: 1, failed: 1, knownOpen: 1 });
  });
  it("unknown keys count as failures (never silently green)", () => {
    expect(healthSummary([{ check_key: "new_check", ok: false, detail: null }]).failed).toBe(1);
  });
  it("every check has a Hebrew title and a fix", () => {
    for (const [k, v] of Object.entries(HEALTH_CHECKS)) {
      expect(v.title, k).toBeTruthy();
      expect(v.fix, k).toBeTruthy();
    }
  });
});

describe("blocHealthRows (143 — /api/internal/health)", () => {
  it("keeps only well-formed bloc_ rows, no values beyond a short detail", () => {
    const rows = blocHealthRows({
      checks: [
        { check_key: "bloc_push", ok: true, detail: null },
        { check_key: "bloc_email", ok: false, detail: "x".repeat(500) },
        { check_key: "rls_enabled", ok: true, detail: null },       // not bloc_ → dropped (can't spoof DB rows)
        { check_key: "bloc_ai", ok: "yes", detail: null },           // bad shape → dropped
        null,
      ],
    });
    expect(rows.map((r) => r.check_key)).toEqual(["bloc_push", "bloc_email"]);
    expect(rows[1].detail?.length).toBe(200);
  });
  it("garbage → no rows", () => {
    expect(blocHealthRows(null)).toEqual([]);
    expect(blocHealthRows({ checks: "no" })).toEqual([]);
  });
  it("optional bloc capabilities count as known, not failed", () => {
    const s = healthSummary([
      { check_key: "bloc_ai", ok: false, detail: null },
      { check_key: "bloc_whatsapp", ok: false, detail: null },
      { check_key: "bloc_push", ok: false, detail: null },
    ]);
    expect(s).toEqual({ ok: 0, failed: 1, knownOpen: 2 });
  });
  it("every bloc key the server can send has a title (same list as bloc/src/lib/configHealth.ts)", () => {
    for (const k of [
      "bloc_reachable", "bloc_payplus_configured", "bloc_payplus_live", "bloc_webhook_token_secret",
      "bloc_insecure_webhooks_off", "bloc_credentials_encryption", "bloc_cron_secret", "bloc_admin_2fa_secret",
      "bloc_rate_limit", "bloc_push", "bloc_email", "bloc_queue", "bloc_whatsapp", "bloc_ai", "bloc_backup",
      "bloc_supplier_bank_keys", "bloc_arrival_code_secret",
      // bloc PAY-HYP-2: המסוף של bloc ב-Hyp והחיבור החי שלו
      "bloc_hyp_configured", "bloc_hyp_connection",
    ]) expect(HEALTH_CHECKS[k]?.title, k).toBeTruthy();
  });
  it("PANEL-PAY א1: the arrival-code secret is optional (known, not a failure); bloc_email needs only RESEND_API_KEY", () => {
    expect(HEALTH_CHECKS.bloc_arrival_code_secret).toEqual({
      title: "סוד קוד ההגעה — אופציונלי",
      fix: "ARRIVAL_CODE_SECRET (32+ תווים) ב-Vercel של bloc — בלעדיו קוד ההגעה נחתם במפתח ה-service role.",
      known: true,
    });
    expect(healthSummary([{ check_key: "bloc_arrival_code_secret", ok: false, detail: null }])).toEqual({ ok: 0, failed: 0, knownOpen: 1 });
    expect(HEALTH_CHECKS.bloc_email.fix).toBe("RESEND_API_KEY ב-Vercel של bloc (RESEND_FROM — רשות; בלעדיו נשלח מ-bloc <alerts@blocvaad.co.il>).");
    expect(HEALTH_CHECKS.bloc_email.known).toBeFalsy();
  });
  it("SEC-BACKUP-1 (bloc): the daily backup is required now — missing is red (not \"known\"), and the fix names the R2 and age variables", () => {
    expect(HEALTH_CHECKS.bloc_backup.known).toBeFalsy();
    expect(HEALTH_CHECKS.bloc_backup.title).toBe("גיבוי יומי מוצפן (R2)");
    for (const v of ["BACKUP_AGE_RECIPIENT", "BACKUP_R2_ENDPOINT", "BACKUP_R2_BUCKET", "BACKUP_R2_ACCESS_KEY_ID", "BACKUP_R2_SECRET_ACCESS_KEY"]) {
      expect(HEALTH_CHECKS.bloc_backup.fix).toContain(v);
    }
    expect(HEALTH_CHECKS.bloc_backup.fix).not.toContain("GITHUB");
    // bloc decision 829 (rage on the phone) and SEC-BACKUP-1b (1092): which value goes where, and the private key nowhere
    expect(HEALTH_CHECKS.bloc_backup.fix).toContain("rage-keygen");
    expect(HEALTH_CHECKS.bloc_backup.fix).not.toMatch(/(^|[^r])age-keygen/);
    expect(HEALTH_CHECKS.bloc_backup.fix).toContain("BACKUP_R2_BUCKET (רק שם הדלי)");
    expect(HEALTH_CHECKS.bloc_backup.fix).toContain("המפתח הפרטי לא נכנס לשום משתנה");
    expect(healthSummary([{ check_key: "bloc_backup", ok: false, detail: null }])).toEqual({ ok: 0, failed: 1, knownOpen: 0 });
  });
});
