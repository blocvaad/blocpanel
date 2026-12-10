// src/app/api/management-companies/route.ts
//
// GET   — חברות הניהול, עם מה שצוות bloc צריך כדי להחליט (186: כתובת משרד, היקף תיק, מתי נשלחה; 187: מתי
//         פרטי הבקשה השתנו, מתי הוחלט), הבעלים והבניין שלו, והמסלול. canDecide — האם המשתמש רשאי להחליט.
//         ?history=<id> — מה קרה עם חברה אחת (lib/companies.companyHistory): היומן של bloc (שורה אחת לפעולה —
//         lib/blocAudit.oneEntryPerAction) ויומן הפאנל.
// PATCH — ההחלטה (bloc REG-2): אישור / דחייה / השעיה / ביטול השעיה. הפאנל לא כותב ל-DB: הבקשה נחתמת ונשלחת
//         ל-bloc (/api/internal/management-companies), שמחליט על המצב שנראה כאן (SQL 187) ושולח לבעלים הודעה
//         באפליקציה, Push ומייל. עד עכשיו הפאנל קרא בעצמו ל-admin_set_management_status (126) ושלח הודעה משלו —
//         בלי לבדוק מה המצב, עם אימוג'י, ובלי מייל.
//
// bloc MGMT-TRUST (שלב 11, החלטה 1235): אישור — עם רשימת הבדיקה (ארבע חובה, שתיים רשות; bloc עוצר אישור בלי אחת מהחובה,
//         ורושם את האימות לשנה); verify — אימות של חברה פעילה (חברה מלפני 294, או שהאימות שלה פג), בלי שינוי מצב.
//         GET מחזיר גם verified_at / verification_due_at (בלי 294 — בלי השדות, הרשימה לא נשברת).
//
// הרשאה: management.approve (admin, superadmin). כל החלטה נרשמת גם ביומן הפאנל (MANAGEMENT_*).
import { NextResponse } from "next/server";
import { guard } from "@/lib/guard";
import { parseBody, managementActionSchema } from "@/lib/validation";
import { auditLog } from "@/lib/auth";
import { adminClient } from "@/lib/supabase";
import { callBloc } from "@/lib/blocApi";
import { can } from "@/lib/permissions";
import { checkLiveSubscription, openStopTask } from "@/lib/liveSubscriptionFlow";
import { companyHistory, type BlocAuditRow, type PanelAuditRow } from "@/lib/companies";
import { oneEntryPerAction } from "@/lib/blocAudit";
import { maskEmail, maskId, maskPhone } from "@/lib/mask";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const COMPANY_COLUMNS = [
  "id, name, invite_code, phone, email, description, tax_id, coverage_areas, status, created_at, owner_id",
  "office_address, portfolio_size, submitted_at, reject_reason, details_updated_at, decided_at",
].join(", ");
// MGMT-TRUST (294): מתי אומתה ועד מתי. עמודה שעוד לא קיימת (294 לא רץ) — הקריאה חוזרת בלעדיהן.
const VERIFY_COLUMNS = "verified_at, verification_due_at";
const missingColumn = (e: unknown) => ["42703", "PGRST204"].includes(String((e as { code?: string } | null)?.code ?? ""));

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function history(id: string) {
  const [bloc, panel] = await Promise.all([
    (adminClient as any).from("audit_logs").select("id, action, created_at, details")
      .eq("target_type", "management_company").eq("target_id", id).order("created_at", { ascending: false }).limit(40),
    (adminClient as any).from("panel_audit_logs").select("id, action, created_at, admin_email, metadata")
      .eq("entity_id", id).like("action", "MANAGEMENT_%").order("created_at", { ascending: false }).limit(40),
  ]);
  if (bloc.error || panel.error) {
    console.error("[management-companies history]", bloc.error ?? panel.error);
    return NextResponse.json({ error: "טעינת ההיסטוריה נכשלה" }, { status: 500 });
  }
  // bloc 366: מסלול לחברה נרשם בשתי שורות עם אותו details.ref — מוצגת אחת (הפנימית, עם איש הצוות וההערה).
  return NextResponse.json({ history: companyHistory(oneEntryPerAction((bloc.data ?? []) as BlocAuditRow[]), (panel.data ?? []) as PanelAuditRow[]) });
}

