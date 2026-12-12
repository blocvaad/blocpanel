// src/lib/ticketsQuery.ts, panel 66: התקלות — החיפוש, הסינון והעמודים בשרת, על כל התקלות (עד עכשיו: 100 האחרונות, מסוננות
// בדפדפן, ו"פתוחות" נספרו רק מתוכן). המצב נשמר ב-bloc בשתי שפות (פתוח / open וכו'), ולכן כל סינון מחפש את שתיהן. pure.
import { cleanQuery } from "@/lib/people";

export const TICKETS_PAGE = 30;

export type TicketStatus = "" | "open" | "in_progress" | "resolved" | "closed";
export const TICKET_STATUS_VALUES: Record<Exclude<TicketStatus, "">, string[]> = {
  open: ["פתוח", "open"], in_progress: ["בטיפול", "in_progress"], resolved: ["טופל", "resolved"], closed: ["סגור", "closed"],
};
export const TICKET_STATUS_LABEL: Record<Exclude<TicketStatus, "">, string> = { open: "פתוחה", in_progress: "בטיפול", resolved: "טופלה", closed: "סגורה" };
export const URGENT_PRIORITIES = ["urgent", "critical", "high", "דחוף"];

export type TicketsQuery = { q: string; status: TicketStatus; page: number; urgent: boolean };

export function parseTicketsQuery(sp: Record<string, string | string[] | undefined>): TicketsQuery {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const st = one(sp.status);
  const page = Math.floor(Number(one(sp.p)) || 1);
  return {
    q: cleanQuery(one(sp.q)),
    // hasOwnProperty ולא "in": ‎?status=constructor לא יעבור כמצב (ה-in רואה גם את מה שבא מ-Object.prototype)
    status: (Object.prototype.hasOwnProperty.call(TICKET_STATUS_VALUES, st) ? st : "") as TicketStatus,
    page: Math.min(500, Math.max(1, page)),
    urgent: one(sp.urgent) === "1",
  };
}

export function ticketsHref(f: Partial<TicketsQuery>): string {
  const sp = new URLSearchParams();
  if (f.q) sp.set("q", f.q);
  if (f.status) sp.set("status", f.status);
  if (f.urgent) sp.set("urgent", "1");
  if (f.page && f.page > 1) sp.set("p", String(f.page));
  const s = sp.toString();
  return s ? `/tickets?${s}` : "/tickets";
}

/** המצב של שורה (עברית או אנגלית) → המפתח. */
export function ticketStatusKey(status: string | null | undefined): Exclude<TicketStatus, ""> {
  for (const [k, vals] of Object.entries(TICKET_STATUS_VALUES)) if (vals.includes(String(status ?? ""))) return k as Exclude<TicketStatus, "">;
  return "open";
}

type Q = { in: (c: string, v: readonly unknown[]) => Q; or: (e: string) => Q };

export function applyTicketFilters<T extends Q>(query: T, f: Pick<TicketsQuery, "q" | "status" | "urgent">): T {
  let q: Q = query;
  if (f.status) q = q.in("status", TICKET_STATUS_VALUES[f.status]);
  if (f.urgent) q = q.in("priority", URGENT_PRIORITIES);
  if (f.q) q = q.or(`title.ilike.%${f.q}%,building_name.ilike.%${f.q}%`);
  return q as T;
}
