// src/app/api/buildings/[id]/trial/route.ts — הארכת ניסיון לבניין (bloc PANEL-OPS-1, החלטה 919; הבעלים 02/12).
//
// POST { days (1–14), reason (5–300), expected_expires? } — trial.extend (תמיכה, מנהל, סופר-אדמין), עם קוד אישור (step-up).
// הפאנל לא כותב ל-buildings: הבקשה נחתמת ונשלחת ל-bloc (/api/internal/trial-extend), שבודק שזה ניסיון, שלא הוארך כבר
// (admin / תמיכה — פעם אחת), מנוי בחיוב וחברת ניהול, כותב את התוקף ושורה ב-trial_extensions, מודיע לוועד ורושם ביומן שלו.
// יומן הפאנל: הצלחה — TRIAL_EXTENDED (ימים, לפני, אחרי, הסיבה); כשל — MONEY_ACTION_FAILED / MONEY_ACTION_UNKNOWN עם הקוד.
import { NextRequest, NextResponse } from "next/server";
import { guard } from "@/lib/guard";
import { auditLog } from "@/lib/auth";
import { callBloc } from "@/lib/blocApi";
import { requireStepUp } from "@/lib/stepUp";
import { parseBody, trialExtendSchema } from "@/lib/validation";
import { actorOf, badShape, failureAudit, firstIp, moneyFailure } from "@/lib/moneyActions";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const g = await guard({ permission: "trial.extend" });
  if (!g.ok) return g.response;
  const session = g.session;
  const { id: raw } = await params;
  if (!UUID.test(raw)) return NextResponse.json({ error: "מזהה בניין לא תקין", code: "invalid" }, { status: 400 });
  const id = raw.toLowerCase();

  const parsed = await parseBody(req, trialExtendSchema);
  if (!parsed.ok) return parsed.response;
  const su = requireStepUp(session, req);
  if (!su.ok) return su.response;
  const body = parsed.data;
  const ip = firstIp(req.headers.get("x-forwarded-for"));
  const input = { days: body.days, reason: body.reason };

  const r = await callBloc("/api/internal/trial-extend", {
    action: "extend", actor: actorOf(session), building_id: id, days: body.days, reason: body.reason,
    ...(body.expected_expires !== undefined ? { expected_expires: body.expected_expires } : {}),
  });

  if (!r.ok) {
    const a = failureAudit(r, "TRIAL_EXTENDED");
    await auditLog(session, a.name, "building", id, { ...a.meta, ...input }, ip);
    const f = moneyFailure(r, "trial");
    return NextResponse.json({ error: f.error, code: f.code }, { status: f.status });
  }
  const b = (r.data as { building?: { plan_expires?: unknown } }).building;
  const prev = (r.data as { previous_expires?: unknown }).previous_expires;
  if (r.data.ok !== true || typeof b?.plan_expires !== "string" || typeof prev !== "string") {
    const x = badShape("TRIAL_EXTENDED");
    await auditLog(session, x.audit.name, "building", id, { ...x.audit.meta, ...input }, ip);
    return NextResponse.json({ error: x.error, code: x.code }, { status: x.status });
  }
  const notified = (r.data as { notified?: unknown }).notified === true;
  await auditLog(session, "TRIAL_EXTENDED", "building", id, { ...input, previous_expires: prev, new_expires: b.plan_expires, notified }, ip);
  return NextResponse.json({ ok: true, plan_expires: b.plan_expires, previous_expires: prev, notified });
}
