import { adminClient } from "@/lib/supabase";
import { requirePageSession } from "@/lib/pageAuth";
import { readBloc } from "@/lib/blocRead";
import { heMonthLabel } from "@/lib/months";
import { actorOf } from "@/lib/moneyActions";
import { can } from "@/lib/permissions";
import { reportRowsFilter } from "@/lib/dmReports";
import { OVERVIEW_FAILED_TEXT, OVERVIEW_PARTIAL_TEXT, OVERVIEW_CAPPED_TEXT } from "@/lib/dashboardTexts";
import { Ledger, Lg, Quiet, Row, Rows, Sec } from "@/components/ui/kit";
import { planLabel } from "@/lib/plans";
import RevenueChart from "@/components/charts/RevenueChart";
import AlertsPanel from "@/components/ui/AlertsPanel";
import RecentActivity from "@/components/ui/RecentActivity";
import Link from "next/link";
import CategoryPills from "@/components/layout/CategoryPills";
import { Building2, Users, CreditCard, Wrench, Hourglass, Receipt } from "@/components/icons";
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
  const value = (v: unknown) => (stats ? Number(v ?? 0).toLocaleString("he-IL") : "—");
  const num = value;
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
    <div className="stack" style={{gap:"26px"}}>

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

      {/* panel 66 (הבעלים 12/12: "בסקירה ... רק מה שמתחתיו צריך שדרוג"): מתחת לגלולות, מבנה חדש: ספר מספרים על קווים (במקום
          ריבועים), הגבייה בעמודות שלנו, מה מחכה לטיפול כשורות, והבניינים והפעילות האחרונים כשורות. במחשב: שני טורים. */}
      <Sec title="המספרים" data={{ "data-overview-numbers": stats ? "loaded" : "missing" }}>
        <Ledger cols={3} label="המספרים של הפלטפורמה">
          <Lg label="בניינים פעילים" icon={<Building2 size={18} />} value={value(stats?.active_buildings)} href="/buildings"
            sub={stats ? `מתוך ${Number(stats.total_buildings ?? 0).toLocaleString("he-IL")}` : undefined} data={{ "data-stat-card": "buildings" }} />
          <Lg label="דיירים פעילים" icon={<Users size={18} />} value={num(stats?.total_tenants)} href="/tenants" data={{ "data-stat-card": "tenants" }} />
          <Lg label="ממתינים לאישור" icon={<Hourglass size={18} />} value={num(stats?.pending_approvals)} href="/tenants"
            tone={Number(stats?.pending_approvals ?? 0) > 0 ? "red" : undefined} data={{ "data-stat-card": "pending" }} />
          <Lg label="תקלות פתוחות" icon={<Wrench size={18} />} value={num(stats?.open_tickets)} href="/tickets"
            tone={Number(stats?.open_tickets ?? 0) > 0 ? "red" : undefined} data={{ "data-stat-card": "tickets" }} />
          <Lg label="תשלומים ב-30 יום" icon={<CreditCard size={18} />} value={num(stats?.payments_30d)} href="/payments" data={{ "data-stat-card": "payments" }} />
          <Lg label="דיווחים לוועד" icon={<Receipt size={18} />} value={pendingReports === null ? "—" : pendingReports.toLocaleString("he-IL")} href="/debt"
            tone={(pendingReports ?? 0) > 0 ? "red" : undefined} sub="ממתינים לאישור הוועד" data={{ "data-stat-card": "reports" }} />
        </Ledger>
      </Sec>

      <div className="duo">
        <RevenueChart data={revenueData} failed={revenueFailed} last30={stats ? Number(stats.revenue_30d ?? 0) : null}/>
        <AlertsPanel stats={stats ? { pending_approvals: Number(stats.pending_approvals ?? 0), open_tickets: Number(stats.open_tickets ?? 0) } : null} extra={{ pendingReports, supplierQueue, declined30, companiesPending, linkRequests }}/>
      </div>

      <div className="duo">
        <Sec title="בניינים אחרונים" link={{ href: "/buildings", label: "לכל הבניינים" }}>
          {buildings===null ? (
            <Rows><Quiet bad>הבניינים האחרונים לא נטענו</Quiet></Rows>
          ) : buildings.length===0 ? (
            <Rows><Quiet icon={<Building2 size={20}/>}>אין בניינים עדיין</Quiet></Rows>
          ) : (
            <Rows data={{ "data-recent-buildings": buildings.length }}>
              {buildings.map((b)=>(
                <Row key={b.id} href={`/buildings/${b.id}`} lead={<Building2 size={22}/>} title={b.name}
                  meta={b.created_at ? `נפתח ${new Date(b.created_at).toLocaleDateString("he-IL",{timeZone:"Asia/Jerusalem"})}` : undefined}
                  end={<span className="st plain">{planLabel(b.plan ?? "free")}</span>} />
              ))}
            </Rows>
          )}
        </Sec>

        <Sec title="פעילות אחרונה" link={{ href: "/logs", label: "לכל הפעולות" }}>
          <RecentActivity logs={logs??[]}/>
        </Sec>
      </div>

    </div>
  );
}
