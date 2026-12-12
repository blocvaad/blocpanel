"use client";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, PieChart, Pie, Cell, LineChart, Line, Legend,
  AreaChart, Area, RadialBarChart, RadialBar,
} from "recharts";
import { paymentStatusLabel } from "@/lib/paymentStatus";

const COLORS = ["#7605E9","#15803D","#A16207","#DC2626","#8b5cf6","#06b6d4","#C2410C"];

function PieLabel({ cx, cy, midAngle, innerRadius, outerRadius, percent }: any) {
  if (percent < 0.05) return null;
  const RADIAN = Math.PI / 180;
  const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
  const x = cx + radius * Math.cos(-midAngle * RADIAN);
  const y = cy + radius * Math.sin(-midAngle * RADIAN);
  return (
    <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central"
      style={{ fontSize: "12px", fontWeight: "700" }}>
      {`${Math.round(percent * 100)}%`}
    </text>
  );
}

function Tip({ active, payload, label }: any) {
  if (!active||!payload?.length) return null;
  return (
    <div style={{ background:"var(--card)", border:"1px solid var(--border-2)", borderRadius: "12px", padding:"10px 14px", direction:"rtl" }}>
      {label&&<div style={{ fontSize:"12px", color:"var(--text-3)", marginBottom:"6px" }}>{label}</div>}
      {payload.map((p: any, i: number) => (
        <div key={i} style={{ fontSize:"13px", fontWeight:"600", color:p.color??"var(--text)", marginBottom:"2px" }}>
          {p.name}: {typeof p.value==="number"&&p.name?.includes("₪") ? `₪${p.value.toLocaleString("he-IL")}` : p.value}
        </div>
      ))}
    </div>
  );
}

const URGENCY_HE: Record<string,string> = { high:"גבוה", medium:"בינוני", low:"נמוך", urgent:"דחוף", critical:"קריטי", other:"אחר" };
const STATUS_HE: Record<string,string>  = { "פתוח":"פתוח", open:"פתוח", "בטיפול":"בטיפול", in_progress:"בטיפול", "טופל":"טופל", resolved:"טופל", "סגור":"סגור", closed:"סגור" };
// תוויות מ-lib/paymentStatus (מראה של bloc 122) — אין 'failed'.
const PAYMENT_HE = (k: string) => paymentStatusLabel(k);
const TENANT_HE: Record<string,string>  = { approved:"מאושר", pending:"ממתין", blocked:"חסום", rejected:"נדחה" };
const PLAN_COLORS: Record<string,string>= { free:"#6E6E7E", basic:"#7605E9", pro:"#15803D" };

const card = { background:"var(--card)", border:"1px solid var(--border)", borderRadius:"12px", padding:"20px" };
const title = { fontSize:"14px", fontWeight:"600" as const, color:"var(--text)", marginBottom:"4px" };
const sub   = { fontSize:"12px", color:"var(--text-3)", marginBottom:"18px" };

interface Props {
  buildingStats: { name:string; tenant_count:number; open_tickets:number; pending_count:number }[];
  paymentCounts: Record<string,number>;
  ticketByUrgency: Record<string,number>;
  ticketByStatus: Record<string,number>;
  growthByMonth: Record<string,number>;
  revenueByMonth: Record<string,number>;
  tenantStatus: Record<string,number>;
  planCounts: Record<string,number>;
  collectionRate: number;
  totalRevenue: number;
  totalDebt: number;
  /** א3-1: החלקים שלא נטענו מ-bloc (payments, revenue, tickets, growth, tenants, buildings, topBuildings) — "לא נטען", לא "אין נתונים". */
  missing?: string[];
}

export const CHART_MISSING_TEXT = "לא נטען מ-bloc";
const Missing = ({ h }: { h: number }) => (
  <div data-chart-missing="" style={{ height:`${h}px`, display:"flex", alignItems:"center", justifyContent:"center", color:"var(--red)", fontSize:"13px" }}>{CHART_MISSING_TEXT}</div>
);

