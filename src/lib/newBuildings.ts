// src/lib/newBuildings.ts — bloc LAUNCH-2 (שלב 11, החלטות 774, 776): לוח "בניינים חדשים" — הטיפוסים והתוויות.
//
// אין פיילוט סגור (774): bloc נפתחת לכולם. במקום רשימת פיילוט ידנית — כל בניין שנפתח ב-30 הימים האחרונים, אוטומטית, מ-bloc
// (api/internal/new-buildings — bloc lib/newBuildings; אותם שמות שדות): היום בחודש הראשון, הצעדים והצעד הבא (מה שהוועד רואה בבית),
// דיירים מול דירות, הפעילות האחרונה, המסלול והמשוב; ומתחת — ניסיון שנגמר בתוך 14 יום (MG-S1337). כל חלק שלא נטען — null ("לא
// נטען"), אף פעם 0. שם הבניין, העיר, מספרים ותאריכים בלבד — בלי אנשים.
import { agoLabel } from "./ops";

export type CardState = "fresh" | "moving" | "quiet" | "done" | "unknown";
export type PlanTone = "launch" | "trial" | "paid" | "comp" | "managed" | "free" | "dormant";

export type NewBuildingCard = {
  id: string;
  name: string;
  city: string | null;
  createdAt: string | null;
  day: number;
  plan: { tone: PlanTone; label: string };
  company: string | null;
  progress: { done: number; total: number; next: string | null; nextHref: string | null; residents: number; units: number } | null;
  progressSkipped: boolean;
  lastActivity: string | null;
  /** הפעילות לא נטענה (הצעדים כן) — "שקט" לא נקבע. */
  activityFailed: boolean;
  /** ימים מהפעילות האחרונה; בלי פעילות בכלל — מהפתיחה. null — לא נטען / לא נבדק. */
  quietDays: number | null;
  feedback: { count: number; avg: number | null } | null;
  state: CardState;
};
/** managed — בניין של חברת ניהול (ייתכן שהחברה מכסה אותו). */
export type TrialSoon = { id: string; name: string; city: string | null; endsAt: string; daysLeft: number; plan: string; kind: "trial" | "comp"; managed: boolean };
export type NewBuildingsSnapshot = {
  generatedAt: string;
  days: number;
  buildings: NewBuildingCard[] | null;
  summary: { total: number; fresh: number; moving: number; quiet: number; done: number; unknown: number } | null;
  trialsEnding: TrialSoon[] | null;
  checkout: "open" | "launch" | "unavailable" | null;
  failed: string[];
};
export type NewBuildingsResponse = { snapshot: NewBuildingsSnapshot | null; snapshotError: string | null };

export const STATE_LABEL: Record<CardState, string> = {
  fresh: "חדש לגמרי", moving: "מתקדם", quiet: "שקט", done: "השלים את הצעדים", unknown: "לא נטען",
};
/** כרטיס מעבר ל-40 שנבדקים — לא כשל, פשוט לא נבדק בסבב הזה. */
export const SKIPPED_LABEL = "לא נבדק";
/** הצבעים של הפאנל (כמו LEVEL_COLOR במרכז התפעול): שקט — כתום (לבדוק), השאר — רגועים. */
export const STATE_BADGE: Record<CardState, string> = {
  fresh: "badge-blue", moving: "badge-green", quiet: "badge-yellow", done: "badge-green", unknown: "badge-muted",
};
export const STATE_FILTERS: Array<{ key: "all" | CardState; label: string }> = [
  { key: "all", label: "הכל" },
  { key: "quiet", label: "שקטים" },
  { key: "fresh", label: "חדשים לגמרי" },
  { key: "moving", label: "מתקדמים" },
  { key: "done", label: "השלימו" },
];
export const TONE_BADGE: Record<PlanTone, string> = {
  launch: "badge-blue", trial: "badge-yellow", paid: "badge-green", comp: "badge-muted", managed: "badge-muted", free: "badge-muted", dormant: "badge-red",
};

/** חלקי התשובה שלא נטענו — בשפה של הצוות. */
export const FAILED_LABEL: Record<string, string> = {
  buildings: "רשימת הבניינים", trials: "הניסיון שנגמר בקרוב", checkout: "מצב התשלום", companies: "שמות חברות הניהול",
  feedback: "המשוב מהבניינים", progress: "ההתקדמות של חלק מהבניינים", activity: "הפעילות האחרונה",
};

export function dayLabel(day: number): string {
  return `יום ${day} מתוך 30`;
}

/**
 * שורת הפעילות בכרטיס: מתי הייתה הפעילות האחרונה; בלי פעילות בכלל — כמה זמן הבניין פתוח (לא "פעילות היום" — review #6); לא נטען /
 * לא נבדק — אומרים את זה, אף פעם לא "שקט".
 */
export function activityLine(
  b: Pick<NewBuildingCard, "lastActivity" | "activityFailed" | "progressSkipped" | "quietDays">,
  now: number,
): string {
  if (b.lastActivity) return `פעילות אחרונה ${agoLabel(b.lastActivity, now)}`;
  if (b.activityFailed) return "פעילות: לא נטען";
  if (b.progressSkipped) return "פעילות: לא נבדקה (מעבר ל-40)";
  if (b.quietDays === null) return "פעילות: לא נטען";
  const opened = b.quietDays === 0 ? "נפתח היום" : b.quietDays === 1 ? "נפתח אתמול" : `נפתח לפני ${b.quietDays} ימים`;
  return `עוד אין פעילות · ${opened}`;
}

export function progressPct(p: { done: number; total: number } | null): number | null {
  if (!p || p.total <= 0) return null;
  return Math.round((p.done / p.total) * 100);
}

/** "התקדמות: לא נבדקה" לכרטיס שמעבר ל-40 (לא כשל), "ההתקדמות לא נטענה" לכשל. */
export function progressMissingLabel(skipped: boolean): string {
  return skipped ? "התקדמות: לא נבדקה (מעבר ל-40 הבניינים שנבדקים בכל טעינה)" : "ההתקדמות לא נטענה";
}

export function trialLabel(t: TrialSoon): string {
  const left = t.daysLeft === 0 ? "נגמר היום" : t.daysLeft === 1 ? "נגמר מחר" : `נגמר בעוד ${t.daysLeft} ימים`;
  return `${t.kind === "comp" ? "בלי חיוב" : "ניסיון"} ${t.plan} · ${left}`;
}

/** listed — כמה ברשימה (בתקופת ההשקה יכולים להופיע רק מה שהוגדר ידנית עם תאריך סיום — review #7). */
export function checkoutLabel(c: NewBuildingsSnapshot["checkout"], listed = 0): string {
  if (c === "launch") return listed > 0
    ? "תקופת ההשקה: התשלום על מנויים עוד לא נפתח. ברשימה — מה שהוגדר ידנית עם תאריך סיום."
    : "תקופת ההשקה: התשלום על מנויים עוד לא נפתח, ולכן אין ניסיון שנגמר.";
  if (c === "open") return "התשלום על מנויים פתוח.";
  if (c === "unavailable") return "התשלום על מנויים לא זמין כרגע (המתג דלוק בלי חיבור, או שהבדיקה נכשלה).";
  return "מצב התשלום לא נטען.";
}
