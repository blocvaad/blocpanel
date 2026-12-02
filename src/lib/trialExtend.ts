// src/lib/trialExtend.ts — הארכת ניסיון לבניין מהפאנל (bloc PANEL-OPS-1, החלטה 919; ביקורת הפאנל #8).
//
// הבעלים (02/12): "admin ותמיכה, עד 14 יום" — פעם אחת לבניין, עם סיבה וקוד אישור, ונרשם; מעבר לזה — סופר-אדמין (גם הוא עד
// 14 ימים בכל פעם). ההחלטה עצמה ב-bloc (/api/internal/trial-extend): מה נחשב ניסיון, האם כבר הוארך, מנוי בחיוב, חברת ניהול.
// כאן: אותם כללים כרמז למסך (מתי להציג את הטופס, מה התאריך החדש), וההסטוריה מ-trial_extensions.
/* eslint-disable @typescript-eslint/no-explicit-any */
export type Db = { from: (table: string) => any };

export const TRIAL_MAX_DAYS = 14;
export const TRIAL_DAY_OPTIONS = [3, 7, 10, 14] as const;
export const TRIAL_REASON_MIN = 5;
export const TRIAL_REASON_MAX = 300;
const DAY = 86_400_000;
/** כמו GRACE_DAYS של bloc: ניסיון שנגמר בשבוע האחרון עוד אפשר להאריך. */
export const TRIAL_GRACE_DAYS = 7;

export type TrialBuilding = {
  plan: string | null; plan_expires: string | null; comp_reason: string | null; subscription_status: string | null; is_archived?: boolean | null;
};
export type TrialState =
  | { kind: "running"; expires: string }
  | { kind: "ended_recently"; expires: string }
  | { kind: "not_trial"; why: string };

/** אותם כללים כמו trialFail של bloc — רמז למסך בלבד (bloc מחליט). pure. */
export function trialState(b: TrialBuilding, now: Date = new Date()): TrialState {
  if (b.is_archived) return { kind: "not_trial", why: "הבניין בארכיון." };
  if (b.comp_reason) return { kind: "not_trial", why: "לבניין מסלול מוענק (או תקופת ההשקה), אז אין שעון ניסיון." };
  if (!b.plan || b.plan === "free") return { kind: "not_trial", why: "הבניין במסלול החינמי." };
  if ((b.subscription_status ?? "trial") !== "trial") return { kind: "not_trial", why: "הבניין כבר נרשם למנוי (או ביטל)." };
  const t = b.plan_expires ? Date.parse(b.plan_expires) : NaN;
  if (!Number.isFinite(t)) return { kind: "not_trial", why: "אין לבניין תאריך סיום ניסיון." };
  if (t > now.getTime()) return { kind: "running", expires: b.plan_expires as string };
  if (t + TRIAL_GRACE_DAYS * DAY >= now.getTime()) return { kind: "ended_recently", expires: b.plan_expires as string };
  return { kind: "not_trial", why: "הניסיון נגמר לפני יותר משבוע. הארכה רק דרך מסלול בלי חיוב (סופר-אדמין)." };
}

/** התאריך החדש: הקודם + ימים (× 24 שעות, כמו ב-bloc). pure. */
export function extendedExpiry(previousIso: string, days: number): string {
  return new Date(Date.parse(previousIso) + days * DAY).toISOString();
}

export const ilDate = (iso: string) => new Date(iso).toLocaleDateString("he-IL", { day: "numeric", month: "numeric", year: "numeric", timeZone: "Asia/Jerusalem" });

export type Extension = { id: string; days: number; previous_expires: string; new_expires: string; reason: string; by_email: string; by_role: string; created_at: string };
export const ONCE_ROLES = ["admin", "support"] as const;

/** ההארכות של הבניין (החדשה קודם). missing — לפני SQL 276; null — לא נטען. */
export async function loadExtensions(db: Db, buildingId: string): Promise<Extension[] | "missing" | null> {
  const { data, error } = await db.from("trial_extensions").select("id, days, previous_expires, new_expires, reason, by_email, by_role, created_at")
    .eq("building_id", buildingId).order("created_at", { ascending: false }).limit(20);
  if (error) return error.code === "42P01" || error.code === "PGRST205" ? "missing" : null;
  return (data ?? []) as Extension[];
}

/** האם התפקיד הזה עוד יכול להאריך כאן: סופר-אדמין תמיד; admin / תמיכה — אם אין הארכה של admin / תמיכה. pure. */
export function roleMayExtend(role: string, list: Extension[] | "missing" | null): boolean {
  if (role === "superadmin") return true;
  if (role !== "admin" && role !== "support") return false;
  if (!Array.isArray(list)) return list === null; // לא נטען — נותנים לנסות (bloc יחליט); לפני SQL 276 — לא
  return !list.some((e) => (ONCE_ROLES as readonly string[]).includes(e.by_role));
}
