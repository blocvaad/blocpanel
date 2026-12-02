// src/app/api/search/route.ts — החיפוש הגלובלי (bloc PANEL-OPS-1, ביקורת הפאנל #1, #11, #19).
// GET ?q= → { q, results, failed }. הרשאה מפורשת search.read (כל התפקידים); פרטי קשר — לפי contact.read (lib/search).
// בלי מטמון. קריאה שנכשלה — ברשימת failed (המסך אומר "חלק מהחיפוש לא נטען"), לא "לא נמצא".
import { NextRequest, NextResponse } from "next/server";
import { guard } from "@/lib/guard";
import { adminClient } from "@/lib/supabase";
import { can } from "@/lib/permissions";
import { runSearch } from "@/lib/search";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const g = await guard({ permission: "search.read" });
  if (!g.ok) return g.response;
  const reply = await runSearch(adminClient, new URL(req.url).searchParams.get("q"), { contact: can(g.session.role, "contact.read") });
  return NextResponse.json(reply, { headers: { "Cache-Control": "no-store" } });
}
