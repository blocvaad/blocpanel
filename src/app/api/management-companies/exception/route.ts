// src/app/api/management-companies/exception/route.ts — bloc ENTRY-2 (שלב 11; החלטה 1287; הבעלים 10/12 21:03: "אופציה לאשר חריגים שלא
// הביאו את כל האישורים... רק לאדמין... ישאל אותו אם הוא בטוח, ואם כן ישלח לו קוד למייל... ורק אז החברת ניהול תפתח").
//
// POST { action: 'send', id }  — אחרי "בטוח?": קוד חד-פעמי בן 6 ספרות למייל של מי שמבקש (lib/otp, purpose 'exception', קשור לחברה —
//   קוד של חברה אחת לא מאשר אחרת), עם שם החברה ומה חסר. רק כשבאמת חסר משהו (אחרת: "אפשר לאשר רגיל"). עד 3 ל-10 דקות.
// POST { action: 'approve', id, code, reason, expected_status, seen_details_at, verification, note } — הקוד נבדק (5 ניסיונות, 10 דקות,
//   שימוש אחד: CAS), ורק אז האישור עובר ל-bloc כמו אישור רגיל, עם docs_exception { reason } — bloc בודק שוב שזה סופר-אדמין ושרשימת
//   הבדיקה מלאה, מאשר, ורושם את החריגה ביומן (הסיבה ומה היה חסר).
// הרשאה: management.exception (סופר-אדמין בלבד). יומן הפאנל: הקוד נשלח / ננעל / אישור חריג. הקוד לא נרשם בשום מקום.
import { NextResponse } from "next/server";
import { guard } from "@/lib/guard";
import { auditLog } from "@/lib/auth";
import { adminClient } from "@/lib/supabase";
import { callBloc } from "@/lib/blocApi";
import { otpRatelimit, otpTriesRatelimit } from "@/lib/ratelimit";
import { sendExceptionCode } from "@/lib/email";
import { maskEmail } from "@/lib/mask";
import { firstIp } from "@/lib/moneyActions";
import { managementExceptionSchema, parseBody } from "@/lib/validation";
import { businessKind } from "@/lib/companies";
import { checkOtp, issueOtp, takeOtpTry, otpErrorText, OTP_EXHAUSTED_TEXT, OTP_UNAVAILABLE_TEXT, OTP_USED_TEXT } from "@/lib/otp";
import { docItems, docsOpen, readiness, type CompanyDocRow, type DocRequestRow } from "@/lib/companyDocuments";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const NO_STORE = { "Cache-Control": "no-store" };
const reply = (body: Record<string, unknown>, status = 200) => NextResponse.json(body, { status, headers: NO_STORE });
const READ_FAILED = "לא הצלחנו לבדוק. שום דבר לא השתנה. נסו שוב.";

/** מה חסר עכשיו לחברה (אותו חישוב כמו ב-bloc). null — לא נקרא. */
async function missingNow(id: string): Promise<{ name: string; status: string; missing: string[] } | null | "not_found"> {
  const [c, d, r] = await Promise.all([
    (adminClient as any).from("management_companies").select("id, name, status, tax_id").eq("id", id).maybeSingle(),
    (adminClient as any).from("management_company_documents").select("id, kind, status, content_type, size_bytes, review_note, reviewed_at, file_removed_at, created_at").eq("company_id", id).limit(200),
    (adminClient as any).from("management_company_doc_requests").select("id, kind, note, status, requested_at").eq("company_id", id).limit(100),
  ]);
  if (c.error || d.error || r.error) return null;
  if (!c.data) return "not_found";
  const items = docItems(businessKind(c.data.tax_id), (d.data ?? []) as CompanyDocRow[], (r.data ?? []) as DocRequestRow[]);
  return { name: String(c.data.name ?? "החברה"), status: String(c.data.status), missing: readiness(items).missing };
}

