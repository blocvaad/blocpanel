import { adminClient } from "@/lib/supabase";
import { requirePageSession } from "@/lib/pageAuth";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Users, Wrench, CreditCard, Lock, Calendar, Hash, FileText } from "@/components/icons";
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

  const SC: Record<string, { label:string; bg:string; color:string }> = {
    "פתוח":       {label:"פתוח",bg:"var(--red-soft)",color:"var(--red)"},
    open:        {label:"פתוח",   bg:"var(--red-soft)",color:"var(--red)"},
    "בטיפול":    {label:"בטיפול", bg:"var(--brand-soft)",color:"var(--brand)"},
    in_progress: {label:"בטיפול", bg:"var(--brand-soft)",color:"var(--brand)"},
    "טופל":      {label:"טופל",   bg:"var(--green-soft)",color:"var(--green)"},
    resolved:    {label:"טופל",   bg:"var(--green-soft)",color:"var(--green)"},
    "סגור":      {label:"סגור",   bg:"var(--surface)",color:"var(--text-3)"},
    closed:      {label:"סגור",   bg:"var(--surface)",color:"var(--text-3)"},
  };



  return (
    <div style={{display:"flex",flexDirection:"column",gap:"20px"}}>

      {/* Back */}
      <Link href="/buildings" style={{display:"inline-flex",alignItems:"center",gap:"6px",fontSize:"13px",color:"var(--text-3)",textDecoration:"none"}}>
        <ArrowRight size={14}/>
        חזרה לבניינים
      </Link>

      {/* Header */}
      <div className="card" style={{padding:"20px"}}>
        <div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between",gap:"12px",marginBottom:"16px"}}>
          <div>
            <h1 style={{fontSize:"24px",fontWeight:"700",color:"var(--text)",letterSpacing:"-.03em",marginBottom:"4px"}}>{building.name}</h1>
            {building.address && <p style={{fontSize:"14px",color:"var(--text-3)"}}>{building.address}</p>}
          </div>
          <div style={{ display: "flex", gap: "8px" }}>
            <Link href={`/buildings/${id}/edit`} style={{
              display: "flex", alignItems: "center", gap: "6px",
              padding: "8px 14px", borderRadius: "var(--pill)",
              border: "1px solid var(--border)", background: "transparent",
              color: "var(--text-3)", fontSize: "13px", fontWeight: "500",
              textDecoration: "none",
            }}>עריכה</Link>
            <Link href={`/buildings/${id}/report`} style={{
              display: "flex", alignItems: "center", gap: "6px",
              padding: "8px 14px", borderRadius: "var(--pill)",
              border: "1px solid var(--border)", background: "transparent",
              color: "var(--text-3)", fontSize: "13px", fontWeight: "500",
              textDecoration: "none",
            }}>
              <FileText size={15} />דוח PDF
            </Link>
            {session.role === "superadmin" && <BuildingActions buildingId={id} buildingName={building.name}/>}
          </div>
        </div>

        {/* Building info */}
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"8px"}}>
          <div style={{background:"var(--surface)",borderRadius: "12px",padding:"12px 14px"}}>
            <div style={{fontSize:"10px",color:"var(--text-3)",textTransform:"uppercase",letterSpacing:".06em",marginBottom:"5px"}}>קוד הזמנה</div>
            <code style={{fontSize:"16px",fontWeight:"700",color:"var(--blue)",fontFamily:"var(--mono)"}}>{building.invite_code ?? "—"}</code>
          </div>
          <div style={{background:"var(--surface)",borderRadius: "12px",padding:"12px 14px"}}>
            <div style={{fontSize:"10px",color:"var(--text-3)",textTransform:"uppercase",letterSpacing:".06em",marginBottom:"5px"}}>מסלול בפועל</div>
            <span className={`badge ${TONE_BADGE[ent?.tone ?? "muted"]}`} style={{fontSize:"13px"}}>{ent?.label ?? planLabel(building.plan)}</span>
            {ent?.note && <div style={{fontSize:"11px",color:"var(--text-3)",marginTop:"6px"}}>{ent.note}</div>}
          </div>
          <div style={{background:"var(--surface)",borderRadius: "12px",padding:"12px 14px"}}>
            <div style={{fontSize:"10px",color:"var(--text-3)",textTransform:"uppercase",letterSpacing:".06em",marginBottom:"5px"}}>מקסימום דיירים</div>
            <span style={{fontSize:"16px",fontWeight:"700",color:"var(--text)"}}>{building.max_tenants ?? "∞"}</span>
          </div>
          <div style={{background:"var(--surface)",borderRadius: "12px",padding:"12px 14px"}}>
            <div style={{fontSize:"10px",color:"var(--text-3)",textTransform:"uppercase",letterSpacing:".06em",marginBottom:"5px"}}>נוצר</div>
            <span style={{fontSize:"13px",color:"var(--text-2)",fontFamily:"var(--mono)"}}>{new Date(building.created_at).toLocaleDateString("he-IL")}</span>
          </div>
        </div>
      </div>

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
        <Link href={`/committee?building=${id}`} className="card" style={{padding:"14px 16px",display:"flex",alignItems:"center",justifyContent:"space-between",gap:"10px",textDecoration:"none",color:"var(--text)",borderColor:pendingRes.data?"var(--yellow-line)":!deputyRes.data?"var(--orange-line)":"var(--border)"}}>
          <div style={{minWidth:0,fontSize:"13px",lineHeight:1.7}}>
            <div><span style={{color:"var(--text-3)"}}>ראש הוועד: </span><b>{headRes.data?.full_name ?? (building.founder_id ? "—" : "אין")}</b></div>
            <div><span style={{color:"var(--text-3)"}}>ממלא מקום: </span>{deputyName ? `${deputyName}${deputyRes.data?.status === "pending" ? " (טרם אישר)" : ""}` : <span style={{color:"var(--orange)"}}>אין</span>}</div>
          </div>
          <span className={`badge ${pendingRes.data ? "badge-yellow" : "badge-muted"}`} style={{flexShrink:0}}>
            {pendingRes.data ? "בקשת החלפה פתוחה" : "המשכיות ועד ←"}
          </span>
        </Link>
      )}

      {/* Stats */}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"10px"}}>
        <div className="card" style={{padding:"18px",borderColor:openTickets.length>0?"var(--red-line)":"var(--border)"}}>
          {openTickets.length>0&&<div style={{position:"absolute",top:0,right:0,left:0,height:"2px",background:"linear-gradient(90deg,transparent,var(--red),transparent)",borderRadius:"12px 12px 0 0"}}/>}
          <div style={{fontSize:"11px",color:"var(--text-3)",textTransform:"uppercase",letterSpacing:".07em",marginBottom:"8px"}}>תקלות פתוחות</div>
          <div style={{fontSize:"32px",fontWeight:"700",color:openTickets.length>0?"var(--red)":"var(--text)",letterSpacing:"-.03em"}}>{openTickets.length}</div>
          {urgentTickets.length>0&&<div style={{fontSize:"12px",color:"var(--orange)",marginTop:"4px"}}>{urgentTickets.length} דחופות</div>}
        </div>
        <div className="card" style={{padding:"18px",borderColor:pendingTenants.length>0?"var(--yellow-line)":"var(--border)"}}>
          <div style={{fontSize:"11px",color:"var(--text-3)",textTransform:"uppercase",letterSpacing:".07em",marginBottom:"8px"}}>דיירים</div>
          <div style={{fontSize:"32px",fontWeight:"700",color:"var(--text)",letterSpacing:"-.03em"}}>{membersRes.error ? "—" : members.length}</div>
          {pendingTenants.length>0&&<div style={{fontSize:"12px",color:"var(--yellow)",marginTop:"4px"}}>{pendingTenants.length} ממתינים לאישור</div>}
        </div>
        <div className="card" style={{padding:"18px"}}>
          <div style={{fontSize:"11px",color:"var(--text-3)",textTransform:"uppercase",letterSpacing:".07em",marginBottom:"8px"}}>נגבה מהדיירים</div>
          <div style={{fontSize:"28px",fontWeight:"700",color:"var(--green)",letterSpacing:"-.03em"}}>₪{(paidAmount).toLocaleString("he-IL")}</div>
          <div style={{fontSize:"12px",color:"var(--text-3)",marginTop:"4px"}}>מ-{(payments??[]).length} תשלומים</div>
        </div>
        <div className="card" style={{padding:"18px",borderColor:reportedPayments.length>0?"var(--yellow-line)":"var(--border)"}}>
          <div style={{fontSize:"11px",color:"var(--text-3)",textTransform:"uppercase",letterSpacing:".07em",marginBottom:"8px"}}>דיווחי תשלום ממתינים לוועד</div>
          <div style={{fontSize:"32px",fontWeight:"700",color:reportedPayments.length>0?"var(--yellow)":"var(--text)",letterSpacing:"-.03em"}}>{reportedPayments.length}</div>
        </div>
      </div>

      {/* Open tickets - PRIORITY SECTION */}
      {openTickets.length > 0 && (
        <div>
          <div style={{fontSize:"11px",fontWeight:"600",color:"var(--red)",textTransform:"uppercase",letterSpacing:".08em",marginBottom:"10px",display:"flex",alignItems:"center",gap:"8px"}}>
            <Wrench size={14}/>
            תקלות פתוחות — דורשות טיפול
          </div>
          <div style={{display:"flex",flexDirection:"column",gap:"6px"}}>
            {openTickets.map(t => {
              const sc = SC[t.status] ?? SC.open;
              const urgColors: Record<string,string> = {high:"var(--orange)",urgent:"var(--red)",medium:"var(--yellow)",low:"var(--text-3)"};
                const urgLabels: Record<string,string> = {high:"גבוה",urgent:"דחוף",medium:"בינוני",low:"נמוך",critical:"קריטי"};
              return (
                <div key={t.id} className="card" style={{padding:"16px",borderColor:"var(--red-line)"}}>
                  <div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between",gap:"10px",marginBottom:"10px"}}>
                    <span style={{fontSize:"15px",fontWeight:"600",color:"var(--text)",flex:1}}>{t.title}</span>
                    <span className="badge" style={{background:sc.bg,color:sc.color,flexShrink:0}}>{sc.label}</span>
                  </div>
                  <div style={{display:"flex",alignItems:"center",gap:"12px",fontSize:"12px",color:"var(--text-3)"}}>
                    {t.reporter_name&&<span>{t.reporter_name}</span>}
                    {t.apartment_display&&!t.apartment_display.startsWith("🔒")&&<span>דירה {t.apartment_display}</span>}
                    {t.priority&&<span style={{color:urgColors[t.priority]??urgColors.medium,fontWeight:"600"}}>{urgLabels[t.priority]??t.priority}</span>}
                    <span style={{marginRight:"auto",fontFamily:"var(--mono)"}}>{new Date(t.created_at).toLocaleDateString("he-IL")}</span>
                  </div>
                  {t.description&&<div style={{fontSize:"13px",color:"var(--text-3)",marginTop:"8px",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{t.description}</div>}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* דיירים וועד (UI-R5c-1) */}
      <div>
        <div style={{fontSize:"13px",fontWeight:"600",color:"var(--text-2)",marginBottom:"10px",display:"flex",alignItems:"center",gap:"8px",flexWrap:"wrap"}}>
          <Users size={15}/>
          דיירים וועד ({membersRes.error ? "—" : members.length})
          {pendingTenants.length>0&&<span className="badge badge-yellow">{pendingTenants.length} ממתינים לאישור</span>}
          {blockedTenants.length>0&&<span className="badge badge-red">{blockedTenants.length} חסומים</span>}
        </div>
        {membersRes.error ? (
          <div role="alert" className="card" style={{padding:"16px",color:"var(--red)",fontSize:"14.5px"}}>לא הצלחנו לטעון את החברים בבניין. רעננו את הדף.</div>
        ) : (
        <div style={{display:"flex",flexDirection:"column",gap:"6px"}}>
          {membersRes.truncated&&<div className="card" style={{padding:"12px 16px",fontSize:"14px",color:"var(--yellow)"}}>יש יותר חברים ממה שנטען, ולכן הרשימה חלקית.</div>}
          {members.map(m => {
            const role = m.head ? "ראש הוועד" : m.role === "admin" ? "חבר/ת ועד" : m.deputy ? "דייר/ת, ממלא/ת מקום" : "דייר/ת";
            return (
              <Link key={m.id} href={`/tenants/${m.id}`} className="card" style={{padding:"12px 16px",minHeight:"56px",display:"flex",alignItems:"center",gap:"12px",textDecoration:"none",color:"var(--text)",borderColor:m.status==="pending"?"var(--yellow-line)":m.blocked?"var(--red-line)":"var(--border)"}} data-building-member={m.id}>
                <div aria-hidden style={{width:"36px",height:"36px",borderRadius:"50%",background:"var(--brand-soft)",border:"1px solid var(--brand-line)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,fontSize:"15px",fontWeight:"700",color:"var(--blue)"}}>
                  {m.full_name.charAt(0)}
                </div>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:"15px",fontWeight:"600"}}>{m.full_name}</div>
                  <div style={{fontSize:"14px",color:"var(--text-2)",marginTop:"2px"}}>
                    {role}{m.apartment ? `, דירה ${m.apartment}` : ""}{m.persona ? `, ${m.persona}` : ""}
                  </div>
                </div>
                {m.blocked
                  ? <span className="badge badge-red" style={{flexShrink:0}}>חסום</span>
                  : m.status === "pending" && <span className="badge badge-yellow" style={{flexShrink:0}}>ממתין/ה לאישור</span>}
              </Link>
            );
          })}
          {members.length===0&&<div className="card" style={{padding:"24px",textAlign:"center",color:"var(--text-2)",fontSize:"14.5px"}}>אין עדיין חברים בבניין.</div>}
        </div>
        )}
      </div>

      {/* Payments */}
      <div>
        <div style={{fontSize:"11px",fontWeight:"600",color:"var(--text-3)",textTransform:"uppercase",letterSpacing:".08em",marginBottom:"10px",display:"flex",alignItems:"center",gap:"8px"}}>
          <CreditCard size={14}/>
          תשלומים אחרונים
        </div>
        <div style={{display:"flex",flexDirection:"column",gap:"6px"}}>
          {(payments??[]).map(p => {
            const sc = { label: paymentStatusLabel(p.status), badge: paymentStatusBadge(p.status) };
            return (
              <div key={p.id} className="card" style={{padding:"14px 16px",display:"flex",alignItems:"center",gap:"12px"}}>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:"14px",fontWeight:"500",color:"var(--text)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{p.description ?? "תשלום"}</div>
                  <div style={{fontSize:"12px",color:"var(--text-3)",marginTop:"2px"}}>{p.tenant_name ?? "—"}</div>
                </div>
                <div style={{textAlign:"left",flexShrink:0}}>
                  <div style={{fontSize:"16px",fontWeight:"700",color:"var(--text)",fontFamily:"var(--mono)"}}>₪{(p.amount).toLocaleString("he-IL")}</div>
                  <div style={{fontSize:"11px",color:"var(--text-3)",marginTop:"1px",fontFamily:"var(--mono)"}}>{new Date(p.created_at).toLocaleDateString("he-IL")}</div>
                </div>
                <span className={`badge ${sc.badge}`} style={{flexShrink:0}}>{sc.label}</span>
              </div>
            );
          })}
          {(payments??[]).length===0&&<div className="card" style={{padding:"32px",textAlign:"center",color:"var(--text-3)"}}>אין תשלומים</div>}
        </div>
      </div>

      {/* All tickets */}
      {(tickets??[]).length > openTickets.length && (
        <div>
          <div style={{fontSize:"11px",fontWeight:"600",color:"var(--text-3)",textTransform:"uppercase",letterSpacing:".08em",marginBottom:"10px"}}>
            כל התקלות ({(tickets??[]).length})
          </div>
          <div style={{display:"flex",flexDirection:"column",gap:"6px"}}>
            {(tickets??[]).filter(t=>t.status!=="פתוח"&&t.status!=="open").map(t=>{
              const sc = SC[t.status] ?? {label:t.status,bg:"var(--surface)",color:"var(--text-3)"};
              return (
                <div key={t.id} className="card" style={{padding:"14px 16px",display:"flex",alignItems:"center",gap:"12px",opacity:.8}}>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontSize:"14px",color:"var(--text-2)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{t.title}</div>
                    <div style={{fontSize:"12px",color:"var(--text-3)",marginTop:"2px"}}>{t.reporter_name ?? "—"}</div>
                  </div>
                  <span style={{fontSize:"12px",color:"var(--text-3)",fontFamily:"var(--mono)",flexShrink:0}}>{new Date(t.created_at).toLocaleDateString("he-IL")}</span>
                  <span className="badge" style={{background:sc.bg,color:sc.color,flexShrink:0}}>{sc.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

    </div>
  );
}

const TONE_BADGE: Record<Tone, string> = { green: "badge-green", yellow: "badge-yellow", red: "badge-red", muted: "badge-muted", blue: "badge-blue" };