export async function GET(req: Request) {
  const g = await guard();
  if (!g.ok) return g.response;

  const historyOf = new URL(req.url).searchParams.get("history");
  if (historyOf !== null) {
    if (!UUID.test(historyOf)) return NextResponse.json({ error: "מזהה לא תקין" }, { status: 400 });
    return history(historyOf);
  }

  let { data: companies, error } = await (adminClient as any)
    .from("management_companies")
    .select(`${COMPANY_COLUMNS}, ${VERIFY_COLUMNS}`)
    .order("created_at", { ascending: false });
  if (error && missingColumn(error)) {
    ({ data: companies, error } = await (adminClient as any)
      .from("management_companies")
      .select(COMPANY_COLUMNS)
      .order("created_at", { ascending: false }));
  }

  if (error) {
    console.error("[management-companies GET]", error);
    return NextResponse.json({ error: "טעינת חברות הניהול נכשלה. אם זה אחרי עדכון, ודאו ש-SQL 187 רץ ב-Supabase." }, { status: 500 });
  }

  const canDecide = can(g.session.role, "management.approve");
  // bloc PANEL-OPS-1 (החלטה 917): פרטי הקשר (טלפון, מייל, מייל הבעלים) — לפי contact.read (גם תמיכה); ח.פ. וקוד ההזמנה —
  // רק למי שמחליט על חברות. הערות הצוות — staff_notes.manage.
  const canContact = can(g.session.role, "contact.read");
  const canNotes = can(g.session.role, "staff_notes.manage");
  // bloc ENTRY-2 (1287): אישור חריג בלי כל המסמכים — סופר-אדמין בלבד (management.exception)
  const canException = can(g.session.role, "management.exception");
  if (!companies?.length) return NextResponse.json({ companies: [], canGrant: g.session.role === "superadmin", canDecide, canNotes, canException });

  const ownerIds = [...new Set((companies as any[]).map((c: any) => c.owner_id).filter(Boolean))];
  const { data: profiles } = await (adminClient as any)
    .from("profiles")
    .select("id, full_name, email, building_id")
    .in("id", ownerIds);

  // הבניין של הבעלים — שאילתה נפרדת (בין profiles ל-buildings יש יותר מקשר אחד; embed היה דו-משמעי).
  const buildingIds = [...new Set((profiles ?? []).map((p: any) => p.building_id).filter(Boolean))];
  const { data: buildings } = buildingIds.length
    ? await (adminClient as any).from("buildings").select("id, name").in("id", buildingIds)
    : { data: [] };
  const buildingName: Record<string, string> = {};
  (buildings ?? []).forEach((b: any) => { buildingName[b.id] = b.name; });

  const profileMap: Record<string, any> = {};
  (profiles ?? []).forEach((p: any) => { profileMap[p.id] = { ...p, building_name: p.building_id ? buildingName[p.building_id] ?? null : null }; });

  // מסלול, ניסיון, חסד ומספר בניינים (125). בלי המיגרציה — בלי המידע, לא שגיאה.
  const { data: billingRows } = await (adminClient as any).rpc("panel_company_billing");
  const billingMap: Record<string, any> = {};
  (billingRows ?? []).forEach((b: any) => { billingMap[b.company_id] = b; });

  // א3-1 (bloc): מי שרק רואה (viewer — בלי management.approve) מקבל את פרטי הקשר, ה-ח.פ. וקוד ההזמנה מוסתרים, כמו ברשימת
  // האנשים (lib/mask). עד עכשיו כל תפקיד בפאנל קיבל כאן הכל.
  const enriched = (companies as any[]).map((c: any) => {
    const owner = profileMap[c.owner_id] ?? null;
    const row = { ...c, owner, billing: billingMap[c.id] ?? null };
    if (canDecide) return row;
    const contact = canContact ? {} : {
      phone: maskPhone(c.phone), email: maskEmail(c.email), owner: owner ? { ...owner, email: maskEmail(owner.email) } : null,
    };
    return { ...row, tax_id: maskId(c.tax_id), invite_code: null, ...contact };
  });

  return NextResponse.json({ companies: enriched, canGrant: g.session.role === "superadmin", canDecide, canNotes, canException });
}

const AUDIT: Record<string, string> = {
  approve: "MANAGEMENT_APPROVE", reject: "MANAGEMENT_REJECT", suspend: "MANAGEMENT_SUSPEND", reactivate: "MANAGEMENT_REACTIVATE",
  verify: "MANAGEMENT_VERIFY",
};

