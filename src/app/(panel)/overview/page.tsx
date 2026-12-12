import { adminClient } from "@/lib/supabase";
import { requirePageSession } from "@/lib/pageAuth";
import { readBloc } from "@/lib/blocRead";
import { heMonthLabel } from "@/lib/months";
import { actorOf } from "@/lib/moneyActions";
import { can } from "@/lib/permissions";
import { reportRowsFilter } from "@/lib/dmReports";
import { OVERVIEW_FAILED_TEXT, OVERVIEW_PARTIAL_TEXT, OVERVIEW_CAPPED_TEXT } from "@/lib/dashboardTexts";
import StatCard from "@/components/ui/StatCard";
import RevenueChart from "@/components/charts/RevenueChart";
import AlertsPanel from "@/components/ui/AlertsPanel";
import RecentActivity from "@/components/ui/RecentActivity";
import Link from "next/link";
import CategoryPills from "@/components/layout/CategoryPills";
import { Building2, Users, CreditCard, Wrench, Clock, TrendingUp, AlertTriangle, CheckCircle } from "@/components/icons";
export const dynamic = "force-dynamic";


/** MOD-1 (סקירה #7) ו-bloc SAFETY-1 (סקירה #14): מי שלא רואה דיווחים (על שיחות פרטיות / על תוכן) — בלי השורות שלהם בפעילות האחרונה. */
function recentFor<Q extends { or: (expr: string) => Q }>(q: Q, hidden: string | null): Q {
  return hidden ? q.or(hidden) : q;
}

