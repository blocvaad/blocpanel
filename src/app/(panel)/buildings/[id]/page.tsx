import { adminClient } from "@/lib/supabase";
import { requirePageSession } from "@/lib/pageAuth";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Wrench, CreditCard, FileText, Pencil, UserCheck } from "@/components/icons";
import { Avatar, Pulse, Quiet, Row, Rows, Sec, St, ils } from "@/components/ui/kit";
import { CopyCode } from "@/components/ui/kitClient";
import BuildingActions from "@/components/ui/BuildingActions";
import { buildingEntitlementView, type BuildingBillingFacts, type Tone } from "@/lib/entitlementView";
import { paymentStatusLabel, paymentStatusBadge } from "@/lib/paymentStatus";
import { planLabel } from "@/lib/plans";
import { loadBuildingMembers } from "@/lib/people";
import { isMissingRpc } from "@/lib/rpc";
import { aiCreditsView, aiIncluded, aiIsWeekly, aiWeeklyFor, type AIQuotaStatus } from "@/lib/aiCredits";
import AICreditsCard from "@/components/ui/AICreditsCard";
import BuildingPlanCard from "@/components/ui/BuildingPlanCard";
import BillingFactsCard from "@/components/ui/BillingFactsCard";
import TrialExtendCard from "@/components/ui/TrialExtendCard";
import StaffNotes from "@/components/ui/StaffNotes";
import { can } from "@/lib/permissions";
import { loadExtensions, trialState } from "@/lib/trialExtend";
import {
  planFactsFrom, planEvents, grantOrigin, ORIGIN_ACTIONS,
  type AuditRow, type BuildingPlanInfo, type GrantOrigin, type PlanHistory,
} from "@/lib/buildingPlan";
export const dynamic = "force-dynamic";

