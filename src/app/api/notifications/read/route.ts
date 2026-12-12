// src/app/api/notifications/read/route.ts — panel 66: התראה אחת נקראה (לחיצה עליה במרכז ההתראות; עד עכשיו רק "סמן הכל").
// רק panel_notifications (לעולם לא ההתראות של הדיירים), ורק התראה שהתפקיד רואה: אותו מסנן של הדיווחים כמו ברשימה וב"סמן הכל".
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { guard } from "@/lib/guard";
import { adminClient } from "@/lib/supabase";
import { can } from "@/lib/permissions";
import { reportRowsFilter } from "@/lib/dmReports";

const Body = z.object({ id: z.string().uuid() });

export async function POST(req: NextRequest) {
  const g = await guard();
  if (!g.ok) return g.response;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "בקשה לא תקינה" }, { status: 400 });

  let q = adminClient
    .from("panel_notifications")
    .update({ is_read: true })
    .eq("id", parsed.data.id)
    .eq("is_read", false);
  const hidden = reportRowsFilter(can(g.session.role, "dm_reports.read"), can(g.session.role, "content_reports.read"));
  if (hidden) q = q.or(hidden);
  const { error } = await q;
  if (error) return NextResponse.json({ error: "לא סומן" }, { status: 503 });
  return NextResponse.json({ ok: true });
}
