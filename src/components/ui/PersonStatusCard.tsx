// PersonStatusCard — "מצב החשבון" בדף אדם (bloc PANEL-OPS-1, החלטה 921). לקריאה בלבד, לתמיכה ומעלה. מה שלא נטען — "לא
// נטען" (לא 0); מה שתלוי ב-SQL 276 — "יופיע אחרי SQL 276". בלי תוכן של התראות ובלי כתובת של מכשיר.
import { ShieldCheck } from "@/components/icons";
import { LEGAL_VIA_LABEL, denialNext, type PersonStatus } from "@/lib/personStatus";

const date = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString("he-IL", { day: "numeric", month: "numeric", year: "numeric", timeZone: "Asia/Jerusalem" }) : "אין");
const NOT_LOADED = "לא נטען";
const AFTER_SQL = "יופיע אחרי SQL 276";

function Row({ label, value, tone, k }: { label: string; value: string; tone?: "warn" | "muted"; k: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: "12px", padding: "8px 0", borderBottom: "1px solid var(--border)" }} data-status-row={k}>
      <span style={{ fontSize: "14px", color: "var(--text-3)" }}>{label}</span>
      <span style={{ fontSize: "14px", fontWeight: 600, color: tone === "warn" ? "var(--yellow)" : tone === "muted" ? "var(--text-3)" : "var(--text)", textAlign: "left" }}>{value}</span>
    </div>
  );
}

export default function PersonStatusCard({ status, now = new Date() }: { status: PersonStatus; now?: Date }) {
  const p = status.push, n = status.notifications, l = status.legal, d = status.denials;
  return (
    <section className="card" style={{ padding: "16px 18px" }} aria-label="מצב החשבון" data-person-status="" dir="rtl">
      <h2 style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "15px", fontWeight: 700, color: "var(--text)", marginBottom: "6px" }}>
        <ShieldCheck size={16} /> מצב החשבון
      </h2>
      <Row k="push" label="מכשירים עם התראות Push" tone={p && p.devices === 0 ? "warn" : undefined}
        value={p === null ? NOT_LOADED : p.devices === 0 ? "אין (התראות לא יגיעו לטלפון)" : `${p.devices}${p.last ? ` · האחרון ${date(p.last)}` : ""}`} />
      <Row k="notifications" label="התראות" value={n === null ? NOT_LOADED : `${n.week} בשבוע האחרון · ${n.unread} לא נקראו${n.last ? ` · האחרונה ${date(n.last)}` : ""}`} />
      <Row k="2fa" label="אימות דו-שלבי" value={status.twoFactor === null ? NOT_LOADED : status.twoFactor ? "פעיל" : "לא פעיל"} tone={status.twoFactor === false ? "muted" : undefined} />
      <Row k="legal" label="תקנון ופרטיות"
        value={l === null ? NOT_LOADED : l === "missing" ? AFTER_SQL : l === "none" ? "אין רישום של הסכמה" : `גרסה ${l.version} · ${date(l.accepted_at)} · ${LEGAL_VIA_LABEL[l.via] ?? l.via}`}
        tone={l === "none" ? "warn" : undefined} />
      <div style={{ paddingTop: "8px" }} data-status-row="denials">
        <span style={{ fontSize: "14px", color: "var(--text-3)" }}>בקשות הצטרפות שנדחו</span>
        {d === null ? <p style={{ fontSize: "14px", color: "var(--text)", marginTop: "4px" }}>{NOT_LOADED}</p>
          : d === "missing" ? <p style={{ fontSize: "14px", color: "var(--text-3)", marginTop: "4px" }}>{AFTER_SQL}</p>
          : d.length === 0 ? <p style={{ fontSize: "14px", color: "var(--text)", marginTop: "4px" }}>אין</p>
          : (
            <ul style={{ listStyle: "none", padding: 0, margin: "6px 0 0", display: "flex", flexDirection: "column", gap: "6px" }}>
              {d.map((x) => (
                <li key={x.building_id} style={{ fontSize: "14px", color: "var(--text)", lineHeight: 1.6 }} data-denial={x.blocked ? "blocked" : "wait"}>
                  <b>{x.building_name}</b> · {x.kind === "removed" ? "הוסר/ה" : "הבקשה נדחתה"} ב-{date(x.denied_at)} · {denialNext(x, now)}
                  {x.reason ? <span style={{ color: "var(--text-3)" }}> · הסיבה: {x.reason}</span> : null}
                </li>
              ))}
            </ul>
          )}
      </div>
    </section>
  );
}
