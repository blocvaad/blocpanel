// src/app/api/feedback/route.ts — bloc LAUNCH-2 (שלב 11, החלטה 775): תיבת המשוב.
//
// GET (feedback.read — כל תפקידי הפאנל) ?view=open|new|low|words|done|all&size=300|600|900: הרשימה של התצוגה מסוננת במסד
//   (review #4 — לא 300 האחרונים ומסננים בדפדפן), כמה בכל תצוגה (ספירות במסד), סיכום של 30 ימי לוח בישראל (ספירות — מדויק),
//   ושמות הבניינים. הכל דרך panel-db בלי מי שלח (user_id לא ברשימה של bloc), בבקשה אחת ל-bloc (14 שאילתות; עד 25 בסבב).
//   כל חלק לבד: כשל — null ("לא נטען"), לא רשימה ריקה או 0.
// POST (feedback.manage — admin וסופר-אדמין): status (חדש / נקרא / טופל — עם מי ומתי) ו-note (הערה של הצוות, עד 500).
//   כל שינוי ביומן הפעולות של הפאנל, בלי התוכן של המשוב.
import { NextResponse } from "next/server";
import { guard } from "@/lib/guard";
import { auditLog } from "@/lib/auth";
import { adminClient } from "@/lib/supabase";
import { can } from "@/lib/permissions";
import { ilMidnightMs } from "@/lib/ads";
import { addDaysKey, ilTodayKey } from "@/lib/broadcasts";
import {
  applyFilter, FEEDBACK_COLS, FEEDBACK_FILTERS, FEEDBACK_SUMMARY_DAYS, feedbackActionSchema, parseFilter, parseSize, summaryFromCounts,
  type FeedbackBuilding, type FeedbackFilter, type FeedbackResponse, type FeedbackRow,
} from "@/lib/feedback";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/** תחילת החלון: חצות (שעון ישראל) לפני 29 ימים — 30 ימי לוח כולל היום. (לא מיוצא: קובץ route מייצא רק מה ש-Next מכיר.) */
function summarySince(now: Date): string {
  return new Date(ilMidnightMs(addDaysKey(ilTodayKey(now), -(FEEDBACK_SUMMARY_DAYS - 1)))).toISOString();
}

type Counted = { error: unknown; count: number | null } | null | undefined;
const countOf = (r: Counted): number | null => (r && !r.error && typeof r.count === "number" ? r.count : null);

export async function GET(req: Request) {
  const g = await guard({ permission: "feedback.read" });
  if (!g.ok) return g.response;
  const sp = new URL(req.url).searchParams;
  const view = parseFilter(sp.get("view"));
  const size = parseSize(sp.get("size"));
  const since = summarySince(new Date());
  const db = adminClient as any;
  const head = () => db.from("product_feedback").select("id", { count: "exact", head: true });
  const inWindow = () => head().gte("created_at", since);
  const [list, ...counted] = await Promise.all([
    applyFilter(db.from("product_feedback").select(FEEDBACK_COLS), view)
      .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(size),
    ...FEEDBACK_FILTERS.map((f) => applyFilter(head(), f.key)),
    inWindow(),
    ...[1, 2, 3, 4, 5].map((v) => inWindow().eq("rating", v)),
    inWindow().not("message", "is", null),
  ]);
  const rows = list.error ? null : ((list.data ?? []) as FeedbackRow[]);
  const counts = Object.fromEntries(FEEDBACK_FILTERS.map((f, i) => [f.key, countOf(counted[i])])) as Record<FeedbackFilter, number | null>;
  const [total, d1, d2, d3, d4, d5, words] = counted.slice(FEEDBACK_FILTERS.length).map(countOf);
  const summary = total !== null && d1 !== null && d2 !== null && d3 !== null && d4 !== null && d5 !== null && words !== null
    ? summaryFromCounts(FEEDBACK_SUMMARY_DAYS, total, [d1, d2, d3, d4, d5], words)
    : null;

  let buildings: Record<string, FeedbackBuilding> | null = {};
  const ids = [...new Set((rows ?? []).map((r) => r.building_id).filter((x): x is string => !!x))];
  if (ids.length) {
    const b = await adminClient.from("buildings").select("id, name, city").in("id", ids);
    if (b.error) buildings = null;
    else for (const x of (b.data ?? []) as FeedbackBuilding[]) buildings[x.id] = x;
  }
  const body: FeedbackResponse = {
    view,
    size,
    rows,
    buildings,
    counts,
    summary,
    canManage: can(g.session.role, "feedback.manage"),
    error: rows ? null : "המשוב לא נטען",
  };
  return NextResponse.json(body, { headers: NO_STORE });
}

export async function POST(req: Request) {
  const g = await guard({ permission: "feedback.manage" });
  if (!g.ok) return g.response;
  let raw: unknown;
  try { raw = await req.json(); } catch { return NextResponse.json({ error: "בקשה לא תקינה" }, { status: 400 }); }
  const parsed = feedbackActionSchema.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "בקשה לא תקינה" }, { status: 400 });
  const a = parsed.data;
  const by = g.session.email;
  const now = new Date().toISOString();

  const patch: Record<string, unknown> = a.action === "status"
    // "חדש" שוב — בלי מי ומתי (חוזר לתור); נקרא / טופל — מי ומתי
    ? (a.status === "new" ? { status: "new", handled_at: null, handled_by_email: null } : { status: a.status, handled_at: now, handled_by_email: by })
    : { staff_note: a.note || null };
  const { data, error } = await adminClient.from("product_feedback").update(patch).eq("id", a.id).select("id, status").maybeSingle();
  if (error) return NextResponse.json({ error: "השינוי לא נשמר. נסו שוב." }, { status: 500 });
  if (!data) return NextResponse.json({ error: "המשוב לא נמצא" }, { status: 404 });
  await auditLog(g.session, a.action === "status" ? "feedback_status" : "feedback_note", "product_feedback", a.id,
    a.action === "status" ? { status: a.status } : { note_length: (a.note || "").length });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
