// src/app/api/system-banner/route.ts — באנר המערכת (bloc PANEL-OPS-1, החלטה 924).
//   GET  → { live, recent, canManage } — banner.read (כולם). מי שאין לו banner.manage — בלי המיילים של הצוות.
//   POST { action: 'create', message, severity, audience, hours } | { action: 'end', id } — banner.manage (מנהל ומעלה).
// הכל דרך bloc (/api/internal/system-banner, חתום). יומן הפאנל: SYSTEM_BANNER_CREATED / SYSTEM_BANNER_ENDED (הטקסט, החומרה,
// הקהל והתוקף); כשל — SYSTEM_BANNER_FAILED עם הקוד של bloc.
import { NextRequest, NextResponse } from "next/server";
import { guard } from "@/lib/guard";
import { auditLog } from "@/lib/auth";
import { callBloc } from "@/lib/blocApi";
import { can } from "@/lib/permissions";
import { parseBody, bannerActionSchema } from "@/lib/validation";
import { actorOf, firstIp } from "@/lib/moneyActions";
import { bannerFailure, withoutStaffEmails, type BannerRecord } from "@/lib/systemBanner";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };

const isRecord = (x: unknown): x is BannerRecord => !!x && typeof x === "object" && typeof (x as BannerRecord).id === "string" && typeof (x as BannerRecord).message === "string";

export async function GET() {
  const g = await guard({ permission: "banner.read" });
  if (!g.ok) return g.response;
  const r = await callBloc("/api/internal/system-banner", { action: "list", actor: actorOf(g.session) });
  if (!r.ok) { const f = bannerFailure(r); return NextResponse.json({ error: f.error, code: f.code }, { status: f.status, headers: NO_STORE }); }
  const manage = can(g.session.role, "banner.manage");
  const shape = (b: BannerRecord) => (manage ? b : withoutStaffEmails(b));
  const recent = Array.isArray(r.data.recent) ? (r.data.recent as unknown[]).filter(isRecord).map(shape) : null;
  if (!recent) return NextResponse.json({ error: "bloc ענה בצורה לא צפויה. נסו שוב אחרי הפריסה.", code: "bad_shape" }, { status: 502, headers: NO_STORE });
  const live = isRecord(r.data.live) ? shape(r.data.live) : null;
  return NextResponse.json({ live, recent, canManage: manage }, { headers: NO_STORE });
}

export async function POST(req: NextRequest) {
  const g = await guard({ permission: "banner.manage" });
  if (!g.ok) return g.response;
  const p = await parseBody(req, bannerActionSchema);
  if (!p.ok) return p.response;
  const body = p.data;
  const ip = firstIp(req.headers.get("x-forwarded-for"));
  const r = await callBloc("/api/internal/system-banner", { ...body, actor: actorOf(g.session) });
  if (!r.ok) {
    await auditLog(g.session, "SYSTEM_BANNER_FAILED", "system_banner", body.action === "end" ? body.id : undefined, { action: body.action, code: r.code ?? null, status: r.status }, ip);
    const f = bannerFailure(r);
    return NextResponse.json({ error: f.error, code: f.code }, { status: f.status });
  }
  if (body.action === "create") {
    const banner = isRecord(r.data.banner) ? r.data.banner : null;
    if (r.data.ok !== true || !banner) {
      await auditLog(g.session, "SYSTEM_BANNER_FAILED", "system_banner", undefined, { action: "create", code: "bad_shape" }, ip);
      return NextResponse.json({ error: "bloc ענה בצורה לא צפויה, וייתכן שהבאנר פורסם. רעננו את הדף ובדקו.", code: "bad_shape" }, { status: 502 });
    }
    await auditLog(g.session, "SYSTEM_BANNER_CREATED", "system_banner", banner.id, {
      message: body.message, severity: body.severity, audience: body.audience, hours: body.hours, ends_at: banner.ends_at, ended_previous: Number(r.data.ended ?? 0),
    }, ip);
    return NextResponse.json({ ok: true, banner, ended: Number(r.data.ended ?? 0) });
  }
  if (r.data.ok !== true) return NextResponse.json({ error: "bloc ענה בצורה לא צפויה. רעננו את הדף ובדקו.", code: "bad_shape" }, { status: 502 });
  await auditLog(g.session, "SYSTEM_BANNER_ENDED", "system_banner", body.id, {}, ip);
  return NextResponse.json({ ok: true });
}
