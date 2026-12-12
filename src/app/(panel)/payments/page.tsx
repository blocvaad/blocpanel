import { adminClient } from "@/lib/supabase";
import { requirePageSession } from "@/lib/pageAuth";
import PaymentsTable from "@/components/ui/PaymentsTable";
import { PAYMENTS_PAGE, applyPaymentFilters, parsePaymentsQuery } from "@/lib/paymentsQuery";
import type { PanelPayment } from "@/types";
export const dynamic = "force-dynamic";

// תשלומי דיירים. panel 66: החיפוש, הסינון והעמודים בשרת, על כל התשלומים (עד עכשיו: 100 האחרונים, מסוננים בדפדפן); בראש — כמה
// יש בכל הבניינים ובכל מצב (ספירה במסד, בלי לקרוא שורות). קריאה שנכשלה — נאמרת, לא "לא נמצאו תשלומים".
export default async function PaymentsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePageSession("payments.read");
  const f = parsePaymentsQuery(await searchParams);
  const from = (f.page - 1) * PAYMENTS_PAGE;
  const head = () => adminClient.from("panel_payments_view").select("id", { count: "exact", head: true });
  const [list, all, paid, pending, reported] = await Promise.all([
    applyPaymentFilters(adminClient.from("panel_payments_view").select("*", { count: "exact" }), f)
      .order("created_at", { ascending: false }).order("id", { ascending: false }).range(from, from + PAYMENTS_PAGE - 1),
    head(), head().eq("status", "paid"), head().eq("status", "pending"), head().eq("status", "pending_approval"),
  ]);
  const n = (r: { error: unknown; count?: number | null }) => (r.error ? null : r.count ?? 0);
  return (
    <PaymentsTable rows={list.error ? null : ((list.data ?? []) as PanelPayment[])} total={list.error ? null : list.count ?? 0} query={f}
      counts={{ all: n(all), paid: n(paid), pending: n(pending), reported: n(reported) }} />
  );
}
