// src/app/api/payments/export/route.ts — panel 66: ייצוא תשלומי הדיירים ל-CSV, עם אותו סינון של המסך (lib/paymentsQuery), עד 5,000
// שורות. עד עכשיו הייצוא היה בדפדפן ורק של 100 האחרונים. הקובץ בטוח לאקסל (lib/csv), והייצוא נרשם ביומן (PAYMENTS_EXPORTED: הסינון
// ומספר השורות, בלי שמות). קריאה שנכשלה — 503, לא קובץ ריק.
import { NextRequest, NextResponse } from "next/server";
import { guard } from "@/lib/guard";
import { auditLog } from "@/lib/auth";
import { adminClient } from "@/lib/supabase";
import { fetchAll } from "@/lib/fetchAll";
import { toCsv } from "@/lib/csv";
import { firstIp } from "@/lib/moneyActions";
import { paymentStatusLabel } from "@/lib/paymentStatus";
import { PAYMENTS_EXPORT_MAX, applyPaymentFilters, parsePaymentsQuery } from "@/lib/paymentsQuery";
import type { PanelPayment } from "@/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** היום בישראל (YYYY-MM-DD) לשם הקובץ, לא היום של UTC. */
const ilToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const day = (d: string) => new Date(d).toLocaleDateString("he-IL", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Jerusalem" });

export async function GET(req: NextRequest) {
  const g = await guard({ permission: "payments.read" });
  if (!g.ok) return g.response;
  const f = parsePaymentsQuery(Object.fromEntries(new URL(req.url).searchParams));

  const r = await fetchAll<PanelPayment>((from, to) =>
    applyPaymentFilters(adminClient.from("panel_payments_view").select("*"), f)
      .order("created_at", { ascending: false }).order("id", { ascending: false }).range(from, to) as never,
  { pageSize: 1000, maxPages: Math.ceil(PAYMENTS_EXPORT_MAX / 1000) });
  if (r.error) return NextResponse.json({ error: "התשלומים לא נטענו, ולכן לא נוצר קובץ. נסו שוב." }, { status: 503 });

  const rows = r.rows.slice(0, PAYMENTS_EXPORT_MAX);
  const csv = toCsv(
    ["תאריך", "בניין", "דייר", "דירה", "סכום", "סטטוס", "תיאור", "מזהה"],
    rows.map((p) => [day(p.created_at), p.building_name, p.tenant_name ?? "", p.apartment_display === "🔒" ? "מוסתר" : p.apartment_display,
      Number(p.amount), paymentStatusLabel(p.status), p.description ?? "", p.id]),
  );
  await auditLog(g.session, "PAYMENTS_EXPORTED", "payments", undefined, {
    filters: { q: f.q ? "yes" : "", status: f.status }, rows: rows.length, truncated: r.truncated,
  }, firstIp(req.headers.get("x-forwarded-for")));
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="payments-${ilToday()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
