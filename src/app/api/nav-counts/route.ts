// src/app/api/nav-counts/route.ts
//
// bloc COMPANY-1 (MG-S1252, bloc החלטה 654) — המונים שליד פריטי התפריט: חברות ניהול שממתינות לאישור, ובקשות לנהל בניין שאין בו
// ועד. עד עכשיו בקשת הרשמה של חברה חיכתה ימים בלי שמישהו בצוות ראה אותה — המונה היה רק בתוך מסך החברות.
// מונה שלא נטען — null (התפריט לא מציג מספר; לעולם לא 0 על כשל).
// bloc LAUNCH-2 (775): גם כמה משובים חדשים מחכים (product_feedback, דרך panel-db — רק הספירה).
// bloc MGMT-TRUST (1236): ופניות חדשות להזמנת חברת ניהול (management_company_leads; בלי 294 — null).
import { NextResponse } from "next/server";
import { guard } from "@/lib/guard";
import { adminClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  const g = await guard();
  if (!g.ok) return g.response;
  const [companies, links, feedback, leads] = await Promise.all([
    (adminClient as any).from("management_companies").select("id", { count: "exact", head: true }).eq("status", "pending_approval"),
    (adminClient as any).from("management_link_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
    (adminClient as any).from("product_feedback").select("id", { count: "exact", head: true }).eq("status", "new"),
    (adminClient as any).from("management_company_leads").select("id", { count: "exact", head: true }).eq("status", "new"),
  ]);
  return NextResponse.json(
    {
      companies: companies.error ? null : companies.count ?? 0, links: links.error ? null : links.count ?? 0, feedback: feedback.error ? null : feedback.count ?? 0,
      leads: leads.error ? null : leads.count ?? 0,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
