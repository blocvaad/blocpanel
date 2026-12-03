// src/app/api/home-movies/route.ts — bloc HOME-12 (החלטה 947): "סרט הערב" במסך הבית של bloc.
//   GET  → { movies, canManage } — home_studio.read (כולם בצוות).
//   POST { action: 'save', ... } | { action: 'delete', id } — home_studio.manage (מנהל וסופר-אדמין; נבדק גם ב-bloc).
// הכל דרך bloc (/api/internal/home-movies, חתום). יומן הפאנל: HOME_MOVIE_SAVED / HOME_MOVIE_DELETED (היום והשם); כשל —
// HOME_MOVIE_FAILED עם הקוד של bloc. הצלחה רק כש-bloc ענה בצורה המוכרת.
import { NextRequest, NextResponse } from "next/server";
import { guard } from "@/lib/guard";
import { auditLog } from "@/lib/auth";
import { callBloc } from "@/lib/blocApi";
import { can } from "@/lib/permissions";
import { parseBody } from "@/lib/validation";
import { actorOf, firstIp } from "@/lib/moneyActions";
import { isMovieRecord, movieActionSchema, movieFailure } from "@/lib/homeMovies";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };

export async function GET() {
  const g = await guard({ permission: "home_studio.read" });
  if (!g.ok) return g.response;
  const r = await callBloc("/api/internal/home-movies", { action: "list", actor: actorOf(g.session) });
  if (!r.ok) { const f = movieFailure(r); return NextResponse.json({ error: f.error, code: f.code }, { status: f.status, headers: NO_STORE }); }
  const movies = Array.isArray(r.data.movies) ? (r.data.movies as unknown[]).filter(isMovieRecord) : null;
  if (!movies) return NextResponse.json({ error: "bloc ענה בצורה לא צפויה. נסו שוב אחרי הפריסה.", code: "bad_shape" }, { status: 502, headers: NO_STORE });
  return NextResponse.json({ movies, canManage: can(g.session.role, "home_studio.manage") }, { headers: NO_STORE });
}

export async function POST(req: NextRequest) {
  const g = await guard({ permission: "home_studio.manage" });
  if (!g.ok) return g.response;
  const p = await parseBody(req, movieActionSchema);
  if (!p.ok) return p.response;
  const body = p.data;
  const ip = firstIp(req.headers.get("x-forwarded-for"));
  const r = await callBloc("/api/internal/home-movies", { ...body, actor: actorOf(g.session) });
  if (!r.ok) {
    await auditLog(g.session, "HOME_MOVIE_FAILED", "home_movie", body.action === "delete" ? body.id : body.id, { action: body.action, code: r.code ?? null, status: r.status }, ip);
    const f = movieFailure(r);
    return NextResponse.json({ error: f.error, code: f.code }, { status: f.status });
  }
  if (body.action === "delete") {
    if (r.data.ok !== true) return NextResponse.json({ error: "bloc ענה בצורה לא צפויה. רעננו את הדף ובדקו.", code: "bad_shape" }, { status: 502 });
    await auditLog(g.session, "HOME_MOVIE_DELETED", "home_movie", body.id, {}, ip);
    return NextResponse.json({ ok: true });
  }
  const movie = isMovieRecord(r.data.movie) ? r.data.movie : null;
  if (r.data.ok !== true || !movie) {
    await auditLog(g.session, "HOME_MOVIE_FAILED", "home_movie", body.id, { action: "save", code: "bad_shape" }, ip);
    return NextResponse.json({ error: "bloc ענה בצורה לא צפויה, וייתכן שהסרט נשמר. רעננו את הדף ובדקו.", code: "bad_shape" }, { status: 502 });
  }
  await auditLog(g.session, "HOME_MOVIE_SAVED", "home_movie", movie.id, { show_on: movie.show_on, title: movie.title, created: r.data.created === true }, ip);
  return NextResponse.json({ ok: true, movie, created: r.data.created === true });
}
