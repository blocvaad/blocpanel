import { adminClient } from "@/lib/supabase";
import { Avatar, Blank, Pulse, Quiet, Row, Rows, Sec } from "@/components/ui/kit";
import { Disclosure } from "@/components/ui/kitClient";
import { planLabel } from "@/lib/plans";
import { requirePageSession } from "@/lib/pageAuth";
import { Archive, FileText } from "@/components/icons";
export const dynamic = "force-dynamic";

export default async function ArchivePage() {
  await requirePageSession("buildings.read");
  const { data: buildings } = await adminClient
    .from("buildings")
    .select("id,name,address,invite_code,archived_at,archived_reason,plan")
    .eq("is_archived", true)
    .order("archived_at", { ascending: false });

  const archivedIds = (buildings ?? []).map(b => b.id);

  type Tenant = { id: string; full_name: string; role: string; apartment: string | null; approval_status: string; created_at: string; building_id: string; };
  const { data: tenants } = archivedIds.length > 0
    ? await adminClient.from("profiles").select("id,full_name,role,apartment,approval_status,created_at,building_id").in("building_id", archivedIds)
    : { data: [] as Tenant[] };

  const byBuilding: Record<string, Tenant[]> = {};
  for (const t of (tenants ?? []) as Tenant[]) {
    if (!byBuilding[t.building_id]) byBuilding[t.building_id] = [];
    byBuilding[t.building_id].push(t);
  }

  const ROLE: Record<string, string> = { admin: "מנהל", council: "ועד", tenant: "דייר" };
  const total = (tenants ?? []).length;

  const day = (d: string | null) => (d ? new Date(d).toLocaleDateString("he-IL", { day: "numeric", month: "numeric", year: "numeric", timeZone: "Asia/Jerusalem" }) : "—");

  // panel 66 (הבעלים 12/12: "מבנה חדש לגמרי"): הדופק (כמה בניינים ודיירים שמורים), שורת החוק, וכל בניין כשורה שנפתחת: הסיבה,
  // התאריך, הקוד, המסלול, והדיירים שנשמרו. בלי כרטיסים צהובים.
  return (
    <div className="stack" style={{ gap: "22px" }}>
      <Pulse kicker="ארכיב" title={(buildings ?? []).length === 0 ? "הארכיב ריק" : `${(buildings ?? []).length.toLocaleString("he-IL")} בניינים בארכיב`}
        sub="מה שהועבר לארכיון נשמר עם כל הנתונים והדיירים שלו." data={{ "data-archive-pulse": "" }}
        facts={[
          { label: "בניינים בארכיב", value: (buildings ?? []).length.toLocaleString("he-IL") },
          { label: "דיירים שמורים", value: total.toLocaleString("he-IL") },
        ]} />

      <Rows>
        <Quiet icon={<FileText size={22} />}>כל הנתונים נשמרים לפחות 7 שנים לפי החוק וה-GDPR. מחיקה מלאה דורשת אישור משפטי ופעולה ידנית ב-Supabase בלבד.</Quiet>
      </Rows>

      {(buildings ?? []).length === 0 ? (
        <Blank icon={<Archive size={44} />} title="הארכיב ריק">בניינים שיועברו לארכיון יופיעו כאן, עם כל הנתונים והדיירים שלהם.</Blank>
      ) : (
        <Sec title="בניינים בארכיב" count={(buildings ?? []).length}>
          <Rows>
            {(buildings ?? []).map(b => {
              const bTenants = byBuilding[b.id] ?? [];
              return (
                <Disclosure key={b.id} lead={<Archive size={28} />} title={b.name}
                  meta={`${b.address ? `${b.address}, ` : ""}בארכיון מ-${day(b.archived_at)}`}
                  value={bTenants.length === 1 ? "דייר אחד" : `${bTenants.length} דיירים`} data={{ "data-archive-building": b.id }}>
                  <div className="ledger c3" style={{ marginBottom: "10px" }}>
                    <div className="lg"><span className="lg-label">סיבה</span><span style={{ fontSize: "14.5px", fontWeight: 600 }}>{b.archived_reason || "לא נכתבה"}</span></div>
                    <div className="lg"><span className="lg-label">קוד הזמנה</span><span style={{ fontSize: "14.5px", fontWeight: 700 }} dir="ltr">{b.invite_code ?? "—"}</span></div>
                    <div className="lg"><span className="lg-label">מסלול</span><span style={{ fontSize: "14.5px", fontWeight: 600 }}>{planLabel(b.plan)}</span></div>
                  </div>
                  {bTenants.length === 0 ? <Quiet icon={null}>לא נשמרו דיירים בבניין הזה.</Quiet> : (
                    <Rows>
                      {bTenants.map(t => (
                        <Row key={t.id} href={`/tenants/${t.id}`} lead={<Avatar name={t.full_name} small />} title={t.full_name || "ללא שם"}
                          meta={`${ROLE[t.role] ?? "דייר"}${t.apartment ? `, דירה ${t.apartment}` : ""}, הצטרף ב-${day(t.created_at)}`} />
                      ))}
                    </Rows>
                  )}
                </Disclosure>
              );
            })}
          </Rows>
        </Sec>
      )}
    </div>
  );
}
