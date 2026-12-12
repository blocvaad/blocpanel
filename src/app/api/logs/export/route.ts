// src/app/api/logs/export/route.ts — ייצוא יומן הפעולות ל-CSV (bloc PANEL-OPS-1, החלטה 923; ביקורת הפאנל #3).
// GET עם אותו סינון כמו /logs (lib/auditQuery) → קובץ CSV (בטוח לאקסל — lib/csv), עד 5,000 שורות. מנהל ומעלה (audit.read).
// מה שמוסתר מהתפקיד (דיווחים) מוסתר גם כאן. הייצוא עצמו נרשם ביומן (LOGS_EXPORTED: הסינון ומספר השורות). קריאה שנכשלה — 503,
// לא קובץ ריק.
import { NextRequest, NextResponse } from "next/server";
import { guard } from "@/lib/guard";
import { auditLog } from "@/lib/auth";
import { adminClient } from "@/lib/supabase";
import { can } from "@/lib/permissions";
import { reportRowsFilter } from "@/lib/dmReports";
import { AUDIT_LABELS } from "@/lib/auditLabels";
import { fetchAll } from "@/lib/fetchAll";
import { toCsv } from "@/lib/csv";
import { firstIp } from "@/lib/moneyActions";
import { LOG_EXPORT_MAX, applyLogFilters, metaText, parseLogFilters, type LogRow } from "@/lib/auditQuery";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const when = (d: string) => new Date(d).toLocaleString("he-IL", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jerusalem" });

export async function GET(req: NextRequest) {
  const g = await guard({ permission: "audit.read" });
  if (!g.ok) return g.response;
  const f = parseLogFilters(new URL(req.url).searchParams);
  const hidden = reportRowsFilter(can(g.session.role, "dm_reports.read"), can(g.session.role, "content_reports.read"));

  const r = await fetchAll<LogRow>((from, to) => {
    let q = adminClient.from("panel_audit_logs").select("id, action, admin_email, entity_type, entity_id, metadata, created_at");
    if (hidden) q = q.or(hidden);
    return applyLogFilters(q, f).order("created_at", { ascending: false }).order("id", { ascending: false }).range(from, to) as never;
  }, { pageSize: 1000, maxPages: Math.ceil(LOG_EXPORT_MAX / 1000) });
  if (r.error) return NextResponse.json({ error: "היומן לא נטען, ולכן לא נוצר קובץ. נסו שוב." }, { status: 503 });

  const rows = r.rows.slice(0, LOG_EXPORT_MAX);
  const csv = toCsv(
    ["מתי (שעון ישראל)", "פעולה", "קוד הפעולה", "איש צוות", "סוג ישות", "מזהה", "פרטים"],
    rows.map((l) => [when(l.created_at), AUDIT_LABELS[l.action]?.label ?? l.action, l.action, l.admin_email ?? "system", l.entity_type, l.entity_id, metaText(l.metadata)]),
  );
  await auditLog(g.session, "LOGS_EXPORTED", "panel_audit_logs", undefined, {
    filters: { admin: f.admin, action: f.action, entity: f.entity, entity_id: f.entityId, from: f.from, to: f.to }, rows: rows.length, truncated: r.truncated,
  }, firstIp(req.headers.get("x-forwarded-for")));
  // panel 66: התאריך בשם הקובץ לפי ישראל (בחצות לא "אתמול" של UTC)
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="panel-log-${day}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