export default async function OverviewPage({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const session = await requirePageSession("buildings.read");
  const denied = (await searchParams)?.denied === "1";
  // א3-1 (bloc, החלטה 444): המונים, הבניינים האחרונים, הגבייה בבניינים לפי חודש והתורים — מ-bloc, בבקשה חתומה (lib/blocRead).
  // הפעילות האחרונה — מהטבלאות של הפאנל עצמו, עד הקבוצה האחרונה של א3.
  const [r, { data: logs }] = await Promise.all([
    readBloc("overview", {}, actorOf(session)),
    // MOD-1 (סקירה #7): בלי פעולות על דיווחים על שיחות פרטיות למי שלא רואה דיווחים
    recentFor(adminClient.from("panel_audit_logs").select("id,action,admin_email,entity_type,created_at"),
      reportRowsFilter(can(session.role, "dm_reports.read"), can(session.role, "content_reports.read")))
      .order("created_at", { ascending: false }).limit(6),
  ]);
  const d = r.ok ? r.data : null;
  const failed = new Set(d?.failed ?? []);
  const stats = d?.stats ?? null;
  // גבייה בבניינים (כספי הבניינים — לא הכנסה של bloc), לפי מועד התשלום בפועל, חודש בשעון ישראל.
  const revenueData = (d?.revenueByMonth ?? []).map(({ month, amount }) => ({ month: heMonthLabel(month), amount }));
  const buildings = d && !failed.has("recentBuildings") ? d.recentBuildings : null;
  const value = (v: unknown) => (stats ? Number(v ?? 0) : "—");
  // מונה שלא נטען — null (בכרטיס "—", ובהתראות "לא נטען"), אף פעם 0.
  const pendingReports = d?.counts.pendingReports ?? null;
  const supplierQueue = d?.counts.supplierQueue ?? null;
  const declined30 = d?.counts.declined30 ?? null;
  // bloc COMPANY-1 (MG-S1252, החלטה 654): חברות שממתינות לאישור, ובקשות לנהל בניין בלי ועד — מאותה קריאה של bloc.
  // bloc ישן בלי השדות — undefined → null ("לא נטען"), לא 0.
  const companiesPending = d?.counts.companiesPending ?? null;
  const linkRequests = d?.counts.linkRequests ?? null;
  const revenueFailed = !d || failed.has("revenue");

  // השרת רץ ב-UTC; הברכה והתאריך לפי שעון ישראל.
  const now = new Date().toLocaleDateString("he-IL",{weekday:"long",year:"numeric",month:"long",day:"numeric",timeZone:"Asia/Jerusalem"});
  const hour = Number(new Intl.DateTimeFormat("en-GB",{hour:"numeric",hourCycle:"h23",timeZone:"Asia/Jerusalem"}).format(new Date()));
  const greeting = hour < 12 ? "בוקר טוב" : hour < 17 ? "צהריים טובים" : "ערב טוב";
  // panel 65: הברכה בשם של מי שנכנס (לא "טל" לכולם), ומה שמחכה: כגלולות בראש; רק מה שנטען ויש בו משהו (לא נטען, לא "0").
  const firstName = (session.full_name ?? "").trim().split(/\s+/)[0] ?? "";
  const waiting = [
    { n: stats ? Number(stats.pending_approvals ?? 0) : null, label: "ממתינים לאישור", href: "/tenants" },
    { n: stats ? Number(stats.open_tickets ?? 0) : null, label: "תקלות פתוחות", href: "/tickets" },
    { n: companiesPending === null && linkRequests === null ? null : (companiesPending ?? 0) + (linkRequests ?? 0), label: "חברות ובקשות", href: "/management-companies" },
    { n: pendingReports, label: "דיווחים לוועד", href: "/debt" },
  ].filter((w): w is { n: number; label: string; href: string } => typeof w.n === "number" && w.n > 0);
  const anyLoaded = !!stats || companiesPending !== null || linkRequests !== null || pendingReports !== null;

  return (
    <div style={{display:"flex",flexDirection:"column",gap:"24px"}}>

      {denied && (
        <div className="card" style={{padding:"12px 16px",fontSize:"13px",color:"var(--yellow)",borderColor:"var(--yellow-line)"}}>
          אין לתפקיד שלך הרשאה לדף שביקשת — הועברת לסקירה.
        </div>
      )}

      {!r.ok && (
        <div role="alert" data-overview-failed="" className="card" style={{padding:"12px 16px",fontSize:"13px",color:"var(--red)",borderColor:"var(--red-line)"}}>
          <div style={{fontWeight:600}}>{OVERVIEW_FAILED_TEXT}</div>
          <div style={{marginTop:"4px",color:"var(--text-2)"}}>הסיבה: {r.error}</div>
        </div>
      )}
      {d && failed.size > 0 && (
        <div role="status" data-overview-partial="" className="card" style={{padding:"12px 16px",fontSize:"13px",color:"var(--red)",borderColor:"var(--red-line)"}}>
          {OVERVIEW_PARTIAL_TEXT}
        </div>
      )}
      {d?.partial && (
        <div role="status" data-overview-capped="" className="card" style={{padding:"12px 16px",fontSize:"13px",color:"var(--yellow)",borderColor:"var(--yellow-line)"}}>
          {OVERVIEW_CAPPED_TEXT}
        </div>
      )}

      {/* panel 65: הראש בסגול של ה-P: הברכה, התאריך ומה שמחכה; אחריו כל הקטגוריות כגלולות */}
      <section className="hero" data-overview-hero="">
        <div className="hero-kicker">{now}</div>
        <h2 className="hero-title">{firstName ? `${greeting}, ${firstName}` : greeting}</h2>
        <p className="hero-line" data-overview-waiting={waiting.length}>
          {waiting.length > 0 ? "מה שמחכה לך עכשיו:" : anyLoaded ? "אין שום דבר שמחכה לך עכשיו." : "המספרים לא נטענו כרגע."}
        </p>
        {waiting.length > 0 && (
          <div className="hero-pills">
            {waiting.map((w) => (
              <Link key={w.href} href={w.href} className="hero-pill" data-hero-pill={w.href}><b>{w.n}</b>{w.label}</Link>
            ))}
          </div>
        )}
      </section>

      <CategoryPills role={session.role} skip={["/overview"]} />

      {/* Stats - 2x2 on mobile, 4x2 on desktop */}
      <div>
        <h2 className="section-title" style={{marginBottom:"12px"}}>נתונים כלליים</h2>
        <div className="stat-grid">
          <StatCard label="בניינים פעילים" value={value(stats?.active_buildings)} total={stats ? Number(stats.total_buildings ?? 0) : undefined} icon={Building2} color="blue" href="/buildings"/>
          <StatCard label="דיירים פעילים" value={value(stats?.total_tenants)} icon={Users} color="muted" href="/tenants"/>
          <StatCard label="ממתינים לאישור" value={value(stats?.pending_approvals)} icon={Clock} color="yellow" href="/tenants" alert={Number(stats?.pending_approvals ?? 0)>0}/>
          <StatCard label="תקלות פתוחות" value={value(stats?.open_tickets)} icon={Wrench} color="red" href="/tickets" alert={Number(stats?.open_tickets ?? 0)>0}/>
          <StatCard label="תשלומים 30י" value={value(stats?.payments_30d)} icon={CreditCard} color="blue" href="/payments"/>
          <StatCard label="גבייה בבניינים 30י" value={stats ? `₪${Number(stats.revenue_30d ?? 0).toLocaleString("he-IL")}` : "—"} icon={TrendingUp} color="green" href="/payments"/>
          <StatCard label="דיווחים ממתינים לוועד" value={pendingReports ?? "—"} icon={AlertTriangle} color="yellow" href="/debt" alert={(pendingReports ?? 0)>0}/>
          <StatCard label="סה״כ בניינים" value={value(stats?.total_buildings)} icon={CheckCircle} color="muted" href="/buildings"/>
        </div>
      </div>

      {/* Revenue + Alerts */}
      <div className="charts-row">
        <RevenueChart data={revenueData} failed={revenueFailed}/>
        <AlertsPanel stats={stats ? { pending_approvals: Number(stats.pending_approvals ?? 0), open_tickets: Number(stats.open_tickets ?? 0) } : null} extra={{ pendingReports, supplierQueue, declined30, companiesPending, linkRequests }}/>
      </div>

      {/* Recent buildings */}
      <div>
        <h2 className="section-title" style={{marginBottom:"12px"}}>בניינים אחרונים</h2>
        {buildings!==null&&buildings.length>0&&(
          <div className="card" style={{overflow:"hidden"}} data-recent-buildings="">
            {buildings.map((b,i)=>(
              <div key={b.id} style={{padding:"12px 16px",display:"flex",alignItems:"center",gap:"12px",borderTop:i?"1px solid var(--border)":"none"}}>
                <span className="icon-circle sm" aria-hidden><Building2 size={17}/></span>
                <span style={{flex:1,fontSize:"15px",fontWeight:600,color:"var(--text)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{b.name}</span>
                <span className="badge badge-blue" style={{fontSize:"12px"}}>{b.plan??"free"}</span>
                <span style={{fontSize:"12.5px",color:"var(--text-3)",flexShrink:0}}>{b.created_at ? new Date(b.created_at).toLocaleDateString("he-IL") : ""}</span>
              </div>
            ))}
          </div>
        )}
        {buildings===null&&(
          <div className="card" style={{padding:"32px",textAlign:"center",color:"var(--text-3)"}}>הבניינים האחרונים לא נטענו</div>
        )}
        {buildings!==null&&buildings.length===0&&(
          <div className="card" style={{padding:"32px",textAlign:"center",color:"var(--text-3)"}}>אין בניינים עדיין</div>
        )}
        <Link href="/buildings" className="btn btn-ghost" style={{marginTop:"12px",width:"100%"}}>
          לכל הבניינים
        </Link>
      </div>

      {/* Recent activity */}
      <div>
        <h2 className="section-title" style={{marginBottom:"12px"}}>פעילות אחרונה</h2>
        <RecentActivity logs={logs??[]}/>
        <Link href="/logs" className="btn btn-ghost" style={{marginTop:"12px",width:"100%"}}>
          לכל הפעולות
        </Link>
      </div>

    </div>
  );
}
