// src/app/api/documents/route.ts — bloc LAUNCH-3a (שלב 11, החלטות 782, 786): הרשימה של מסך "מסמכים" — GET ?tab=issued|received&… ·
// documents.read (כל התפקידים). בלי שמות של אנשים (הדירה בלבד), מספר עוסק מקוצר — bloc מחליט מה יוצא. no-store: הנתונים לא נכנסים
// לעותק של הדף שה-service worker של הפאנל שומר.
import { NextRequest, NextResponse } from "next/server";
import { guard } from "@/lib/guard";
import { docFilterOf } from "@/lib/documents";
import { loadDocuments } from "@/lib/documentsServer";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const noStore = { "Cache-Control": "no-store" };

export async function GET(req: NextRequest) {
  const g = await guard({ permission: "documents.read" });
  if (!g.ok) return g.response;
  const data = await loadDocuments(g.session, docFilterOf(Object.fromEntries(req.nextUrl.searchParams.entries())));
  if (data.state === "missing") return NextResponse.json(data, { status: 503, headers: noStore });
  if (data.state === "error") return NextResponse.json(data, { status: 502, headers: noStore });
  return NextResponse.json(data, { headers: noStore });
}
