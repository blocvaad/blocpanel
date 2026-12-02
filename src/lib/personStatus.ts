// src/lib/personStatus.ts — "מצב החשבון" בדף אדם (bloc PANEL-OPS-1, החלטה 921; ביקורת הפאנל #2).
//
// עד עכשיו כל פנייה ("לא מקבל התראות", "לא מצליח להצטרף") דרשה SQL. עכשיו כרטיס לקריאה בלבד, לתמיכה ומעלה
// (user_status.read): מכשירים עם Push, התראות (שבוע, לא נקראו, האחרונה — בלי התוכן), אימות דו-שלבי, ההסכמה לתקנון (גרסה,
// מתי, איפה), והחלטות של ועדים על בקשות הצטרפות (נדחה / הוסר, חסום, מתי אפשר שוב, הסיבה). כל קריאה לבד: כשל — null
// ("לא נטען"), לא 0; טבלה של SQL 276 שעוד לא קיימת — "missing".
/* eslint-disable @typescript-eslint/no-explicit-any */
export type Db = { from: (table: string) => any };

const DAY = 86_400_000;
const missing = (e: { code?: string; message?: string } | null | undefined) =>
  !!e && (e.code === "42P01" || e.code === "PGRST205" || /does not exist|could not find the table/i.test(e.message ?? ""));

export type Denial = { building_id: string; building_name: string; kind: "rejected" | "removed"; denied_at: string; retry_after: string; reason: string | null; blocked: boolean };
export type PersonStatus = {
  push: { devices: number; last: string | null } | null;
  notifications: { week: number; unread: number; last: string | null } | null;
  twoFactor: boolean | null;
  legal: { version: string; via: string; accepted_at: string } | "none" | "missing" | null;
  denials: Denial[] | "missing" | null;
};

export const LEGAL_VIA_LABEL: Record<string, string> = {
  signup: "בהרשמה", join: "בדף ההזמנה", login: "במסך הכניסה", company_register: "ברישום חברת ניהול",
};

export async function loadPersonStatus(db: Db, userId: string, now: Date = new Date()): Promise<PersonStatus> {
  const weekAgo = new Date(now.getTime() - 7 * DAY).toISOString();
  const [push, week, unread, last, profile, legal, denials] = await Promise.all([
    db.from("push_subscriptions").select("id, created_at, updated_at", { count: "exact" }).eq("user_id", userId)
      .order("created_at", { ascending: false }).limit(1),
    db.from("notifications").select("id", { count: "exact", head: true }).eq("receiver_id", userId).gte("created_at", weekAgo),
    db.from("notifications").select("id", { count: "exact", head: true }).eq("receiver_id", userId).eq("is_read", false),
    db.from("notifications").select("created_at").eq("receiver_id", userId).order("created_at", { ascending: false }).limit(1),
    db.from("profiles").select("id, totp_enabled").eq("id", userId).maybeSingle(),
    db.from("legal_acceptances").select("version, via, accepted_at").eq("user_id", userId).eq("doc_set", "resident")
      .order("accepted_at", { ascending: false }).limit(1),
    db.from("building_join_denials").select("building_id, kind, denied_at, retry_after, reason, blocked_at").eq("user_id", userId)
      .order("denied_at", { ascending: false }).limit(10),
  ]);

  const pushRow = push.error ? null : ((push.data ?? []) as any[])[0];
  const out: PersonStatus = {
    push: push.error ? null : { devices: typeof push.count === "number" ? push.count : ((push.data ?? []) as any[]).length, last: pushRow ? (pushRow.updated_at ?? pushRow.created_at ?? null) : null },
    notifications: week.error || unread.error || last.error ? null
      : { week: week.count ?? 0, unread: unread.count ?? 0, last: ((last.data ?? []) as any[])[0]?.created_at ?? null },
    twoFactor: profile.error || !profile.data ? null : profile.data.totp_enabled === true,
    legal: legal.error ? (missing(legal.error) ? "missing" : null) : (((legal.data ?? []) as any[])[0] ?? "none"),
    denials: null,
  };

  if (denials.error) out.denials = missing(denials.error) ? "missing" : null;
  else {
    const rows = (denials.data ?? []) as Array<{ building_id: string; kind: "rejected" | "removed"; denied_at: string; retry_after: string; reason: string | null; blocked_at: string | null }>;
    const ids = [...new Set(rows.map((r) => r.building_id))];
    const names = ids.length ? await db.from("buildings").select("id, name").in("id", ids) : { data: [], error: null };
    const name = new Map(((names.data ?? []) as Array<{ id: string; name: string | null }>).map((b) => [b.id, (b.name ?? "").trim()]));
    out.denials = rows.map((r) => ({
      building_id: r.building_id, building_name: name.get(r.building_id) || "בניין", kind: r.kind, denied_at: r.denied_at,
      retry_after: r.retry_after, reason: r.reason, blocked: !!r.blocked_at,
    }));
  }
  return out;
}

/** "חסום" / "אפשר לבקש שוב מ-…" / "אפשר לבקש שוב". pure. */
export function denialNext(d: Pick<Denial, "blocked" | "retry_after">, now: Date = new Date()): string {
  if (d.blocked) return "חסום עד שהוועד מבטל";
  const t = Date.parse(d.retry_after);
  if (Number.isFinite(t) && t > now.getTime()) return `אפשר לבקש שוב מ-${new Date(t).toLocaleDateString("he-IL", { day: "numeric", month: "numeric", year: "numeric", timeZone: "Asia/Jerusalem" })}`;
  return "אפשר לבקש שוב";
}
