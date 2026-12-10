// src/app/api/management-companies/invites/route.ts
//
// bloc MGMT-TRUST (שלב 11; ההחלטה של הבעלים 09/12 19:08: "רק בהזמנה מהפאנל"; bloc החלטות 1231, 1236) — חברת ניהול נפתחת ב-bloc רק
// עם קוד הזמנה של צוות bloc.
// GET  — הפניות (ועד שמבקש להזמין את החברה שלו; חברה שהשאירה פרטים בלי קוד): הפתוחות כולן, ומה שטופל ב-30 הימים האחרונים;
//        וההזמנות של 60 הימים האחרונים (הזמנה בתוקף עד 60 יום לכל היותר). בלי הטביעה של הקוד (bloc לא מחזיר אותה בכלל).
//        viewer / תמיכה: בלי טלפון ומייל (contact.read), ובלי מי פתח את הפנייה. קריאה שנכשלה — 503 עם הודעה, לא "אין פניות".
// POST — management.approve: הזמנה (create; הקוד והקישור חוזרים פעם אחת, לא נשמרים ולא נרשמים ביומן), ביטול הזמנה (revoke),
//        מצב פנייה (lead). הפאנל לא כותב ל-DB: הבקשה נחתמת ונשלחת ל-bloc (/api/internal/management-invites). כל פעולה ביומן
//        הפאנל (MANAGEMENT_INVITE_* / MANAGEMENT_LEAD_STATUS), בלי הקוד.
//        bloc ENTRY-1: הזמנה חדשה — סופר-אדמין בלבד (management.invite; bloc מסרב גם הוא). ה-GET אומר למסך אם להציג אותה (canInvite).
import { NextResponse } from "next/server";
import { guard } from "@/lib/guard";
import { parseBody, companyInviteSchema } from "@/lib/validation";
import { auditLog } from "@/lib/auth";
import { adminClient } from "@/lib/supabase";
import { callBloc } from "@/lib/blocApi";
import { can } from "@/lib/permissions";
import { maskEmail, maskPhone } from "@/lib/mask";
import { sortLeads, type Invite, type Lead } from "@/lib/companyTrust";

export const dynamic = "force-dynamic";

const LEAD_COLS = "id, source, building_id, opened_by, company_name, contact_name, contact_phone, contact_email, note, status, status_note, status_by, status_at, created_at";
const INVITE_COLS = "id, company_name, contact_name, contact_phone, contact_email, note, lead_id, created_by_email, created_at, expires_at, used_at, company_id, revoked_at";
const DAY_MS = 24 * 60 * 60 * 1000;
const NOT_LOADED = "הפניות וההזמנות לא נטענו מ-bloc. אם זה אחרי עדכון, ודאו ש-SQL 294 רץ ב-Supabase.";
const firstIp = (h: string | null) => (h ? h.split(",")[0]?.trim() || undefined : undefined);

