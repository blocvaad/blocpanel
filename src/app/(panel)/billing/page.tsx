"use client";
// חיוב ומנויים — מבט סופר-אדמין על חיוב הפלטפורמה (בניינים → bloc).
// קריאה בלבד. אין "סמן כשולם": תשלום מאושר רק ע"י PayPlus דרך ה-webhook.
import { useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw, AlertTriangle, CheckCircle2 } from "@/components/icons";
import { anyPlanLabel } from "@/lib/plans";
import { BillingTasks, BillingRefunds, StuckEvents, type BillingTask, type BillingRefund, type ResolveFn, type StuckEvent, type CloseStuckFn } from "@/components/ui/BillingTasks";
import { STATUS_LABELS, ENDED_LABELS, taskResultText, PAYPLUS_STATE_TEXT, type BillingSummary, type PayPlusEvidence } from "@/lib/billing";
import { billingRejection } from "@/lib/money";

type Sub = {
  id: string; owner_type: string; owner_name: string | null; plan_id: string; status: string; amount_ils: number | string;
  replaces_subscription_id?: string | null;
  ended_reason?: string | null;
  founding_price: boolean; current_period_end: string | null; trial_ends_at: string | null;
  past_due_since: string | null; provider_recurring_uid: string | null; provider_cancelled_at: string | null; created_at: string;
};
type Data = {
  payplus: PayPlusEvidence; summary: BillingSummary; subscriptions: Sub[];
  events: { provider: string; event_type: string; status: string; error?: string | null; received_at: string }[];
  lastEventAt: string | null; compBuildings: { id: string; name: string; plan: string; comp_reason: string }[];
  /** BILL-1a: null — הקריאה נכשלה (לא "אין"). חסר = route ישן = נכשל. */
  stuck_events?: StuckEvent[] | null;
  tasks?: BillingTask[] | null; refunds?: BillingRefund[] | null;
  compCompanies?: { id: string; name: string; plan: string; comp_reason: string }[];
  ledger?: { id: string; owner_type: string; owner_name: string | null; plan: string | null; amount: number | string; status: string | null;
             invoice_number: string | null; paid_at?: string | null; created_at: string }[];
};
const OWNER_LABEL: Record<string, string> = { building: "בניין", management_company: "חברת ניהול", supplier: "ספק" };

const card: React.CSSProperties = { background: "var(--card)", border: "1px solid var(--border)", borderRadius: "12px", padding: "18px" };
const h2: React.CSSProperties = { fontSize: "13px", fontWeight: 700, color: "var(--text-3)", marginBottom: "12px" };
const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("he-IL", { timeZone: "Asia/Jerusalem" }) : "—");
const ils = (n: number | string) => `₪${Number(n).toLocaleString("he-IL")}`;