export default function AnalyticsCharts({
  buildingStats, paymentCounts, ticketByUrgency,
  ticketByStatus, growthByMonth, revenueByMonth,
  tenantStatus, planCounts, collectionRate, totalRevenue, totalDebt, missing = [],
}: Props) {
  const gone = (part: string) => missing.includes(part);

  // Revenue by month
  const revenueData = Object.entries(revenueByMonth).map(([month,amount])=>({ month, "₪ גבייה":amount }));

  // Growth by month
  const growthData = Object.entries(growthByMonth).map(([month,count])=>({ month, "דיירים חדשים":count }));

  // Payment pie
  const paymentPie = Object.entries(paymentCounts).filter(([,v])=>v>0)
    .map(([k,v])=>({ name:PAYMENT_HE(k), value:v }));

  // Ticket urgency
  const urgencyBar = Object.entries(ticketByUrgency)
    .map(([k,v])=>({ name:URGENCY_HE[k]??k, תקלות:v }))
    .sort((a,b)=>b.תקלות-a.תקלות);

  // Ticket status progress bars
  const statusBar = Object.entries(ticketByStatus)
    .map(([k,v])=>({ name:STATUS_HE[k]??k, value:v }));
  const maxStatus = Math.max(...statusBar.map(s=>s.value), 1);

  // Tenant status pie
  const tenantPie = Object.entries(tenantStatus).filter(([,v])=>v>0)
    .map(([k,v])=>({ name:TENANT_HE[k]??k, value:v }));

  // Plan distribution
  const planBar = Object.entries(planCounts)
    .map(([k,v])=>({ name:k, בניינים:v }));

  // Building comparison
  const buildingBar = buildingStats.slice(0,8).map(b=>({
    name: b.name.length>10 ? b.name.slice(0,10)+"…" : b.name,
    "דיירים": b.tenant_count,
    "תקלות": b.open_tickets,
  }));

  // Collection gauge
  const gaugeData = [{ name:"גבייה", value:collectionRate, fill: collectionRate>=80?"#15803D":collectionRate>=60?"#A16207":"#DC2626" }];

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:"12px" }}>

      {/* Revenue area chart */}
      <div style={card}>
        <div style={title}>גבייה חודשית בבניינים</div>
        <div style={sub}>12 חודשים אחרונים</div>
        {gone("revenue") ? <Missing h={160}/> : revenueData.length===0
          ? <div style={{ height:"160px", display:"flex", alignItems:"center", justifyContent:"center", color:"var(--text-3)", fontSize:"13px" }}>אין נתונים</div>
          : <ResponsiveContainer width="100%" height={180}>
              <AreaChart data={revenueData} margin={{ left:-20, right:0, top:0, bottom:0 }}>
                <defs>
                  <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#15803D" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#15803D" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="2 2" stroke="#ECEBF2" vertical={false}/>
                <XAxis dataKey="month" tick={{ fill:"#3F3F4C", fontSize:10 }} axisLine={false} tickLine={false}/>
                <YAxis tick={{ fill:"#6E6E7E", fontSize:10 }} axisLine={false} tickLine={false} tickFormatter={v=>`₪${v}`}/>
                <Tooltip content={<Tip/>}/>
                <Area type="monotone" dataKey="₪ גבייה" stroke="#15803D" strokeWidth={2.5} fill="url(#rev)" dot={{ fill:"#15803D", r:3, strokeWidth:0 }}/>
              </AreaChart>
            </ResponsiveContainer>
        }
      </div>

      {/* Collection rate gauge + debt */}
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"10px" }}>
        <div style={{ ...card, textAlign:"center" as const }}>
          <div style={title}>שיעור גבייה</div>
          {gone("payments") ? <Missing h={130}/> : <>
          <ResponsiveContainer width="100%" height={130}>
            <RadialBarChart cx="50%" cy="70%" innerRadius="60%" outerRadius="90%" startAngle={180} endAngle={0} data={gaugeData} barSize={16}>
              <RadialBar dataKey="value" cornerRadius={8} />
            </RadialBarChart>
          </ResponsiveContainer>
          <div style={{ fontSize:"28px", fontWeight:"800", color:collectionRate>=80?"#15803D":collectionRate>=60?"#A16207":"#DC2626", marginTop:"-20px" }}>{collectionRate}%</div>
          </>}
        </div>
        <div style={card}>
          <div style={title}>מאזן</div>
          {gone("payments") ? <Missing h={130}/> : <div style={{ marginTop:"16px", display:"flex", flexDirection:"column" as const, gap:"12px" }}>
            <div style={{ background:"#EAF6EE", borderRadius: "12px", padding:"12px 14px" }}>
              <div style={{ fontSize:"11px", color:"var(--text-3)", marginBottom:"4px" }}>שולם</div>
              <div style={{ fontSize:"20px", fontWeight:"700", color:"#15803D" }}>₪{totalRevenue.toLocaleString("he-IL")}</div>
            </div>
            <div style={{ background:"#FDECEC", borderRadius: "12px", padding:"12px 14px" }}>
              <div style={{ fontSize:"11px", color:"var(--text-3)", marginBottom:"4px" }}>חוב פתוח</div>
              <div style={{ fontSize:"20px", fontWeight:"700", color:"#DC2626" }}>₪{totalDebt.toLocaleString("he-IL")}</div>
            </div>
          </div>}
        </div>
      </div>

      {/* Payment distribution pie */}
      <div style={card}>
        <div style={title}>התפלגות תשלומים</div>
        <div style={sub}>לפי סטטוס</div>
        {gone("payments") ? <Missing h={160}/> : paymentPie.length===0
          ? <div style={{ height:"160px", display:"flex", alignItems:"center", justifyContent:"center", color:"var(--text-3)" }}>אין נתונים</div>
          : <>
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={paymentPie} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" paddingAngle={2} labelLine={false} label={<PieLabel/>}>
                    {paymentPie.map((_,i)=><Cell key={i} fill={COLORS[i%COLORS.length]}/>)}
                  </Pie>
                  <Tooltip content={<Tip/>}/>
                </PieChart>
              </ResponsiveContainer>
              <div style={{ display:"flex", flexWrap:"wrap" as const, gap:"8px", justifyContent:"center" }}>
                {paymentPie.map((item,i)=>(
                  <div key={i} style={{ display:"flex", alignItems:"center", gap:"6px", fontSize:"12px", color:"var(--text-2)" }}>
                    <div style={{ width:"8px", height:"8px", borderRadius:"50%", background:COLORS[i%COLORS.length] }}/>
                    {item.name} ({item.value})
                  </div>
                ))}
              </div>
            </>
        }
      </div>

      {/* Tenant status pie */}
      <div style={card}>
        <div style={title}>סטטוס דיירים</div>
        <div style={sub}>התפלגות כלל הדיירים</div>
        {gone("tenants") ? <Missing h={160}/> : tenantPie.length===0
          ? <div style={{ height:"160px", display:"flex", alignItems:"center", justifyContent:"center", color:"var(--text-3)" }}>אין נתונים</div>
          : <>
              <ResponsiveContainer width="100%" height={160}>
                <PieChart>
                  <Pie data={tenantPie} cx="50%" cy="50%" outerRadius={70} dataKey="value" paddingAngle={2} labelLine={false} label={<PieLabel/>}>
                    {tenantPie.map((item,i)=>{
                      const c: Record<string,string>={ "מאושר":"#15803D","ממתין":"#A16207","חסום":"#DC2626","נדחה":"#6E6E7E" };
                      return <Cell key={i} fill={c[item.name]??COLORS[i]}/>;
                    })}
                  </Pie>
                  <Tooltip content={<Tip/>}/>
                </PieChart>
              </ResponsiveContainer>
              <div style={{ display:"flex", flexWrap:"wrap" as const, gap:"8px", justifyContent:"center" }}>
                {tenantPie.map((item,i)=>{
                  const c: Record<string,string>={ "מאושר":"#15803D","ממתין":"#A16207","חסום":"#DC2626","נדחה":"#6E6E7E" };
                  return (
                    <div key={i} style={{ display:"flex", alignItems:"center", gap:"6px", fontSize:"12px", color:"var(--text-2)" }}>
                      <div style={{ width:"8px", height:"8px", borderRadius:"50%", background:c[item.name]??COLORS[i] }}/>
                      {item.name} ({item.value})
                    </div>
                  );
                })}
              </div>
            </>
        }
      </div>

      {/* Building comparison */}
      <div style={card}>
        <div style={title}>השוואת בניינים</div>
        <div style={sub}>דיירים ותקלות לפי בניין</div>
        {gone("topBuildings") ? <Missing h={160}/> : buildingBar.length===0
          ? <div style={{ height:"160px", display:"flex", alignItems:"center", justifyContent:"center", color:"var(--text-3)" }}>אין נתונים</div>
          : <ResponsiveContainer width="100%" height={Math.max(160, buildingBar.length*50)}>
              <BarChart data={buildingBar} layout="vertical" margin={{ right:20, left:0 }}>
                <CartesianGrid strokeDasharray="2 2" stroke="#ECEBF2" horizontal={false}/>
                <XAxis type="number" tick={{ fill:"#6E6E7E", fontSize:10 }} axisLine={false} tickLine={false}/>
                <YAxis type="category" dataKey="name" tick={{ fill:"#3F3F4C", fontSize:11 }} axisLine={false} tickLine={false} width={80}/>
                <Tooltip content={<Tip/>}/>
                <Legend wrapperStyle={{ fontSize:"12px", color:"var(--text-3)" }}/>
                <Bar dataKey="דיירים" fill="#7605E9" radius={[0,4,4,0]} maxBarSize={20}/>
                <Bar dataKey="תקלות" fill="#DC2626" radius={[0,4,4,0]} maxBarSize={20}/>
              </BarChart>
            </ResponsiveContainer>
        }
      </div>

      {/* Ticket urgency */}
      <div style={card}>
        <div style={title}>תקלות לפי דחיפות</div>
        <div style={sub}>התפלגות עדיפויות</div>
        {gone("tickets") ? <Missing h={140}/> : urgencyBar.length===0
          ? <div style={{ height:"120px", display:"flex", alignItems:"center", justifyContent:"center", color:"var(--text-3)" }}>אין תקלות</div>
          : <ResponsiveContainer width="100%" height={140}>
              <BarChart data={urgencyBar} margin={{ left:-20, right:0, top:0, bottom:0 }}>
                <CartesianGrid strokeDasharray="2 2" stroke="#ECEBF2" vertical={false}/>
                <XAxis dataKey="name" tick={{ fill:"#3F3F4C", fontSize:12 }} axisLine={false} tickLine={false}/>
                <YAxis tick={{ fill:"#6E6E7E", fontSize:10 }} axisLine={false} tickLine={false} allowDecimals={false}/>
                <Tooltip content={<Tip/>}/>
                <Bar dataKey="תקלות" radius={[4,4,0,0]} maxBarSize={40}>
                  {urgencyBar.map((entry,i)=>{
                    const c: Record<string,string>={ "דחוף":"#DC2626","גבוה":"#C2410C","בינוני":"#A16207","נמוך":"#6E6E7E","קריטי":"#DC2626","אחר":"#6E6E7E" };
                    return <Cell key={i} fill={c[entry.name]??"#7605E9"}/>;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
        }
      </div>

      {/* Ticket status progress */}
      <div style={card}>
        <div style={title}>סטטוס תקלות</div>
        <div style={sub}>מצב טיפול עדכני</div>
        {gone("tickets") ? <Missing h={120}/> : <div style={{ display:"flex", flexDirection:"column" as const, gap:"10px" }}>
          {statusBar.map((s,i)=>{
            const pct = Math.round((s.value/maxStatus)*100);
            const total = statusBar.reduce((a,b)=>a+b.value,0);
            const pctOfTotal = total>0?Math.round((s.value/total)*100):0;
            const c: Record<string,string>={ "פתוח":"#DC2626",open:"#DC2626","בטיפול":"#7605E9",in_progress:"#7605E9","טופל":"#15803D",resolved:"#15803D","סגור":"#6E6E7E",closed:"#6E6E7E" };
            const color = c[s.name]??"#7605E9";
            return (
              <div key={i}>
                <div style={{ display:"flex", justifyContent:"space-between", marginBottom:"5px" }}>
                  <span style={{ fontSize:"13px", color:"var(--text-2)", fontWeight:"500" }}>{s.name}</span>
                  <span style={{ fontSize:"13px", color:"var(--text-3)" }}>{s.value} · {pctOfTotal}%</span>
                </div>
                <div style={{ height:"10px", background:"var(--surface)", borderRadius: "99px", overflow:"hidden" }}>
                  <div style={{ height:"100%", width:`${pct}%`, background:color, borderRadius: "99px", transition:"width .6s ease" }}/>
                </div>
              </div>
            );
          })}
        </div>}
      </div>

      {/* Tenant growth line */}
      <div style={card}>
        <div style={title}>גידול דיירים</div>
        <div style={sub}>12 חודשים אחרונים</div>
        {gone("growth") ? <Missing h={140}/> : growthData.length===0
          ? <div style={{ height:"140px", display:"flex", alignItems:"center", justifyContent:"center", color:"var(--text-3)" }}>אין נתונים</div>
          : <ResponsiveContainer width="100%" height={140}>
              <LineChart data={growthData} margin={{ left:-24, right:0, top:4, bottom:0 }}>
                <CartesianGrid strokeDasharray="2 2" stroke="#ECEBF2" vertical={false}/>
                <XAxis dataKey="month" tick={{ fill:"#3F3F4C", fontSize:10 }} axisLine={false} tickLine={false}/>
                <YAxis tick={{ fill:"#6E6E7E", fontSize:10 }} axisLine={false} tickLine={false} allowDecimals={false}/>
                <Tooltip content={<Tip/>}/>
                <Line type="monotone" dataKey="דיירים חדשים" stroke="#7605E9" strokeWidth={2.5} dot={{ fill:"#7605E9", r:4, strokeWidth:0 }}/>
              </LineChart>
            </ResponsiveContainer>
        }
      </div>

      {/* Plan distribution */}
      <div style={card}>
        <div style={title}>התפלגות תוכניות</div>
        <div style={sub}>בניינים לפי תוכנית</div>
        {gone("buildings") ? <Missing h={90}/> : <div style={{ display:"flex", gap:"8px" }}>
          {planBar.map((p,i)=>{
            const total = planBar.reduce((a,b)=>a+b.בניינים,0);
            const pct = total>0?Math.round((p.בניינים/total)*100):0;
            const color = PLAN_COLORS[p.name]??"#6E6E7E";
            return (
              <div key={i} style={{ flex:Math.max(p.בניינים,0.5), background:`color-mix(in srgb, ${color} 9%, transparent)`, border:`1px solid color-mix(in srgb, ${color} 19%, transparent)`, borderRadius: "16px", padding:"14px 12px", textAlign:"center" as const }}>
                <div style={{ fontSize:"22px", fontWeight:"800", color }}>{p.בניינים}</div>
                <div style={{ fontSize:"13px", color:"var(--text-2)", marginTop:"3px", fontWeight:"600" }}>{p.name}</div>
                <div style={{ fontSize:"11px", color:"var(--text-3)", marginTop:"2px" }}>{pct}%</div>
              </div>
            );
          })}
        </div>}
      </div>

    </div>
  );
}
