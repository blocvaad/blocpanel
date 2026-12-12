import { adminClient } from "@/lib/supabase";
import { requirePageSession } from "@/lib/pageAuth";
import TicketsTable from "@/components/ui/TicketsTable";
import { TICKETS_PAGE, TICKET_STATUS_VALUES, URGENT_PRIORITIES, applyTicketFilters, parseTicketsQuery } from "@/lib/ticketsQuery";
import type { PanelTicket } from "@/types";
export const dynamic = "force-dynamic";

// תקלות. panel 66: החיפוש, הסינון והעמודים בשרת, על כל התקלות (עד עכשיו: 100 האחרונות בדפדפן); בראש — כמה פתוחות, בטיפול
// ודחופות בכל הבניינים (ספירה במסד). קריאה שנכשלה — נאמרת.
export default async function TicketsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePageSession("buildings.read");
  const f = parseTicketsQuery(await searchParams);
  const from = (f.page - 1) * TICKETS_PAGE;
  const head = () => adminClient.from("panel_tickets_view").select("id", { count: "exact", head: true });
  const live = [...TICKET_STATUS_VALUES.open, ...TICKET_STATUS_VALUES.in_progress];
  const [list, open, progress, urgent] = await Promise.all([
    applyTicketFilters(adminClient.from("panel_tickets_view").select("*", { count: "exact" }), f)
      .order("created_at", { ascending: false }).order("id", { ascending: false }).range(from, from + TICKETS_PAGE - 1),
    head().in("status", TICKET_STATUS_VALUES.open),
    head().in("status", TICKET_STATUS_VALUES.in_progress),
    head().in("status", live).in("priority", URGENT_PRIORITIES),
  ]);
  const n = (r: { error: unknown; count?: number | null }) => (r.error ? null : r.count ?? 0);
  return (
    <TicketsTable rows={list.error ? null : ((list.data ?? []) as PanelTicket[])} total={list.error ? null : list.count ?? 0} query={f}
      counts={{ open: n(open), inProgress: n(progress), urgent: n(urgent) }} />
  );
}