export default function BillingPage() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true); setError("");
    try {
      const res = await fetch("/api/billing", { credentials: "include", cache: "no-store" });
      const j = await res.json();
      if (!res.ok) setError(j.error ?? "שגיאה"); else setData(j);
    } catch { setError("שגיאת רשת"); }
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  // סגירת משימה: ל-/api/billing/tasks (אותו route חותם ל-bloc). הפאנל לא כותב לטבלאות.
  const resolve: ResolveFn = async (task, action, note) => {
    const res = await fetch("/api/billing/tasks", {
      method: "POST", credentials: "include", headers: { "content-type": "application/json" },
      body: JSON.stringify({ task_id: task.id, kind: task.kind, action, note }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, message: j.error ?? "הפעולה נכשלה" };
    await load();
    return { ok: true, message: taskResultText(j.result) };
  };

  // BILL-1d: סגירת callback תקוע (דרך ה-route החתום). not_stuck אינו שגיאה: הוא כבר לא תקוע.
  const closeStuck: CloseStuckFn = async (eventId, note) => {
    const res = await fetch("/api/billing/stuck-events", {
      method: "POST", credentials: "include", headers: { "content-type": "application/json" },
      body: JSON.stringify({ event_id: eventId, note }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, message: j.error ?? "הפעולה נכשלה" };
    await load();
    return { ok: true, message: j.message ?? "נשמר" };
  };

  if (error) return <div dir="rtl" style={{ ...card, color: "var(--red)" }}>{error}</div>;
  if (!data) return <div dir="rtl" style={card}>טוען…</div>;

  const { payplus, summary } = data;
  const stateColor = payplus.state === "working" ? "var(--green)" : payplus.state === "checkout_created" ? "var(--yellow)" : "var(--text-3)";
  const risky = summary.alerts.recurringNotStopped.length;
  const manualStop = summary.alerts.manualStop?.length ?? 0;

  return (
    <div dir="rtl" style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <h1 style={{ fontSize: "22px", fontWeight: 800 }}>חיוב ומנויים</h1>
        {/* bloc PAY-HYP-2b (1113–1114): מי שילם ל-bloc ב-Hyp, כמה נוצל וכמה מגיע — ורישום החזר */}
        <Link href="/billing/payers" data-billing-payers-link="" style={{ marginInlineStart: "auto", marginInlineEnd: "8px", fontSize: "13px", fontWeight: 700 }}>משלמים והחזרים</Link>
        <button onClick={load} disabled={loading} style={{ display: "flex", gap: "6px", alignItems: "center", border: "1px solid var(--border)", borderRadius: "var(--pill)", padding: "8px 12px", background: "transparent", color: "var(--text)", cursor: "pointer" }}>
          <RefreshCw size={14}/> רענון
        </button>
      </div>

      <div style={card}>
        <div style={h2}>מצב תשלומים</div>
        <Row
          icon={payplus.state === "working"
            ? <CheckCircle2 size={16} color={stateColor}/>
            : <AlertTriangle size={16} color={stateColor}/>}
          text={PAYPLUS_STATE_TEXT[payplus.state]}
        />
        <div style={{ fontSize: "12px", color: "var(--text-3)", marginTop: "10px", lineHeight: 1.6 }}>
          אירוע אחרון מ-PayPlus: {payplus.lastEventAt ? new Date(payplus.lastEventAt).toLocaleString("he-IL", { timeZone: "Asia/Jerusalem" }) : "עוד לא התקבל"}
          <br/>
          דף תשלום אחרון שנוצר: {payplus.lastCheckoutAt ? new Date(payplus.lastCheckoutAt).toLocaleString("he-IL", { timeZone: "Asia/Jerusalem" }) : "עוד לא נוצר"}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: "12px" }}>
        <Kpi label="הכנסה חודשית חוזרת של bloc" value={ils(summary.mrr)}/>
        <Kpi label="פעילים" value={summary.counts.active ?? 0}/>
        <Kpi label="בניסיון עם כרטיס" value={summary.counts.trialing ?? 0}/>
        <Kpi label="בפיגור" value={summary.counts.past_due ?? 0} alert={(summary.counts.past_due ?? 0) > 0}/>
        <Kpi label="ממתינים לביטול" value={`${summary.counts.cancel_pending ?? 0} · ${ils(summary.endingRevenue)}`}/>
        <Kpi label="מחיר מייסדים" value={summary.founding}/>
      </div>

      {(risky > 0 || manualStop > 0 || summary.alerts.stuckCheckouts.length > 0 || summary.alerts.pastDue.length > 0) && (
        <div style={{ ...card, borderColor: risky ? "var(--red)" : "var(--border)" }}>
          <div style={h2}>לטיפול</div>
          {risky > 0 && (
            <Row icon={<AlertTriangle size={16} color="var(--red)"/>}
                 text={`${risky} מנויים שבוטלו או הוחלפו, והוראת הקבע לא אושרה כעצורה ב-PayPlus — סיכון לחיוב כפול. לבדוק ב-PayPlus ידנית.`}/>
          )}
          {manualStop > 0 && (
            <Row icon={<AlertTriangle size={16} color="var(--red)"/>}
                 text={`${manualStop} ביטולים בלי הוראת קבע ידועה — לעצור ב-PayPlus ידנית ולסגור את המשימה למטה.`}/>
          )}
          {summary.alerts.stuckCheckouts.length > 0 && (
            <Row icon={<AlertTriangle size={16} color="var(--yellow)"/>} text={`${summary.alerts.stuckCheckouts.length} דפי תשלום פתוחים יותר מיממה`}/>
          )}
          {summary.alerts.pastDue.length > 0 && (
            <Row icon={<AlertTriangle size={16} color="var(--yellow)"/>} text={`${summary.alerts.pastDue.length} מנויים בפיגור תשלום`}/>
          )}
        </div>
      )}

      <BillingTasks tasks={data.tasks ?? null} onResolve={resolve} />

      <StuckEvents events={data.stuck_events ?? null} onClose={closeStuck} />

      <div style={card}>
        <div style={h2}>מנויים ({data.subscriptions.length})</div>
        {data.subscriptions.length === 0 ? (
          <div style={{ color: "var(--text-3)", fontSize: "14px" }}>עדיין אין מנויים משלמים.</div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
              <thead>
                <tr style={{ color: "var(--text-3)", textAlign: "right" }}>
                  <th style={th}>לקוח</th><th style={th}>מסלול</th><th style={th}>סטטוס</th>
                  <th style={th}>סכום</th><th style={th}>חיוב הבא / סיום</th><th style={th}>מייסדים</th>
                </tr>
              </thead>
              <tbody>
                {data.subscriptions.map((s) => (
                  <tr key={s.id} style={{ borderTop: "1px solid var(--border)" }}>
                    <td style={td}>{s.owner_name ?? "—"}<div style={{ fontSize: "11px", color: "var(--text-3)" }}>{OWNER_LABEL[s.owner_type] ?? s.owner_type}</div></td>
                    <td style={td}>{anyPlanLabel(s.plan_id)}</td>
                    <td style={td}>{s.status === "trialing" && s.replaces_subscription_id ? "החלפת מסלול מתוזמנת" : (STATUS_LABELS[s.status] ?? s.status)}
                      {s.ended_reason && <div style={{ fontSize: "11px", color: "var(--text-3)" }}>{ENDED_LABELS[s.ended_reason] ?? s.ended_reason}</div>}</td>
                    <td style={td}>{ils(s.amount_ils)}</td>
                    <td style={td}>{fmtDate(s.current_period_end ?? s.trial_ends_at)}</td>
                    <td style={td}>{s.founding_price ? "כן" : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div style={card}>
        <div style={h2}>מנויים ללא תשלום ({data.compBuildings.length})</div>
        {data.compBuildings.length === 0 ? (
          <div style={{ color: "var(--text-3)", fontSize: "14px" }}>אין.</div>
        ) : data.compBuildings.map((b) => (
          <div key={b.id} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", fontSize: "13px" }}>
            <span>{b.name} · {anyPlanLabel(b.plan)}</span>
            <span style={{ color: "var(--text-3)" }}>{b.comp_reason}</span>
          </div>
        ))}
      </div>

      {(data.compCompanies?.length ?? 0) > 0 && (
        <div style={card}>
          <div style={h2}>חברות ניהול במסלול ללא תשלום ({data.compCompanies!.length})</div>
          {data.compCompanies!.map((c) => (
            <div key={c.id} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", fontSize: "13px" }}>
              <span>{c.name} · {anyPlanLabel(c.plan)}</span>
              <span style={{ color: "var(--text-3)" }}>{c.comp_reason}</span>
            </div>
          ))}
        </div>
      )}

      <div style={card}>
        <div style={h2}>יומן חיובים — 50 אחרונים</div>
        {(data.ledger?.length ?? 0) === 0 ? (
          <div style={{ color: "var(--text-3)", fontSize: "14px" }}>עוד לא נרשמו חיובים.</div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
              <thead>
                <tr style={{ color: "var(--text-3)", textAlign: "right" }}>
                  <th style={th}>תאריך</th><th style={th}>לקוח</th><th style={th}>מסלול</th><th style={th}>סכום</th><th style={th}>סטטוס</th><th style={th}>חשבונית</th>
                </tr>
              </thead>
              <tbody>
                {data.ledger!.map((r) => (
                  <tr key={r.id} style={{ borderTop: "1px solid var(--border)" }}>
                    <td style={td}>{fmtDate(r.paid_at ?? r.created_at)}</td>
                    <td style={td}>{r.owner_name ?? "—"}<div style={{ fontSize: "11px", color: "var(--text-3)" }}>{OWNER_LABEL[r.owner_type] ?? r.owner_type}</div></td>
                    <td style={td}>{anyPlanLabel(r.plan)}</td>
                    <td style={td}>{ils(r.amount)}</td>
                    <td style={td}>{r.status === "paid" ? "שולם" : r.status ?? "—"}</td>
                    <td style={td}>{r.invoice_number ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <BillingRefunds refunds={data.refunds ?? null} />

      <div style={card}>
        <div style={h2}>אירועים אחרונים מ-PayPlus</div>
        {data.events.length === 0 ? (
          <div style={{ color: "var(--text-3)", fontSize: "14px" }}>עוד לא התקבלו אירועים.</div>
        ) : data.events.map((e, i) => (
          <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "5px 0", fontSize: "12px" }}>
            {/* PAY-0: דחייה של callback חתום (נרשמת מ-PAY-0) — בעברית, עם הסיבה; ב"בקרת כסף" היא אריח קריטי */}
            {e.status === "failed"
              ? <span style={{ color: "var(--red)", fontWeight: 600 }}>נדחה — {billingRejection(e.error).label}</span>
              : <span>{e.event_type} · {e.status}</span>}
            <span style={{ color: "var(--text-3)" }}>{new Date(e.received_at).toLocaleString("he-IL", { timeZone: "Asia/Jerusalem" })}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const th: React.CSSProperties = { padding: "8px 6px", fontWeight: 600 };
const td: React.CSSProperties = { padding: "8px 6px" };

function Row({ icon, text }: { icon: React.ReactNode; text: string }) {
  return <div style={{ display: "flex", gap: "8px", alignItems: "flex-start", fontSize: "14px", lineHeight: 1.5 }}>{icon}<span>{text}</span></div>;
}

function Kpi({ label, value, alert }: { label: string; value: string | number; alert?: boolean }) {
  return (
    <div style={{ ...card, borderColor: alert ? "var(--yellow)" : "var(--border)" }}>
      <div style={{ fontSize: "11px", color: "var(--text-3)", marginBottom: "8px" }}>{label}</div>
      <div style={{ fontSize: "20px", fontWeight: 800 }}>{value}</div>
    </div>
  );
}
