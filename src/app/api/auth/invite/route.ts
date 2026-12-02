// src/app/api/auth/invite/route.ts — קבלת הזמנה לפאנל (bloc PANEL-OPS-1, החלטה 918). ציבורי (ב-middleware): מי שמחזיק
// בקישור עוד אין לו חשבון. האימות — הקישור עצמו (43 תווים אקראיים; במסד רק הטביעה), עם הגבלת קצב לפי IP.
//   POST { token, password (12+) } → { ok: true } — נוצר חשבון בפאנל (המייל, השם והתפקיד מההזמנה; הסיסמה — bcrypt), וההזמנה
//   מסומנת "התקבלה". הסימון קודם (מותנה: פתוחה ולא פגה) — כך קישור משמש פעם אחת גם בשתי לחיצות במקביל; נכשל יצירת החשבון —
//   הסימון חוזר. משם — כניסה רגילה: מייל, סיסמה וקוד במייל.
// כשל: 400 (קלט), 404 (קישור לא קיים / לא בתוקף — אותה תשובה לכולם), 409 (כבר יש חשבון), 429, 503. בלי הודעות גולמיות.
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { adminClient } from "@/lib/supabase";
import { auditLog } from "@/lib/auth";
import { loginRatelimit } from "@/lib/ratelimit";
import { firstIp } from "@/lib/moneyActions";
import { parseBody, inviteAcceptSchema } from "@/lib/validation";
import { inviteHash, inviteState, type InviteRow } from "@/lib/invites";

export const dynamic = "force-dynamic";
const GONE = "הקישור כבר לא בתוקף (פג, נוצל או בוטל). בקשו מסופר-אדמין קישור חדש.";

export async function POST(req: NextRequest) {
  const ip = firstIp(req.headers.get("x-forwarded-for")) ?? "unknown";
  try {
    const { success } = await loginRatelimit.limit(`invite:${ip}`);
    if (!success) return NextResponse.json({ error: "יותר מדי ניסיונות. נסו שוב בעוד רבע שעה." }, { status: 429 });
  } catch { /* Redis לא זמין — ממשיכים: הקישור עצמו הוא 256 ביט אקראי */ }

  const p = await parseBody(req, inviteAcceptSchema);
  if (!p.ok) return p.response;
  const hash = inviteHash(p.data.token);
  const { data: inv, error } = await adminClient.from("panel_admin_invites")
    .select("id, email, full_name, role, expires_at, created_by_email, created_at, accepted_at, revoked_at").eq("token_hash", hash).maybeSingle();
  if (error) return NextResponse.json({ error: "לא הצלחנו לבדוק את הקישור. נסו שוב בעוד רגע." }, { status: 503 });
  const invite = inv as InviteRow | null;
  const now = new Date();
  if (!invite || inviteState(invite, now) !== "open") return NextResponse.json({ error: GONE, code: "gone" }, { status: 404 });

  const { data: existing, error: exErr } = await adminClient.from("panel_admins").select("id").eq("email", invite.email).maybeSingle();
  if (exErr) return NextResponse.json({ error: "לא הצלחנו לבדוק את החשבון. נסו שוב בעוד רגע." }, { status: 503 });
  if (existing) return NextResponse.json({ error: "למייל הזה כבר יש חשבון בפאנל. היכנסו כרגיל.", code: "exists" }, { status: 409 });

  // סימון "התקבלה" — מותנה: עוד פתוחה ולא פגה (קישור אחד, פעם אחת)
  const stamp = now.toISOString();
  const { data: marked, error: mErr } = await adminClient.from("panel_admin_invites").update({ accepted_at: stamp })
    .eq("id", invite.id).is("accepted_at", null).is("revoked_at", null).gt("expires_at", stamp).select("id");
  if (mErr) return NextResponse.json({ error: "לא הצלחנו לקבל את ההזמנה. נסו שוב בעוד רגע." }, { status: 503 });
  if (!Array.isArray(marked) || !marked.length) return NextResponse.json({ error: GONE, code: "gone" }, { status: 404 });

  const password_hash = await bcrypt.hash(p.data.password, 12);
  const { data: admin, error: insErr } = await adminClient.from("panel_admins")
    .insert({ email: invite.email, full_name: invite.full_name, role: invite.role, password_hash }).select("id, email, full_name, role").single();
  if (insErr || !admin) {
    // החשבון לא נוצר — ההזמנה חוזרת להיות פתוחה (רק אם הסימון שלנו עוד שם)
    await adminClient.from("panel_admin_invites").update({ accepted_at: null }).eq("id", invite.id).eq("accepted_at", stamp);
    if ((insErr as { code?: string } | null)?.code === "23505") return NextResponse.json({ error: "למייל הזה כבר יש חשבון בפאנל. היכנסו כרגיל.", code: "exists" }, { status: 409 });
    return NextResponse.json({ error: "החשבון לא נוצר. נסו שוב בעוד רגע." }, { status: 503 });
  }
  await auditLog(admin as { id: string; email: string; full_name: string; role: "admin" | "support" | "viewer" }, "INVITE_ACCEPTED", "panel_admin", admin.id,
    { invite_id: invite.id, role: invite.role, invited_by: invite.created_by_email }, ip === "unknown" ? undefined : ip);
  return NextResponse.json({ ok: true });
}
