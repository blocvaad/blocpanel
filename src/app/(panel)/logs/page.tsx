import Link from "next/link";
import { adminClient } from "@/lib/supabase";
import { requirePageSession } from "@/lib/pageAuth";
import { AUDIT_LABELS as AL } from "@/lib/auditLabels";
import { can } from "@/lib/permissions";
import { reportRowsFilter } from "@/lib/dmReports";
import { LOG_PAGE, applyLogFilters, hasFilters, logsQuery, parseLogFilters, type LogRow } from "@/lib/auditQuery";
export const dynamic = "force-dynamic";

// יומן הפעולות (bloc PANEL-OPS-1, החלטה 923; ביקורת הפאנל #3, #19): מנהל ומעלה (audit.read). סינון לפי איש צוות, פעולה,
// סוג ישות, מזהה ותאריכים (ימים בישראל); 50 בעמוד; ייצוא CSV של מה שמסונן. קריאה שנכשלה — נאמרת, לא "אין פעולות".

function when(d: string) {
  return new Date(d).toLocaleString("he-IL", { day: "numeric", month: "numeric", year: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jerusalem" });
}

const input: React.CSSProperties = { minHeight: "44px", padding: "0 12px", borderRadius: "10px", border: "1px solid var(--border)", background: "var(--card)", color: "var(--text)", fontSize: "14px", width: "100%" };
const label: React.CSSProperties = { display: "flex", flexDirection: "column", gap: "4px", fontSize: "13px", color: "var(--text-3)" };

export default async function LogsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requirePageSession("audit.read");
  const raw = await searchParams;
  const sp = new URLSearchParams(Object.entries(raw).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : [])));
  const f = parseLogFilters(sp);
  const from = (f.page - 1) * LOG_PAGE;

  let q = adminClient
    .from("panel_audit_logs")
    // S345 (שלב 4): רק מה שהמסך מציג (בלי כתובת ה-IP של הצוות — היא במסך האבטחה)
    .select("id, action, admin_email, entity_type, entity_id, metadata, created_at", { count: "exact" });
  // MOD-1 (סקירה #7): פעולות על דיווחים על שיחות פרטיות — רק למי שרואה דיווחים; bloc SAFETY-1: גם על דיווחים על תוכן.
  const hidden = reportRowsFilter(can(session.role, "dm_reports.read"), can(session.role, "content_reports.read"));
  if (hidden) q = q.or(hidden);
  q = applyLogFilters(q, f);
  const { data, count, error } = await q.order("created_at", { ascending: false }).order("id", { ascending: false }).range(from, from + LOG_PAGE - 1);
  const logs = (data ?? []) as LogRow[];
  const total = typeof count === "number" ? count : null;
  const pages = total === null ? null : Math.max(1, Math.ceil(total / LOG_PAGE));
  const actions = Object.entries(AL).sort((a, b) => a[1].label.localeCompare(b[1].label, "he"));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }} dir="rtl">
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
        <div>
          <h1 style={{ fontSize: "22px", fontWeight: "700", color: "var(--text)", letterSpacing: "-.03em" }}>לוג פעולות</h1>
          <p style={{ fontSize: "13.5px", color: "var(--text-3)", marginTop: "3px" }} data-logs-total={total ?? ""}>
            {error ? "היומן לא נטען" : total === null ? "" : hasFilters(f) ? `${total} פעולות לפי הסינון` : `${total} פעולות נרשמו`}
          </p>
        </div>
        {!error && (total ?? 0) > 0 && (
          <a href={`/api/logs/export${logsQuery({ ...f, page: 1 })}`} data-logs-export=""
            style={{ minHeight: "44px", display: "inline-flex", alignItems: "center", padding: "0 14px", borderRadius: "var(--pill)", border: "1px solid var(--border)", color: "var(--text)", textDecoration: "none", fontSize: "14px" }}>
            ייצוא CSV
          </a>
        )}
      </div>

      <form method="get" className="card" style={{ padding: "14px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "10px", alignItems: "end" }} data-logs-filters="">
        <label style={label}>איש צוות (מייל)<input name="admin" defaultValue={f.admin ?? ""} style={input} inputMode="email" /></label>
        <label style={label}>פעולה
          <select name="action" defaultValue={f.action ?? ""} style={input}>
            <option value="">כל הפעולות</option>
            {actions.map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </label>
        <label style={label}>סוג ישות<input name="entity" defaultValue={f.entity ?? ""} placeholder="building, person…" style={input} /></label>
        <label style={label}>מזהה<input name="entity_id" defaultValue={f.entityId ?? ""} style={input} /></label>
        <label style={label}>מתאריך<input type="date" name="from" defaultValue={f.from ?? ""} style={input} /></label>
        <label style={label}>עד תאריך<input type="date" name="to" defaultValue={f.to ?? ""} style={input} /></label>
        <div style={{ display: "flex", gap: "8px" }}>
          <button type="submit" style={{ ...input, width: "auto", background: "var(--brand)", color: "#FFFFFF", fontWeight: 600, cursor: "pointer" }}>סינון</button>
          {hasFilters(f) && <Link href="/logs" style={{ ...input, width: "auto", display: "inline-flex", alignItems: "center", textDecoration: "none" }}>ניקוי</Link>}
        </div>
      </form>

      {error ? (
        <div className="card" role="alert" style={{ padding: "20px", color: "var(--red)", fontSize: "14px" }} data-logs-error="">
          היומן לא נטען. זו תקלה בקריאה, לא סימן שאין פעולות. רעננו את הדף בעוד רגע.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }} data-logs-rows={logs.length}>
          {logs.map((log) => {
            const meta = AL[log.action];
            return (
              <div key={log.id} className="card" style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: "14px", flexWrap: "wrap" }}>
                <div style={{ padding: "6px 12px", borderRadius: "10px", flexShrink: 0, background: meta?.bg ?? "var(--surface)", color: meta?.color ?? "var(--text-3)", fontSize: "13px", fontWeight: "600" }}>
                  {meta?.label ?? log.action}
                </div>
                <div style={{ flex: 1, minWidth: "180px" }}>
                  <div style={{ fontSize: "13.5px", color: "var(--text-2)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{log.admin_email ?? "system"}</div>
                  {log.entity_id && (
                    <Link href={`/logs${logsQuery({ ...f, entity: log.entity_type ?? null, entityId: log.entity_id.toLowerCase(), page: 1 })}`}
                      style={{ fontSize: "12px", color: "var(--text-3)", fontFamily: "var(--mono)", marginTop: "2px", textDecoration: "none", display: "inline-block" }}>
                      {log.entity_type ? `${log.entity_type} · ` : ""}{log.entity_id.slice(0, 12)}…
                    </Link>
                  )}
                </div>
                <div style={{ fontSize: "12.5px", color: "var(--text-3)", flexShrink: 0, textAlign: "left" }}>{when(log.created_at)}</div>
              </div>
            );
          })}
          {logs.length === 0 && (
            <div className="card" style={{ padding: "40px", textAlign: "center", color: "var(--text-3)" }} data-logs-empty="">
              {hasFilters(f) ? "אין פעולות לפי הסינון." : "אין פעולות מתועדות."}
            </div>
          )}
        </div>
      )}

      {!error && pages !== null && pages > 1 && (
        <nav aria-label="עמודים" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "10px" }} data-logs-pages={pages}>
          {f.page > 1 && <Link href={`/logs${logsQuery(f, { page: f.page - 1 })}`} style={{ minHeight: "44px", display: "inline-flex", alignItems: "center", color: "var(--blue)" }}>הקודם</Link>}
          <span style={{ fontSize: "13.5px", color: "var(--text-3)" }}>עמוד {f.page} מתוך {pages}</span>
          {f.page < pages && <Link href={`/logs${logsQuery(f, { page: f.page + 1 })}`} style={{ minHeight: "44px", display: "inline-flex", alignItems: "center", color: "var(--blue)" }} data-logs-next="">הבא</Link>}
        </nav>
      )}
    </div>
  );
}