export async function POST(req: Request) {
  const g = await guard({ permission: "management.exception" });
  if (!g.ok) return g.response;
  const s = g.session;
  const p = await parseBody(req, managementExceptionSchema);
  if (!p.ok) return p.response;
  const body = p.data;
  const ip = firstIp(req.headers.get("x-forwarded-for"));

  if (body.action === "send") {
    const now = await missingNow(body.id);
    if (now === null) return reply({ error: READ_FAILED, code: "read_failed" }, 503);
    if (now === "not_found") return reply({ error: "החברה לא נמצאה. רעננו את הרשימה.", code: "not_found" }, 404);
    if (!docsOpen(now.status)) return reply({ error: "אפשר לאשר רק בקשה שבבדיקה או שלא אושרה. רעננו את הרשימה.", code: "not_open" }, 409);
    if (!now.missing.length) return reply({ error: "כל המסמכים שחובה כבר אושרו. אפשר לאשר את החברה רגיל.", code: "not_needed" }, 409);
    let allowed = false;
    try { allowed = (await otpRatelimit.limit(`exception-send:${s.id}`)).success === true; } catch { allowed = false; }
    if (!allowed) return reply({ error: "נשלחו יותר מדי קודים. נסו שוב בעוד 10 דקות.", code: "rate_limited" }, 429);
    if (!process.env.RESEND_API_KEY && process.env.NODE_ENV === "production") {
      console.error("[exception] RESEND_API_KEY missing");
      return reply({ error: "שירות המייל אינו מוגדר. פנו למנהל המערכת.", code: "email_not_configured" }, 503);
    }
    const otp = issueOtp({ adminId: s.id, purpose: "exception", scope: body.id });
    const { error } = await adminClient.from("panel_admins").update({ otp_code: otp.stored, otp_expires: otp.expiresAt }).eq("id", s.id);
    if (error) return reply({ error: "לא הצלחנו ליצור קוד. נסו שוב.", code: "write_failed" }, 503);
    const sent = await sendExceptionCode(s.email, { otp: otp.code, company: now.name, missing: now.missing });
    if (!sent.ok) {
      console.error("[exception] email failed");
      if (process.env.NODE_ENV !== "production") return reply({ ok: true, sent_to: maskEmail(s.email), expires_at: otp.expiresAt, missing: now.missing, dev_code: otp.code });
      return reply({ error: "שליחת הקוד במייל נכשלה. נסו שוב בעוד רגע.", code: "email_failed" }, 502);
    }
    await auditLog(s, "MANAGEMENT_EXCEPTION_CODE_SENT", "management_company", body.id, { missing: now.missing }, ip);
    return reply({ ok: true, sent_to: maskEmail(s.email), expires_at: otp.expiresAt, missing: now.missing });
  }

  // ── approve: הקוד, ורק אז bloc ──
  const { data: row, error: readError } = await adminClient.from("panel_admins").select("otp_code, otp_expires").eq("id", s.id).maybeSingle();
  if (readError) return reply({ error: READ_FAILED, code: "read_failed" }, 503);
  const pre = checkOtp({ adminId: s.id, purpose: "exception", scope: body.id, code: body.code, stored: row?.otp_code, expiresAt: row?.otp_expires });
  if (pre === "format" || pre === "none" || pre === "other_purpose" || pre === "expired") {
    return reply({ error: otpErrorText(pre), code: pre === "other_purpose" ? "none" : pre }, 400);
  }
  const stored = row!.otp_code as string;
  const t = await takeOtpTry(otpTriesRatelimit, s.id, "exception", stored);
  if (!t.ok) {
    if (t.reason === "unavailable") return reply({ error: OTP_UNAVAILABLE_TEXT, code: "unavailable" }, 503);
    await adminClient.from("panel_admins").update({ otp_code: null, otp_expires: null }).eq("id", s.id).eq("otp_code", stored);
    await auditLog(s, "MANAGEMENT_EXCEPTION_LOCKED", "management_company", body.id, {}, ip);
    return reply({ error: OTP_EXHAUSTED_TEXT, code: "too_many_tries" }, 429);
  }
  if (pre === "wrong") {
    if (t.remaining <= 0) {
      await adminClient.from("panel_admins").update({ otp_code: null, otp_expires: null }).eq("id", s.id).eq("otp_code", stored);
      await auditLog(s, "MANAGEMENT_EXCEPTION_LOCKED", "management_company", body.id, {}, ip);
    }
    return reply({ error: otpErrorText("wrong", t.remaining), code: "wrong", remaining: t.remaining }, 400);
  }
  // שימוש אחד: מנקים רק אם הערך השמור עוד זהה — שתי בקשות עם אותו קוד, רק אחת ממשיכה ל-bloc.
  const { data: used, error: useError } = await adminClient.from("panel_admins")
    .update({ otp_code: null, otp_expires: null }).eq("id", s.id).eq("otp_code", stored).select("id");
  if (useError) return reply({ error: READ_FAILED, code: "write_failed" }, 503);
  if (!Array.isArray(used) || used.length === 0) return reply({ error: OTP_USED_TEXT, code: "used" }, 400);

  const r = await callBloc("/api/internal/management-companies", {
    action: "approve", company_id: body.id, expected_status: body.expected_status, seen_details_at: body.seen_details_at,
    verification: body.verification, ...(body.note ? { panel_note: body.note } : {}), docs_exception: { reason: body.reason },
    actor: { id: s.id, email: s.email, role: s.role },
  });
  if (!r.ok) {
    if (r.code === "TIMEOUT" || r.code === "NETWORK") {
      await auditLog(s, "MANAGEMENT_DECISION_UNKNOWN", "management_company", body.id, {
        action: "approve", exception: true, from: body.expected_status, outcome: "unknown", error: r.code, reason: body.reason,
      }, ip);
    }
    return reply({ error: r.error, code: r.code }, r.status);
  }
  const ex = (r.data.docs_exception ?? null) as { missing?: unknown } | null;
  await auditLog(s, "MANAGEMENT_APPROVE_EXCEPTION", "management_company", body.id, {
    company: r.data.company_name ?? null, from: r.data.previous_status ?? body.expected_status, to: r.data.status ?? null, reason: body.reason,
    missing: Array.isArray(ex?.missing) ? ex!.missing : [], exception: !!ex, ...(body.note ? { note: body.note } : {}),
    notified: r.data.notified ?? null, email: r.data.email ?? null,
  }, ip);
  return reply({ ok: true, ...r.data });
}