/** מה סומן ברשימת הבדיקה (ליומן הפאנל — שמות הבדיקות בלבד). */
const checkedKeys = (v: unknown): string[] => {
  const c = (v as { checks?: Record<string, unknown> } | null)?.checks;
  return c && typeof c === "object" ? Object.entries(c).filter(([, on]) => on === true).map(([k]) => k) : [];
};
/** האימות שבתשובה של bloc (אישור / אימות): נשמר ועד מתי, או שלא. */
const verifyOutcome = (data: Record<string, unknown>): { verified: boolean; due_at: string | null } | null => {
  const v = data.verification as Record<string, unknown> | undefined;
  if (!v || typeof v !== "object") return null;
  return { verified: v.ok === true, due_at: typeof v.due_at === "string" ? v.due_at : null };
};

const firstIp = (h: string | null) => (h ? h.split(",")[0]?.trim() || undefined : undefined);

export async function PATCH(req: Request) {
  const g = await guard({ permission: "management.approve" });
  if (!g.ok) return g.response;
  const s = g.session;

  const p = await parseBody(req, managementActionSchema);
  if (!p.ok) return p.response;
  // confirm_live_subscription שייך לפאנל: לא עובר ל-bloc של ההחלטה (הסכמה שלו strict).
  // MGMT-TRUST: לאימות (verify) אין תיעוד נפרד ואין מצב צפוי — התיעוד שלו בתוך verification.
  const { id, ...restAll } = p.data;
  const { confirm_live_subscription: confirmLive, note, ...rest } = restAll as typeof restAll & { confirm_live_subscription?: true; note?: string };

  // BILL-1b (החלטה 319): השעיית חברה עם מנוי חי — עוצרים ושואלים, לפני כל החלטה.
  let liveConfirmed = false;
  if (rest.action === "suspend") {
    const chk = await checkLiveSubscription(adminClient, { type: "management_company", id }, "suspend", confirmLive === true, s.role);
    if ("response" in chk) return chk.response;
    liveConfirmed = chk.live;
  }

  const r = await callBloc("/api/internal/management-companies", {
    ...rest, company_id: id, ...(note ? { panel_note: note } : {}), actor: { id: s.id, email: s.email, role: s.role },
  });
  if (!r.ok) {
    // bloc לא ענה בזמן / שגיאת רשת: ייתכן שההחלטה נשמרה שם (ההודעה, המייל והיומן של bloc רצים לפני התשובה).
    // נרשם ביומן הפאנל שלא ידוע — כדי שיומן הפאנל לא יחסיר החלטה שבוצעה.
    if (r.code === "TIMEOUT" || r.code === "NETWORK") {
      await auditLog(s, "MANAGEMENT_DECISION_UNKNOWN", "management_company", id, {
        action: rest.action, from: "expected_status" in rest ? rest.expected_status : null, outcome: "unknown", error: r.code,
        ...("reason" in rest ? { reason: rest.reason } : {}), ...(note ? { note } : {}),
      }, firstIp(req.headers.get("x-forwarded-for")));
    }
    return NextResponse.json({ error: r.error, code: r.code }, { status: r.status });
  }

  const stopTask = liveConfirmed ? await openStopTask({ type: "management_company", id }, "company_suspended", s.email) : null;
  const verifyResult = rest.action === "approve" || rest.action === "verify" ? verifyOutcome(r.data) : null;
  await auditLog(s, AUDIT[rest.action] ?? "MANAGEMENT_DECISION", "management_company", id, {
    action: rest.action,
    company: r.data.company_name ?? null,
    from: r.data.previous_status ?? ("expected_status" in rest ? rest.expected_status : null),
    to: r.data.status ?? null,
    ...("verification" in rest ? { checks: checkedKeys(rest.verification), ...(verifyResult ?? {}) } : {}),
    ...("reason" in rest ? { reason: rest.reason } : {}),
    ...(note ? { note } : {}),
    notified: r.data.notified ?? null,
    email: r.data.email ?? null,
    ...(liveConfirmed ? { live_subscription: true, stop_task: stopTask } : {}),
  }, firstIp(req.headers.get("x-forwarded-for")));
  if (stopTask === "failed") {
    await auditLog(s, "MANAGEMENT_SUSPEND_STOP_TASK_FAILED", "management_company", id, { company: r.data.company_name ?? null, live_subscription: true }, firstIp(req.headers.get("x-forwarded-for")));
  }

  return NextResponse.json({ ok: true, ...r.data, ...(rest.action === "suspend" ? { stop_task: stopTask ?? "none" } : {}) });
}
