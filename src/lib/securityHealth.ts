// src/lib/securityHealth.ts — תרגום בדיקות panel_security_health (125) ותצורת השרת של
// bloc (/api/internal/health, 143) למסך.
export type HealthRow = { check_key: string; ok: boolean; detail: string | null };

export const HEALTH_CHECKS: Record<string, { title: string; fix: string; known?: boolean }> = {
  secrets_table_locked:     { title: "מפתחות הסליקה נעולים", fix: "להריץ 124 (building_payment_secrets בלי הרשאות ל-anon/authenticated)." },
  no_plaintext_credentials: { title: "אין מפתחות גלויים בטבלת buildings", fix: "להריץ שוב את 124 — מעתיק ומרוקן." },
  door_codes_protected:     { title: "קודי דלת מוגנים", fix: "להריץ שוב את 124 (building_access_codes)." },
  panel_views_closed:       { title: "views של הפאנל סגורים לציבור", fix: "REVOKE ALL על ה-view מ-anon, authenticated (124)." },
  storage_reads_scoped:     { title: "קבצים: קריאה רק לתיקייה של המשתמש", fix: "להריץ את החלק של Storage ב-124." },
  guard_triggers:           { title: "טריגרי ההגנה קיימים", fix: "להריץ את המיגרציה שיוצרת את הטריגר החסר (119–125)." },
  rls_enabled:              { title: "RLS פעיל בכל הטבלאות", fix: "ALTER TABLE … ENABLE ROW LEVEL SECURITY לטבלאות שברשימה." },
  definer_search_path:      { title: "פונקציות SECURITY DEFINER עם search_path", fix: "ALTER FUNCTION … SET search_path = '' לפונקציות שברשימה." },
  money_rpcs_private:       { title: "פעולות כסף לא חשופות ללקוח", fix: "REVOKE EXECUTE מ-anon/authenticated לפונקציות שברשימה." },
  payments_status_not_null: { title: "לכל תשלום יש סטטוס", fix: "להריץ 122." },
  buildings_select_scoped:  { title: "פרטי בניינים לא קריאים לכל משתמש", fix: "ידוע (P2): לצמצם את buildings_select לחברים/מנהלים/ספקים מאושרים.", known: true },

  // ── תצורת השרת של bloc (משתני סביבה ב-Vercel של bloc) — /api/internal/health ──
  bloc_reachable:              { title: "חיבור לשרת bloc", fix: "ב-Vercel של הפאנל: BLOC_APP_URL = כתובת ה-vercel.app של bloc (לא הדומיין שעובר דרך Cloudflare), ו-PANEL_ACTION_SECRET זהה לזה של bloc. כתובת מוגנת ב-Vercel: גם BLOC_PROTECTION_BYPASS." },
  // bloc PAY-HYP-2 (החלטות 1100, 1109): כל התשלומים ל-bloc (מנויים, קרדיטים ל-AI, הקפצות) במסוף של bloc ב-Hyp. PayPlus — גיבוי בלבד,
  // כשאין Hyp (עם Hyp bloc שולח אותו ירוק). החיבור החי — חתימה על ₪1, אף כרטיס לא מחויב, פעם ב-10 דקות לכל היותר.
  bloc_hyp_configured:         { title: "המסוף של bloc ב-Hyp מוגדר (מנויים, קרדיטים, הקפצות)", fix: "BLOC_HYP_MASOF, BLOC_HYP_KEY, BLOC_HYP_PASSP ב-Vercel של bloc (מהפורטל של Hyp, המסוף של bloc), ואז Redeploy." },
  bloc_hyp_connection:         { title: "חיבור חי למסוף של bloc ב-Hyp", fix: "בפורטל של Hyp, במסוף של bloc: לוודא שה-KEY וה-PassP של המסוף הזה ושה-API פתוח; לעדכן ב-Vercel של bloc ולעשות Redeploy. הבדיקה חוזרת כל 10 דקות." },
  bloc_payplus_configured:     { title: "PayPlus לתשלומים ל-bloc (גיבוי, רק בלי Hyp)", fix: "רק כשהמסוף של bloc ב-Hyp לא מוגדר: PAYPLUS_API_KEY, PAYPLUS_SECRET_KEY, PAYPLUS_PAYMENT_PAGE_UID ב-Vercel של bloc." },
  bloc_payplus_live:           { title: "PayPlus במצב אמיתי (לא sandbox)", fix: "להסיר PAYPLUS_SANDBOX=true ב-Vercel של bloc." },
  bloc_webhook_token_secret:   { title: "סוד אימות webhooks של תשלומים", fix: "WEBHOOK_TOKEN_SECRET (32+ תווים) ב-Vercel של bloc." },
  bloc_insecure_webhooks_off:  { title: "webhooks לא מאומתים כבויים", fix: "להסיר ALLOW_INSECURE_WEBHOOKS מ-Vercel של bloc." },
  bloc_credentials_encryption: { title: "הצפנת מפתחות הסליקה של הבניינים", fix: "MESHULAM_ENCRYPTION_KEY ב-Vercel של bloc (לא להחליף ערך קיים — המפתחות השמורים מוצפנים בו)." },
  // KEYS-1: לא מוגדר — תקין (פרטי הבנק נשמרים במפתח הישן, כמו עד היום); פגום — אדום. המצב והספירות — בכרטיס "מפתחות הצפנה".
  bloc_supplier_bank_keys:     { title: "מפתח ההצפנה של פרטי הבנק של ספקים", fix: "ENCRYPTION_KEYS_SUPPLIER_BANK ב-Vercel של bloc: kid:64hex מופרדים בפסיק (הראשון הוא הנוכחי, מזהים ייחודיים), ואז Redeploy. עד התיקון פרטי בנק חדשים נשמרים במפתח הישן." },
  bloc_cron_secret:            { title: "סוד משימות מתוזמנות (cron)", fix: "CRON_SECRET (16+ תווים) ב-Vercel של bloc." },
  bloc_admin_2fa_secret:       { title: "סוד אימות דו-שלבי של ועד", fix: "ADMIN_2FA_SECRET (32+ תווים) ב-Vercel של bloc." },
  bloc_rate_limit:             { title: "הגבלת קצב משותפת (Upstash)", fix: "UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN ב-Vercel של bloc." },
  bloc_push:                   { title: "התראות Push (VAPID)", fix: "NEXT_PUBLIC_VAPID_PUBLIC_KEY + VAPID_PRIVATE_KEY ב-Vercel של bloc." },
  // PANEL-PAY א1: bloc בודק רק את RESEND_API_KEY (השולח — ברירת מחדל).
  bloc_email:                  { title: "שליחת מיילים (Resend)", fix: "RESEND_API_KEY ב-Vercel של bloc (RESEND_FROM — רשות; בלעדיו נשלח מ-bloc <alerts@blocvaad.co.il>)." },
  bloc_queue:                  { title: "תור שליחה (QStash)", fix: "QSTASH_TOKEN + QSTASH_CURRENT_SIGNING_KEY + QSTASH_NEXT_SIGNING_KEY ב-Vercel של bloc." },
  bloc_whatsapp:               { title: "WhatsApp (Twilio) — אופציונלי", fix: "TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN / TWILIO_WHATSAPP_FROM — רק אם רוצים תזכורות WhatsApp.", known: true },
  bloc_ai:                     { title: "עוזר AI — אופציונלי", fix: "OPENAI_API_KEY — רק אם העוזר אמור לפעול.", known: true },
  // SEC-BACKUP-1 (bloc, החלטות 819–820): הגיבוי היומי — מוצפן ל-Cloudflare R2, וחובה (אין יותר GitHub)
  bloc_backup:                 { title: "גיבוי יומי מוצפן (R2)", fix: "ב-Vercel של bloc: BACKUP_AGE_RECIPIENT (המפתח הציבורי מ-rage-keygen, age1…), BACKUP_R2_ENDPOINT (רק עד .com, בלי שם הדלי), BACKUP_R2_BUCKET (רק שם הדלי), BACKUP_R2_ACCESS_KEY_ID, BACKUP_R2_SECRET_ACCESS_KEY — ואז Redeploy (docs/RESTORE_VERIFY.md). המפתח הפרטי לא נכנס לשום משתנה." },
  // bloc LEGAL-1 (החלטה 911; הבעלים 02/12: "מקום מוכן, מוסתר עד שאמלא"): תזכורת לפני ההשקה — מה שמוסתר במסמכים עד שימולא.
  bloc_legal_details:          { title: "פרטי המפעיל, מיילים ייעודיים ורכז נגישות", fix: "למלא ב-bloc בקובץ src/lib/legal/legalInfo.ts (OPERATOR, CONTACT_DEDICATED, ACCESSIBILITY_COORDINATOR, ACCESSIBILITY_REVIEWED_ISO) ולפרוס. עד אז הם מוסתרים במסמכים." },
  bloc_arrival_code_secret:    { title: "סוד קוד ההגעה — אופציונלי", fix: "ARRIVAL_CODE_SECRET (32+ תווים) ב-Vercel של bloc — בלעדיו קוד ההגעה נחתם במפתח ה-service role.", known: true },
};

/** שורות תצורה מ-bloc (/api/internal/health) — רק שורות בצורה הנכונה ועם מפתח bloc_. */
export function blocHealthRows(data: unknown): HealthRow[] {
  const checks = (data as { checks?: unknown } | null)?.checks;
  if (!Array.isArray(checks)) return [];
  return checks
    .filter((c): c is { check_key: string; ok: boolean; detail?: unknown } =>
      !!c && typeof (c as { check_key?: unknown }).check_key === "string"
      && (c as { check_key: string }).check_key.startsWith("bloc_")
      && typeof (c as { ok?: unknown }).ok === "boolean")
    .map((c) => ({ check_key: c.check_key, ok: c.ok, detail: typeof c.detail === "string" ? c.detail.slice(0, 200) : null }));
}

export function healthSummary(rows: HealthRow[]): { ok: number; failed: number; knownOpen: number } {
  let ok = 0, failed = 0, knownOpen = 0;
  for (const r of rows) {
    if (r.ok) ok++;
    else if (HEALTH_CHECKS[r.check_key]?.known) knownOpen++;
    else failed++;
  }
  return { ok, failed, knownOpen };
}
