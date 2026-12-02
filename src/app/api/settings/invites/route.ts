// src/app/api/settings/invites/route.ts — הזמנות לצוות (bloc PANEL-OPS-1, החלטה 918; במקום create-admin).
//   GET    → { invites: [{ id, email, full_name, role, state, expires_at, created_by_email, created_at }] } — סופר-אדמין
//   POST   { email, full_name, role (admin | support | viewer) } → { ok, link, expires_at, emailed } — סופר-אדמין + קוד אישור
//   DELETE { id } → { ok } — ביטול הזמנה פתוחה (סופר-אדמין)
// הקישור מוצג פעם אחת (ונשלח במייל, best effort); במסד רק הטביעה. מייל שכבר יש לו חשבון בפאנל — 409. הזמנה חדשה לאותו
// מייל מבטלת את הפתוחה. יומן: INVITE_CREATED / INVITE_REVOKED (מייל, תפקיד, מזהה — בלי הקישור). שגיאת מסד — משפט קבוע,
// לעולם לא הטקסט הגולמי (ביקורת הפאנל #18).
import { NextRequest, NextResponse } from "next/server";
import { guard } from "@/lib/guard";
import { auditLog } from "@/lib/auth";
import { adminClient } from "@/lib/supabase";
import { requireStepUp } from "@/lib/stepUp";
import { firstIp } from "@/lib/moneyActions";
import { ROLE_LABELS } from "@/lib/permissions";
import { sendInviteEmail } from "@/lib/email";
import { parseBody, inviteCreateSchema } from "@/lib/validation";
import { inviteExpiry, inviteLink, inviteState, newInviteToken, panelOrigin, type InviteRow } from "@/lib/invites";
import { z } from "zod";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };
const COLS = "id, email, full_name, role, expires_at, created_by_email, created_at, accepted_at, revoked_at";
const missing = (e: { code?: string } | null | undefined) => !!e && (e.code === "42P01" || e.code === "PGRST205");
const MISSING_TEXT = "הזמנות לצוות יפעלו אחרי ש-SQL 276 ירוץ ב-Supabase.";

export async function GET() {
  const g = await guard({ role: "superadmin" });
  if (!g.ok) return g.response;
  const { data, error } = await adminClient.from("panel_admin_invites").select(COLS).order("created_at", { ascending: false }).limit(30);
  if (error) return NextResponse.json({ error: missing(error) ? MISSING_TEXT : "ההזמנות לא נטענו. נסו שוב." }, { status: 503, headers: NO_STORE });
  const now = new Date();
  const invites = ((data ?? []) as InviteRow[]).map((r) => ({
    id: r.id, email: r.email, full_name: r.full_name, role: r.role, expires_at: r.expires_at, created_by_email: r.created_by_email,
    created_at: r.created_at, state: inviteState(r, now),
  }));
  return NextResponse.json({ invites }, { headers: NO_STORE });
}

export async function POST(req: NextRequest) {
  const g = await guard({ role: "superadmin" });
  if (!g.ok) return g.response;
  const p = await parseBody(req, inviteCreateSchema);
  if (!p.ok) return p.response;
  const su = requireStepUp(g.session, req);
  if (!su.ok) return su.response;
  const { email, full_name, role } = p.data;
  const ip = firstIp(req.headers.get("x-forwarded-for"));

  const { data: existing, error: exErr } = await adminClient.from("panel_admins").select("id").eq("email", email).maybeSingle();
  if (exErr) return NextResponse.json({ error: "לא הצלחנו לבדוק את המייל. נסו שוב." }, { status: 503 });
  if (existing) return NextResponse.json({ error: "למייל הזה כבר יש חשבון בפאנל. אפשר לשנות לו תפקיד ברשימה.", code: "exists" }, { status: 409 });

  const now = new Date();
  // הזמנה פתוחה קודמת לאותו מייל — מבוטלת (אחת פתוחה לכל מייל, panel_admin_invites_one_open)
  const { error: rvErr } = await adminClient.from("panel_admin_invites").update({ revoked_at: now.toISOString() })
    .eq("email", email).is("accepted_at", null).is("revoked_at", null);
  if (rvErr) return NextResponse.json({ error: missing(rvErr) ? MISSING_TEXT : "ההזמנה לא נשמרה. נסו שוב." }, { status: 503 });

  const { token, hash } = newInviteToken();
  const expires_at = inviteExpiry(now);
  const { data: row, error } = await adminClient.from("panel_admin_invites").insert({
    email, full_name, role, token_hash: hash, expires_at, created_by_email: g.session.email.slice(0, 200),
  }).select("id").single();
  if (error || !row) return NextResponse.json({ error: missing(error) ? MISSING_TEXT : "ההזמנה לא נשמרה. נסו שוב." }, { status: 503 });

  const link = inviteLink(panelOrigin(req.url), token);
  const sent = await sendInviteEmail(email, { name: full_name, roleLabel: ROLE_LABELS[role], link, by: g.session.full_name || g.session.email, expiresAt: expires_at });
  await auditLog(g.session, "INVITE_CREATED", "panel_admin_invite", row.id, { email, role, emailed: sent.ok }, ip);
  return NextResponse.json({ ok: true, link, expires_at, emailed: sent.ok }, { headers: NO_STORE });
}

const RevokeSchema = z.object({ id: z.string().uuid() }).strict();

export async function DELETE(req: NextRequest) {
  const g = await guard({ role: "superadmin" });
  if (!g.ok) return g.response;
  const p = await parseBody(req, RevokeSchema);
  if (!p.ok) return p.response;
  const id = p.data.id.toLowerCase();
  const { data, error } = await adminClient.from("panel_admin_invites").update({ revoked_at: new Date().toISOString() })
    .eq("id", id).is("accepted_at", null).is("revoked_at", null).select("id, email, role");
  if (error) return NextResponse.json({ error: missing(error) ? MISSING_TEXT : "הביטול לא נשמר. נסו שוב." }, { status: 503 });
  const r = Array.isArray(data) ? (data[0] as { email: string; role: string } | undefined) : undefined;
  if (!r) return NextResponse.json({ error: "ההזמנה כבר לא פתוחה (התקבלה, בוטלה או לא קיימת)." }, { status: 409 });
  await auditLog(g.session, "INVITE_REVOKED", "panel_admin_invite", id, { email: r.email, role: r.role }, firstIp(req.headers.get("x-forwarded-for")));
  return NextResponse.json({ ok: true });
}
