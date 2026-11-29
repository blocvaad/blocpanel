// src/app/api/documents/one/route.ts — bloc LAUNCH-3a (שלב 11, החלטות 782, 786): מסמך אחד, מלא — POST (לא GET: הפתיחה נרשמת, ב-bloc
// לפני שהמסמך יוצא וביומן הפאנל) · documents.open (מנהל וסופר-אדמין; נבדק גם ב-bloc). no-store.
//   { source: "issued" | "supplier" | "expense", id }
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { guard } from "@/lib/guard";
import { parseBody } from "@/lib/validation";
import { firstIp } from "@/lib/moneyActions";
import { openDocument } from "@/lib/documentsServer";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const noStore = { "Cache-Control": "no-store" };
const Schema = z.object({ source: z.enum(["issued", "supplier", "expense"]), id: z.string().uuid() }).strict();

export async function POST(req: NextRequest) {
  const g = await guard({ permission: "documents.open" });
  if (!g.ok) return g.response;
  const parsed = await parseBody(req, Schema);
  if (!parsed.ok) return parsed.response;
  const data = await openDocument(g.session, { source: parsed.data.source, id: parsed.data.id.toLowerCase(), ip: firstIp(req.headers.get("x-forwarded-for")) });
  if (data.state === "not_found") return NextResponse.json(data, { status: 404, headers: noStore });
  if (data.state === "missing") return NextResponse.json(data, { status: 503, headers: noStore });
  if (data.state === "error") return NextResponse.json(data, { status: data.status, headers: noStore });
  return NextResponse.json(data, { headers: noStore });
}