export default async function BuildingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePageSession("buildings.read");
  const { id } = await params;

  const { data: building } = await adminClient
    .from("buildings").select("*").eq("id", id).single();
  if (!building) notFound();

  const [
    membersRes,
    { data: tickets },
    { data: payments },
    billingRes,
  ] = await Promise.all([
    // UI-R5c-1: החברים מ-building_memberships — גם מי שהבניין הזה אינו הראשי שלו (עד עכשיו: panel_tenants_view,
    // שמכיר רק בניין ראשי). כשל — נאמר, לא "אין דיירים".
    loadBuildingMembers(adminClient, { id, founder_id: (building as { founder_id?: string | null }).founder_id ?? null }),
    adminClient.from("panel_tickets_view").select("*").eq("building_id", id).order("created_at", { ascending: false }),
    adminClient.from("panel_payments_view").select("*").eq("building_id", id).order("created_at", { ascending: false }).limit(30),
    // עובדות מנוי + כיסוי חברת ניהול + האם מוגדרים סליקה וקוד דלת (125). הפאנל לא
    // קורא את המפתחות או את קוד הדלת עצמם — רק "מוגדר / לא מוגדר".
    adminClient.rpc("panel_building_billing", { p_building_id: id }),
  ]);
  // המשכיות ועד (bloc 133). לפני 133 — הטבלאות חסרות, והכרטיס פשוט לא מוצג.
  const [deputyRes, pendingRes, headRes] = await Promise.all([
    adminClient.from("committee_deputies").select("user_id, status").eq("building_id", id).maybeSingle(),
    adminClient.from("committee_successions").select("id, execute_after").eq("building_id", id).eq("status", "pending").maybeSingle(),
    building.founder_id ? adminClient.from("profiles").select("full_name").eq("id", building.founder_id).maybeSingle() : Promise.resolve({ data: null, error: null }),
  ]);
  const committeeKnown = !deputyRes.error && "founder_id" in building;
  const deputyName = deputyRes.data
    ? (await adminClient.from("profiles").select("full_name").eq("id", deputyRes.data.user_id).maybeSingle()).data?.full_name ?? "—"
    : null;
  const billing = (Array.isArray(billingRes.data) ? billingRes.data[0] : null) as (BuildingBillingFacts & {
    payment_provider: string | null; has_gateway: boolean; has_door_code: boolean; company_id: string | null;
  }) | null;
  const ent = billing ? buildingEntitlementView(billing) : null;
  // AI-1 (bloc 173) + AI-WEEK (265): הקרדיטים של השבוע לפי המסלול בפועל (Core / Plus — מכסה שבועית; Pro / חברה — תקרה, ה-AI
  // כלול). לפני 173 — "עוד לא זמין", לא 0.
  const aiPlan = ent?.effectivePlan ?? building.plan;
  const aiRes = await adminClient.rpc("ai_quota_status", {
    p_building: id, p_user: null, p_staff: true, p_pool: aiWeeklyFor(aiPlan), p_weekly: aiIsWeekly(aiPlan),
  });
  const aiState: "ok" | "missing" | "error" = aiRes.error ? (isMissingRpc(aiRes.error) ? "missing" : "error") : aiRes.data ? "ok" : "error";
  const aiView = aiState === "ok" ? aiCreditsView(aiRes.data as AIQuotaStatus, { included: aiIncluded(aiPlan) }) : null;

  // מסלול בלי חיוב (PANEL-PAY א1, החלטה 363): המסלול השמור, עובדות המנוי, ומי העניק — מיומן הפאנל של הבניין.
  // כשל בקריאה — הכרטיס אומר "לא הצלחנו", לא ריק.
  const planInfo: BuildingPlanInfo = {
    plan: (building as { plan?: string | null }).plan ?? null,
    compReason: (building as { comp_reason?: string | null }).comp_reason ?? null,
    planExpires: (building as { plan_expires?: string | null }).plan_expires ?? null,
  };
  const planAudit = await adminClient.from("panel_audit_logs").select("action, admin_email, created_at, metadata")
    .eq("entity_type", "building").eq("entity_id", id).in("action", [...ORIGIN_ACTIONS])
    .order("created_at", { ascending: false }).limit(30);
  const planEventList = planAudit.error ? null : planEvents((planAudit.data ?? []) as AuditRow[]);
  const planOrigin: GrantOrigin = planEventList ? { state: "ok", ...grantOrigin(planEventList, planInfo) } : { state: "error" };
  const planHistory: PlanHistory = planEventList ? { state: "ok", events: planEventList } : { state: "error" };

  // bloc PANEL-OPS-1 (החלטה 919): הארכת ניסיון — מצב הניסיון וההארכות הקודמות (trial_extensions, SQL 276)
  const trial = trialState(building as Parameters<typeof trialState>[0]);
  const extensions = await loadExtensions(adminClient, id);

  const openTickets    = (tickets ?? []).filter(t => t.status === "פתוח" || t.status === "open");
  const urgentTickets  = (tickets ?? []).filter(t => t.priority === "high" || t.priority === "urgent");
  const members        = membersRes.members;
  const pendingTenants = members.filter(m => m.status === "pending");
  const blockedTenants = members.filter(m => m.blocked);
  const paidAmount     = (payments ?? []).filter(p => p.status === "paid").reduce((s, p) => s + (p.amount ?? 0), 0);
  const reportedPayments = (payments ?? []).filter(p => p.status === "pending_approval");

  const ST: Record<string, { label: string; tone: "danger" | "info" | "ok" | "muted" }> = {
    "פתוח": { label: "פתוחה", tone: "danger" }, open: { label: "פתוחה", tone: "danger" },
    "בטיפול": { label: "בטיפול", tone: "info" }, in_progress: { label: "בטיפול", tone: "info" },
    "טופל": { label: "טופלה", tone: "ok" }, resolved: { label: "טופלה", tone: "ok" },
    "סגור": { label: "סגורה", tone: "muted" }, closed: { label: "סגורה", tone: "muted" },
  };
  const URG: Record<string, { label: string; tone: "danger" | "wait" | "muted" }> = {
    urgent: { label: "דחופה", tone: "danger" }, critical: { label: "קריטית", tone: "danger" }, high: { label: "גבוהה", tone: "wait" },
    medium: { label: "בינונית", tone: "muted" }, low: { label: "נמוכה", tone: "muted" },
  };
  const day = (d: string) => new Date(d).toLocaleDateString("he-IL", { day: "numeric", month: "numeric", year: "2-digit", timeZone: "Asia/Jerusalem" });
  const closedTickets = (tickets ?? []).filter(t => t.status !== "פתוח" && t.status !== "open");

  // panel 66 (הבעלים 12/12: "מבנה חדש לגמרי"): הדופק הוא הבניין (השם, הכתובת, המסלול, ארבעה מספרים והפעולות); מתחת — הפרטים
  // בספר מספרים, הכרטיסים של המנוי, הוועד כשורה, ואז התקלות, החברים והתשלומים כשורות על קווים. בלי קופסאות.
  return (
    <div className="stack" style={{ gap: "24px" }}>
      <Link href="/buildings" className="sec-link" style={{ alignSelf: "flex-start", color: "var(--text-2)", minHeight: "40px" }}>
        <ArrowRight size={18} /> חזרה לבניינים
      </Link>

      <Pulse kicker={building.address || "בניין"} title={building.name}
        sub={`${ent?.label ?? planLabel(building.plan)}${ent?.note ? `. ${ent.note}` : ""}`}
        data={{ "data-building-pulse": id }}
        facts={[
          { label: "דיירים", value: membersRes.error ? "—" : members.length.toLocaleString("he-IL"), tone: pendingTenants.length > 0 ? "alert" : undefined },
          { label: "תקלות פתוחות", value: openTickets.length.toLocaleString("he-IL"), tone: openTickets.length > 0 ? "alert" : undefined },
          { label: "נגבה מהדיירים", value: ils(paidAmount) },
          { label: "דיווחים לוועד", value: reportedPayments.length.toLocaleString("he-IL"), tone: reportedPayments.length > 0 ? "alert" : undefined },
        ]}
        actions={
          <>
            <Link href={`/buildings/${id}/edit`} className="pulse-btn"><Pencil size={17} /> עריכה</Link>
            <Link href={`/buildings/${id}/report`} className="pulse-btn"><FileText size={20} /> דוח PDF</Link>
            {session.role === "superadmin" && <BuildingActions buildingId={id} buildingName={building.name} onBrand />}
          </>
        } />

      <Sec title="פרטים">
        <div className="ledger">
          <div className="lg"><span className="lg-label">קוד הזמנה</span>
            {building.invite_code ? <CopyCode code={building.invite_code} label="העתקת קוד ההזמנה" /> : <span className="lg-num muted">—</span>}</div>
          <div className="lg"><span className="lg-label">מסלול בפועל</span>
            <span><span className={`badge ${TONE_BADGE[ent?.tone ?? "muted"]}`} style={{ fontSize: "13px" }}>{ent?.label ?? planLabel(building.plan)}</span></span></div>
          <div className="lg"><span className="lg-label">מקסימום דיירים</span><span className="lg-num">{building.max_tenants ?? "∞"}</span></div>
          <div className="lg"><span className="lg-label">נוצר</span><span className="lg-num" style={{ fontSize: "20px" }}>{day(building.created_at)}</span></div>
        </div>
      </Sec>

      {/* מנוי, משלם, סליקה (PANEL-PAY א2ב, החלטה 375: "סליקת דיירים" — כבויה / ידנית / מחוברת עם שם הספק, לא מזהה) */}
      {billing && <BillingFactsCard billing={billing} payer={ent?.payer ?? null} />}

      {/* מסלול בלי חיוב (PANEL-PAY א1) — הענקה / סיום: סופר-אדמין, עם קוד אישור, דרך bloc */}
      <BuildingPlanCard buildingId={id} info={planInfo} facts={planFactsFrom(billingRes)} origin={planOrigin} history={planHistory}
        canAct={session.role === "superadmin"} />

      {/* הארכת ניסיון (bloc PANEL-OPS-1) — תמיכה / מנהל פעם אחת עד 14 ימים, סופר-אדמין גם שוב; קוד אישור; דרך bloc */}
      <TrialExtendCard buildingId={id} state={trial} extensions={extensions} role={session.role} canExtend={can(session.role, "trial.extend")} />

      {/* קרדיטים ל-AI (bloc AI-1) — מתנה: סופר-אדמין */}
      <AICreditsCard buildingId={id} view={aiView} state={aiState} canGrant={session.role === "superadmin"} />

      {/* הערות צוות (bloc PANEL-OPS-1, החלטה 922) — תמיכה ומעלה */}
      {can(session.role, "staff_notes.manage") && <StaffNotes entity="building" id={id.toLowerCase()} />}

      {/* ועד: ראש ועד, ממלא מקום, בקשה פתוחה */}
      {committeeKnown && (
        <Sec title="ועד הבית">
          <Rows>
            <Row href={`/committee?building=${id}`} lead={<UserCheck size={28} />} title={`ראש הוועד: ${headRes.data?.full_name ?? (building.founder_id ? "—" : "אין")}`}
              meta={`ממלא מקום: ${deputyName ? `${deputyName}${deputyRes.data?.status === "pending" ? " (טרם אישר)" : ""}` : "אין"}`}
              tags={pendingRes.data ? <St tone="wait">בקשת החלפה פתוחה</St> : !deputyName ? <St tone="wait">אין ממלא מקום</St> : undefined}
              data={{ "data-building-committee": pendingRes.data ? "pending" : "ok" }} />
          </Rows>
        </Sec>
      )}

      {/* תקלות פתוחות — קודם */}
      <Sec title="תקלות פתוחות" count={openTickets.length || null} hint={urgentTickets.length > 0 ? `${urgentTickets.length} דחופות.` : undefined}>
        <Rows>
          {openTickets.length === 0 ? <Quiet>אין תקלות פתוחות בבניין.</Quiet> : openTickets.map(t => {
            const st = ST[t.status] ?? ST.open;
            const ur = URG[t.priority ?? ""];
            return (
              <Row key={t.id} lead={<Wrench size={26} />} title={t.title} wrap
                meta={`${t.reporter_name ?? "דייר"}${t.apartment_display && !t.apartment_display.startsWith("🔒") ? `, דירה ${t.apartment_display}` : ""}${t.description ? `. ${t.description}` : ""}`}
                time={day(t.created_at)} tags={<><St tone={st.tone}>{st.label}</St>{ur && ur.tone !== "muted" && <St tone={ur.tone}>{ur.label}</St>}</>} />
            );
          })}
        </Rows>
      </Sec>

      {/* דיירים וועד (UI-R5c-1) */}
      <Sec title="דיירים וועד" count={membersRes.error ? null : members.length}
        hint={[pendingTenants.length > 0 ? `${pendingTenants.length} ממתינים לאישור` : "", blockedTenants.length > 0 ? `${blockedTenants.length} חסומים` : ""].filter(Boolean).join(", ") || undefined}>
        {membersRes.error ? (
          <Rows><Quiet bad>לא הצלחנו לטעון את החברים בבניין. רעננו את הדף.</Quiet></Rows>
        ) : (
          <Rows>
            {membersRes.truncated && <Quiet bad>יש יותר חברים ממה שנטען, ולכן הרשימה חלקית.</Quiet>}
            {members.length === 0 ? <Quiet icon={null}>אין עדיין חברים בבניין.</Quiet> : members.map(m => {
              const role = m.head ? "ראש הוועד" : m.role === "admin" ? "חבר/ת ועד" : m.deputy ? "דייר/ת, ממלא/ת מקום" : "דייר/ת";
              return (
                <Row key={m.id} href={`/tenants/${m.id}`} lead={<Avatar name={m.full_name} small />} title={m.full_name}
                  meta={`${role}${m.apartment ? `, דירה ${m.apartment}` : ""}${m.persona ? `, ${m.persona}` : ""}`}
                  tags={m.blocked ? <St tone="danger">חסום</St> : m.status === "pending" ? <St tone="wait">ממתין/ה לאישור</St> : undefined} />
              );
            })}
          </Rows>
        )}
      </Sec>

      {/* התשלומים האחרונים */}
      <Sec title="תשלומים אחרונים" count={(payments ?? []).length || null} link={{ href: `/payments?q=${encodeURIComponent(String(building.name ?? "").split(",")[0].trim())}`, label: "לכל התשלומים" }}>
        <Rows>
          {(payments ?? []).length === 0 ? <Quiet icon={null}>אין תשלומים.</Quiet> : (payments ?? []).map(p => (
            <Row key={p.id} lead={<CreditCard size={26} />} title={p.description ?? "תשלום"} meta={p.tenant_name ?? "דייר"}
              value={ils(p.amount)} time={day(p.created_at)}
              tags={<span className={`badge ${paymentStatusBadge(p.status)}`}>{paymentStatusLabel(p.status)}</span>} />
          ))}
        </Rows>
      </Sec>

      {/* תקלות שטופלו */}
      {closedTickets.length > 0 && (
        <Sec title="תקלות שטופלו ונסגרו" count={closedTickets.length}>
          <Rows>
            {closedTickets.map(t => {
              const st = ST[t.status] ?? { label: t.status, tone: "muted" as const };
              return <Row key={t.id} lead={<Wrench size={26} />} title={t.title} meta={t.reporter_name ?? "דייר"} time={day(t.created_at)} tags={<St tone={st.tone}>{st.label}</St>} />;
            })}
          </Rows>
        </Sec>
      )}
    </div>
  );
}

const TONE_BADGE: Record<Tone, string> = { green: "badge-green", yellow: "badge-yellow", red: "badge-red", muted: "badge-muted", blue: "badge-blue" };

