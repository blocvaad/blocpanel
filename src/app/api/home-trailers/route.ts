// src/app/api/home-trailers/route.ts — bloc HOME-14 (החלטה 980; SQL 280): הטריילרים של המדף "סרטים מומלצים" במסך הבית של bloc.
//   GET  → { movies, canManage } — home_studio.read (כולם בצוות): כל הרשימה של bloc, עם הטריילר שנמצא לכל סרט (או null).
//   POST { action: 'set_trailer', key, youtube, length } | { action: 'clear_trailer', key } — home_studio.manage (מנהל וסופר-אדמין;
//        נבדק גם ב-bloc).
//      | { action: 'find_trailers' } — panel 49 (bloc HOME-15, החלטה 998): "חיפוש עכשיו" — bloc מריץ מיד את החיפוש של הקרון (עד 45
//        שניות; כאן מחכים עד 55) → { ok, found: { rss, api, gone, checked }, key }.
// הכל דרך bloc (/api/internal/home-movies, חתום). יומן הפאנל: HOME_TRAILER_SET / HOME_TRAILER_CLEARED (הסרט והמזהה),
// HOME_TRAILERS_FOUND (כמה נמצאו); כשל — HOME_TRAILER_FAILED עם הקוד של bloc. הצלחה רק כש-bloc ענה בצורה המוכרת.
import { NextRequest, NextResponse } from "next/server";
import { guard } from "@/lib/guard";
import { auditLog } from "@/lib/auth";
import { callBloc } from "@/lib/blocApi";
import { can } from "@/lib/permissions";
import { parseBody } from "@/lib/validation";
import { actorOf, firstIp } from "@/lib/moneyActions";
import { FIND_TIMEOUT_MS, isFoundStats, isTrailerInfo, isTrailerMovie, trailerActionSchema, trailerFailure } from "@/lib/homeTrailers";

export const dynamic = "force-dynamic";
// "חיפוש עכשיו" מחכה ל-bloc עד 55 שניות
export const maxDuration = 60;
const NO_STORE = { "Cache-Control": "no-store" };

export async function GET() {
  const g = await guard({ permission: "home_studio.read" });
  if (!g.ok) return g.response;
  const r = await callBloc("/api/internal/home-movies", { action: "trailers", actor: actorOf(g.session) });
  if (!r.ok) { const f = trailerFailure(r); return NextResponse.json({ error: f.error, code: f.code }, { status: f.status, headers: NO_STORE }); }
  const movies = Array.isArray(r.data.trailers) ? (r.data.trailers as unknown[]).filter(isTrailerMovie) : null;
  if (!movies) return NextResponse.json({ error: "bloc ענה בצורה לא צפויה. נסו שוב אחרי הפריסה.", code: "bad_shape" }, { status: 502, headers: NO_STORE });
  return NextResponse.json({ movies, canManage: can(g.session.role, "home_studio.manage") }, { headers: NO_STORE });
}

export async function POST(req: NextRequest) {
  const g = await guard({ permission: "home_studio.manage" });
  if (!g.ok) return g.response;
  const p = await parseBody(req, trailerActionSchema);
  if (!p.ok) return p.response;
  const body = p.data;
  const ip = firstIp(req.headers.get("x-forwarded-for"));
  if (body.action === "find_trailers") {
    const f = await callBloc("/api/internal/home-movies", { action: "find_trailers", actor: actorOf(g.session) }, { timeoutMs: FIND_TIMEOUT_MS });
    if (!f.ok) {
      await auditLog(g.session, "HOME_TRAILER_FAILED", "home_trailer", "all", { action: "find_trailers", code: f.code ?? null, status: f.status }, ip);
      const e = trailerFailure(f);
      return NextResponse.json({ error: e.error, code: e.code }, { status: e.status });
    }
    if (f.data.ok !== true || !isFoundStats(f.data.found)) {
      await auditLog(g.session, "HOME_TRAILER_FAILED", "home_trailer", "all", { action: "find_trailers", code: "bad_shape" }, ip);
      return NextResponse.json({ error: "bloc ענה בצורה לא צפויה. רעננו את הדף ובדקו מה נמצא.", code: "bad_shape" }, { status: 502 });
    }
    const found = f.data.found;
    const key = f.data.key === true;
    await auditLog(g.session, "HOME_TRAILERS_FOUND", "home_trailer", "all", { rss: found.rss, api: found.api, gone: found.gone, checked: found.checked, key }, ip);
    return NextResponse.json({ ok: true, found: { rss: found.rss, api: found.api, gone: found.gone, checked: found.checked }, key });
  }
  const r = await callBloc("/api/internal/home-movies", { ...body, actor: actorOf(g.session) });
  if (!r.ok) {
    await auditLog(g.session, "HOME_TRAILER_FAILED", "home_trailer", body.key, { action: body.action, code: r.code ?? null, status: r.status }, ip);
    const f = trailerFailure(r);
    return NextResponse.json({ error: f.error, code: f.code }, { status: f.status });
  }
  if (body.action === "clear_trailer") {
    if (r.data.ok !== true) return NextResponse.json({ error: "bloc ענה בצורה לא צפויה. רעננו את הדף ובדקו.", code: "bad_shape" }, { status: 502 });
    await auditLog(g.session, "HOME_TRAILER_CLEARED", "home_trailer", body.key, {}, ip);
    return NextResponse.json({ ok: true });
  }
  const trailer = isTrailerInfo(r.data.trailer) ? r.data.trailer : null;
  if (r.data.ok !== true || !trailer) {
    await auditLog(g.session, "HOME_TRAILER_FAILED", "home_trailer", body.key, { action: "set_trailer", code: "bad_shape" }, ip);
    return NextResponse.json({ error: "bloc ענה בצורה לא צפויה, וייתכן שהטריילר נשמר. רעננו את הדף ובדקו.", code: "bad_shape" }, { status: 502 });
  }
  await auditLog(g.session, "HOME_TRAILER_SET", "home_trailer", body.key, { youtube_id: trailer.youtube_id }, ip);
  return NextResponse.json({ ok: true, trailer });
}
