import { NextResponse } from "next/server";
import { z } from "zod";
import { guard } from "@/lib/guard";
import { auditLog } from "@/lib/auth";
import { callBloc } from "@/lib/blocApi";
import { actorOf } from "@/lib/moneyActions";

export const dynamic = "force-dynamic";

// POST /api/billing/refunds — bloc PAY-HYP-2b (החלטה 1113): רישום החזר שכבר נעשה בפורטל של Hyp, על תשלום אחד ל-bloc.
// סופר-אדמין בלבד (billing.manage). הפאנל לא כותב בעצמו: בקשה חתומה ל-bloc (internal/billing → record_refund →
// bloc_refund_record, 286), שבודק שהתשלום עבר, שהסכום לא עולה על מה שנשאר להחזיר, ומפעיל את מה שנבחר:
//   end  — מה שהוחזר מסתיים עכשיו (המנוי / היחידות שלא נוצלו / ההקפצה), keep — רק רישום (החזר של רצון טוב).
// אותו מספר החזר שוב — "כבר נרשם" (bloc עונה duplicate, בלי הודעה שנייה למשלם). כל רישום נכנס ליומן של הפאנל.
// כל שגיאה בעברית — היא מוצגת לצוות כמו שהיא.
const AMOUNT_TEXT = "סכום ההחזר: באגורות, מספר שלם בין 1 ל-10,000,000";
const Body = z.object({
  order_id: z.string({ invalid_type_error: "התשלום לא תקין", required_error: "התשלום לא תקין" }).uuid("התשלום לא תקין"),
  amount_agorot: z.number({ invalid_type_error: AMOUNT_TEXT, required_error: AMOUNT_TEXT }).int(AMOUNT_TEXT).min(1, AMOUNT_TEXT).max(10_000_000, AMOUNT_TEXT),
  hyp_ref: z.string({ invalid_type_error: "חסר מספר ההחזר ב-Hyp", required_error: "חסר מספר ההחזר ב-Hyp" }).trim()
    .regex(/^[0-9A-Za-z-]{1,40}$/, "מספר ההחזר ב-Hyp: ספרות ואותיות לועזיות בלבד, עד 40"),
  effect: z.enum(["end", "keep"], { errorMap: () => ({ message: "בחרו מה קורה עם מה שהוחזר" }) }),
  note: z.string({ invalid_type_error: "נדרש תיעוד של 10 תווים לפחות", required_error: "נדרש תיעוד של 10 תווים לפחות" }).trim()
    .min(10, "נדרש תיעוד של 10 תווים לפחות").max(1000, "התיעוד ארוך מדי (עד 1,000 תווים)"),
});

export async function POST(req: Request) {
  const g = await guard({ permission: "billing.manage" });
  if (!g.ok) return g.response;

  let raw: unknown;
  try { raw = await req.json(); } catch { return NextResponse.json({ error: "גוף הבקשה אינו JSON" }, { status: 400 }); }
  const parsed = Body.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "בקשה לא תקינה" }, { status: 400 });
  const body = parsed.data;

  const r = await callBloc("/api/internal/billing", { action: "record_refund", ...body, actor: actorOf(g.session) });
  if (!r.ok) return NextResponse.json({ error: r.error, ...(r.code ? { code: r.code } : {}) }, { status: r.status });

  const d = r.data as Record<string, unknown>;
  const result = d.result === "duplicate" ? "duplicate" : "recorded";
  await auditLog(g.session, "BILLING_REFUND_RECORDED", "bloc_order", body.order_id, {
    amount_agorot: body.amount_agorot, hyp_ref: body.hyp_ref, effect: body.effect, result, note: body.note,
    refund_id: typeof d.refund_id === "string" ? d.refund_id : null, actor_email: g.session.email,
  });
  return NextResponse.json({
    ok: true, result, effect: d.effect === "ended" ? "ended" : "kept",
    ...(typeof d.revoked_units === "number" ? { revoked_units: d.revoked_units } : {}),
    ...(d.already_ended === true ? { already_ended: true } : {}),
  });
}
