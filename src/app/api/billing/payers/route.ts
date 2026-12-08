import { NextRequest, NextResponse } from "next/server";
import { guard } from "@/lib/guard";
import { readBloc } from "@/lib/blocRead";
import { actorOf } from "@/lib/moneyActions";

export const dynamic = "force-dynamic";

// GET /api/billing/payers — bloc PAY-HYP-2b (החלטות 1113–1114): כל מי ששילם ל-bloc במסוף של bloc ב-Hyp — מה שילם, כמה ממנו
// נוצל, מה כבר הוחזר וכמה מגיע לו עכשיו (החישוב ב-bloc, lib/billing/proration). סופר-אדמין בלבד (billing.manage), כמו הפעולות.
//   בלי פרמטרים — כל המשלמים; ?owner_type=building|management_company|supplier|user&owner_id=<uuid> — משלם אחד, כל תשלום שלו
//   (bloc PAY-HYP-2c: גם ספק — Pro לספקים).
// קריאה בלבד. כשל בערוץ ל-bloc — 502 עם הסיבה (המסך אומר "לא נטען"), אף פעם לא רשימה ריקה.
const OWNER_TYPES = ["building", "management_company", "supplier", "user"] as const;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(req: NextRequest) {
  const g = await guard({ permission: "billing.manage" });
  if (!g.ok) return g.response;

  const ownerType = req.nextUrl.searchParams.get("owner_type");
  const ownerId = req.nextUrl.searchParams.get("owner_id");
  if (ownerType !== null || ownerId !== null) {
    if (!OWNER_TYPES.includes(ownerType as (typeof OWNER_TYPES)[number]) || !ownerId || !UUID_RE.test(ownerId)) {
      return NextResponse.json({ error: "משלם לא תקין" }, { status: 400, headers: NO_STORE });
    }
    const r = await readBloc("bloc_payer", { owner_type: ownerType, owner_id: ownerId.toLowerCase() }, actorOf(g.session));
    if (!r.ok) return NextResponse.json({ error: r.error, code: r.code ?? "BLOC" }, { status: 502, headers: NO_STORE });
    return NextResponse.json(r.data, { headers: NO_STORE });
  }
  const r = await readBloc("bloc_payers", {}, actorOf(g.session));
  if (!r.ok) return NextResponse.json({ error: r.error, code: r.code ?? "BLOC" }, { status: 502, headers: NO_STORE });
  return NextResponse.json(r.data, { headers: NO_STORE });
}
