import { adminClient } from "@/lib/supabase";
import { requirePageSession } from "@/lib/pageAuth";
import BuildingsTable from "@/components/ui/BuildingsTable";
import Link from "next/link";
import { Plus, Archive } from "@/components/icons";
import { Pulse, Row } from "@/components/ui/kit";
import { Disclosure } from "@/components/ui/kitClient";
import { Banner } from "@/components/ui/broadcastKit";
import { buildingEntitlementView, type BuildingBillingFacts } from "@/lib/entitlementView";
import { fetchAll } from "@/lib/fetchAll";
import { can } from "@/lib/permissions";
import type { PanelBuilding } from "@/types";
export const dynamic = "force-dynamic";

const activeText = (n: number) => (n === 1 ? "בניין פעיל אחד" : `${n} בניינים פעילים`);

export default async function BuildingsPage() {
  const session = await requirePageSession("buildings.read");
  // כל הבניינים (לא רק 100 הראשונים), בדפים. ה-view מחזיר is_active=true קבוע (000_baseline) — הסטטוס
  // האמיתי נקרא מ-buildings, אחרת בניין מושעה הופיע כפעיל אחרי רענון.
  const [viewRes, flagsRes] = await Promise.all([
    fetchAll<PanelBuilding>((from, to) => adminClient.from("panel_buildings_view").select("*")
      .order("created_at", { ascending: false }).order("id", { ascending: true }).range(from, to) as any),
    fetchAll<{ id: string; is_active: boolean | null }>((from, to) => adminClient.from("buildings").select("id, is_active")
      .not("is_archived", "is", true).order("id", { ascending: true }).range(from, to) as any),
  ]);
  const activeOf = new Map(flagsRes.rows.map((b) => [b.id, b.is_active !== false]));
  const buildings = viewRes.rows.map((b) => ({ ...b, is_active: activeOf.get(b.id) ?? b.is_active !== false }));
  const suspendedCount = buildings.filter((b) => !b.is_active).length;

  // מסלול בפועל לכל בניין (כולל כיסוי דרך חברת ניהול / חסד / רדום). 125 חסרה → בלי תג.
  const { data: billing } = await adminClient.rpc("panel_building_billing", { p_building_id: null });
  const now = Date.now();
  const entitlements: Record<string, { label: string; tone: string }> = {};
  for (const f of (billing ?? []) as Array<BuildingBillingFacts & { building_id: string }>) {
    const v = buildingEntitlementView(f, now);
    entitlements[f.building_id] = { label: v.label, tone: v.tone };
  }

  // Get archived buildings
  const { data: archived } = await adminClient
    .from("buildings")
    .select("id,name,archived_at,archived_reason")
    .eq("is_archived", true)
    .order("archived_at", { ascending: false });

  // panel 66: הדופק: כמה פעילים, ובשורה: הדיירים, התקלות הפתוחות, הממתינים והחדשים ב-30 יום (מכל הרשימה שנטענה).
  const active = buildings.length - suspendedCount;
  const sum = (k: "tenant_count" | "open_tickets" | "pending_count") => buildings.reduce((n, b) => n + Number(b[k] ?? 0), 0);
  const fresh = buildings.filter((b) => now - new Date(b.created_at).getTime() <= 30 * 86_400_000).length;
  const archivedRows = archived ?? [];
  const n = (v: number) => v.toLocaleString("he-IL");

  return (
    <div className="stack" style={{ gap: "22px" }}>
      <Pulse kicker="בניינים" title={activeText(active)}
        sub={[suspendedCount ? (suspendedCount === 1 ? "בניין מושעה אחד" : `${suspendedCount} מושעים`) : null,
          archivedRows.length ? `${archivedRows.length} בארכיון` : null].filter(Boolean).join(", ") || "כל הבניינים פעילים"}
        facts={[
          { value: n(sum("tenant_count")), label: "דיירים" },
          { value: n(sum("open_tickets")), label: "תקלות פתוחות", href: "/tickets", tone: sum("open_tickets") > 0 ? "alert" : undefined },
          { value: n(sum("pending_count")), label: "ממתינים", href: "/tenants" },
          { value: n(fresh), label: "חדשים ב-30 יום", href: "/new-buildings" },
        ]}
        actions={can(session.role, "buildings.modify") ? (
          <Link href="/buildings/new" className="pulse-btn solid" data-buildings-new=""><Plus size={18} /> בניין חדש</Link>
        ) : undefined}
        data={{ "data-buildings-active": active }} />

      {(viewRes.error || flagsRes.error || viewRes.truncated) && (
        <Banner tone="warn">
          {viewRes.error || flagsRes.error ? "חלק מרשימת הבניינים לא נטען. רעננו את הדף." : "הרשימה חלקית: יש יותר בניינים ממה שנטען."}
        </Banner>
      )}

      <BuildingsTable initialData={buildings} entitlements={entitlements}
        canModify={can(session.role, "buildings.modify")} canArchive={session.role === "superadmin"} />

      {archivedRows.length > 0 && (
        <div className="rows" data-buildings-archived={archivedRows.length}>
          <Disclosure lead={<Archive size={21} />} title={`ארכיון (${archivedRows.length})`} meta="בניינים שהוצאו מהרשימה">
            <div className="rows flush">
              {archivedRows.map((b) => (
                <Row key={b.id} title={b.name} meta={b.archived_reason ?? "בלי סיבה כתובה"}
                  time={b.archived_at ? new Date(b.archived_at).toLocaleDateString("he-IL", { timeZone: "Asia/Jerusalem" }) : undefined} />
              ))}
            </div>
            <Link href="/archive" className="sec-link" style={{ marginTop: "6px" }}>לארכיון המלא</Link>
          </Disclosure>
        </div>
      )}
    </div>
  );
}