export async function GET() {
  const g = await guard();
  if (!g.ok) return g.response;
  const canDecide = can(g.session.role, "management.approve");
  const canInvite = can(g.session.role, "management.invite");
  const canContact = can(g.session.role, "contact.read");

  const now = Date.now();
  const [open, done, inv] = await Promise.all([
    (adminClient as any).from("management_company_leads").select(`${LEAD_COLS}, buildings(name)`).in("status", ["new", "contacted"])
      .order("created_at", { ascending: true }).limit(300),
    (adminClient as any).from("management_company_leads").select(`${LEAD_COLS}, buildings(name)`).in("status", ["invited", "closed"])
      .gte("status_at", new Date(now - 30 * DAY_MS).toISOString()).order("status_at", { ascending: false }).limit(100),
    (adminClient as any).from("management_company_invites").select(INVITE_COLS).gte("created_at", new Date(now - 60 * DAY_MS).toISOString())
      .order("created_at", { ascending: false }).limit(200),
  ]);
  const error = open.error ?? done.error ?? inv.error;
  if (error) {
    console.error("[management-companies/invites GET]", error.code ?? "", error.message ?? "");
    return NextResponse.json({ error: NOT_LOADED, leads: [], invites: [], canDecide, canInvite }, { status: 503 });
  }

  const rows = [...((open.data ?? []) as any[]), ...((done.data ?? []) as any[])];
  // מי פתח את הפנייה (חבר/ת ועד / מי שנרשם/ה מהחברה) — רק למי שמחליט, כמו בבקשות לבניין בלי ועד
  const peopleIds = canDecide ? [...new Set(rows.map((r) => r.opened_by).filter(Boolean))] : [];
  const pp = peopleIds.length ? await (adminClient as any).from("profiles").select("id, full_name").in("id", peopleIds) : { data: [], error: null };
  const people = new Map(((pp.error ? [] : pp.data ?? []) as any[]).map((p) => [p.id, p.full_name ?? null]));

  const contact = (phone: string | null, email: string | null) =>
    canContact ? { contact_phone: phone ?? null, contact_email: email ?? null } : { contact_phone: maskPhone(phone), contact_email: maskEmail(email) };

  const leads: (Lead & { opened_by_name: string | null })[] = rows.map((r) => ({
    id: r.id, source: r.source, status: r.status, created_at: r.created_at,
    building: r.building_id ? { id: r.building_id, name: r.buildings?.name ?? null } : null,
    company_name: r.company_name, contact_name: r.contact_name ?? null, ...contact(r.contact_phone, r.contact_email), note: r.note ?? null,
    status_note: r.status_note ?? null, status_by: canDecide ? r.status_by ?? null : null, status_at: r.status_at ?? null,
    opened_by_name: canDecide && r.opened_by ? people.get(r.opened_by) ?? null : null,
  }));
  const invites: Invite[] = ((inv.data ?? []) as any[]).map((i) => ({
    id: i.id, company_name: i.company_name, contact_name: i.contact_name ?? null, ...contact(i.contact_phone, i.contact_email), note: i.note ?? null,
    lead_id: i.lead_id ?? null, created_by_email: canDecide ? i.created_by_email ?? null : null, created_at: i.created_at, expires_at: i.expires_at,
    used_at: i.used_at ?? null, company_id: i.company_id ?? null, revoked_at: i.revoked_at ?? null,
  }));
  return NextResponse.json({ leads: sortLeads(leads), invites, canDecide, canInvite }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  const g = await guard({ permission: "management.approve" });
  if (!g.ok) return g.response;
  const s = g.session;
  const p = await parseBody(req, companyInviteSchema);
  if (!p.ok) return p.response;
  const body = p.data;
  // bloc ENTRY-1: הזמנה חדשה — סופר-אדמין בלבד, לפני כל קריאה ל-bloc (שמסרב גם הוא)
  if (body.action === "create" && !can(s.role, "management.invite"))
    return NextResponse.json({ error: "רק סופר-אדמין שולח הזמנה לחברת ניהול.", code: "SUPERADMIN_ONLY" }, { status: 403 });
  const ip = firstIp(req.headers.get("x-forwarded-for"));

  const r = await callBloc("/api/internal/management-invites", { ...body, actor: { id: s.id, email: s.email, role: s.role } });
  if (!r.ok) {
    // bloc לא ענה בזמן: ייתכן שההזמנה נוצרה — הקוד לא יחזור, אז אומרים לבדוק ברשימה (ולבטל אותה לפני הזמנה חדשה).
    if (r.code === "TIMEOUT" || r.code === "NETWORK") {
      await auditLog(s, "MANAGEMENT_INVITE_UNKNOWN", body.action === "lead" ? "management_lead" : "management_invite",
        body.action === "create" ? body.lead_id ?? undefined : body.action === "revoke" ? body.invite_id : body.lead_id,
        { action: body.action, outcome: "unknown", error: r.code, ...(body.action === "create" ? { company: body.company_name } : {}) }, ip);
      if (body.action === "create") {
        return NextResponse.json({
          error: "לא התקבלה תשובה מ-bloc. ייתכן שההזמנה נוצרה בלי שקיבלנו את הקוד: רעננו, ואם היא ברשימה, בטלו אותה וצרו חדשה.",
          code: r.code,
        }, { status: r.status });
      }
    }
    return NextResponse.json({ error: r.error, code: r.code, ...(r.data?.field ? { field: r.data.field } : {}) }, { status: r.status });
  }

  if (body.action === "create") {
    // הקוד והקישור — רק בתשובה למי שיצר; היומן בלי הקוד
    await auditLog(s, "MANAGEMENT_INVITE_CREATED", "management_invite", String(r.data.invite_id ?? ""), {
      company: body.company_name, lead_id: body.lead_id ?? null, expires_at: r.data.expires_at ?? null,
      contact: { phone: !!body.contact_phone, email: !!body.contact_email },
    }, ip);
    return NextResponse.json({
      ok: true, code: r.data.code, url: r.data.url, invite_id: r.data.invite_id, expires_at: r.data.expires_at,
    }, { headers: { "Cache-Control": "no-store" } });
  }
  if (body.action === "revoke") {
    await auditLog(s, "MANAGEMENT_INVITE_REVOKED", "management_invite", body.invite_id, {}, ip);
    return NextResponse.json({ ok: true, invite_id: body.invite_id });
  }
  await auditLog(s, "MANAGEMENT_LEAD_STATUS", "management_lead", body.lead_id, {
    status: body.status, ...(body.status_note?.trim() ? { note: body.status_note.trim() } : {}),
  }, ip);
  return NextResponse.json({ ok: true, lead_id: body.lead_id, status: body.status });
}
