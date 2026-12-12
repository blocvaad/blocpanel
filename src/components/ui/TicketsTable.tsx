"use client";
// תקלות. panel 66 (הבעלים 12/12: "מבנה חדש לגמרי ... איפה שיש לייעל תייעל"): הדופק (כמה פתוחות, בטיפול ודחופות בכל הבניינים;
// לחיצה מסננת), חיפוש וסינון שעוברים לשרת (על כל התקלות), שורה לכל תקלה (מה, איפה, מי דיווח, המצב והדחיפות), ועמודים.
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Wrench } from "@/components/icons";
import type { PanelTicket } from "@/types";
import { TICKETS_PAGE, TICKET_STATUS_LABEL, ticketStatusKey, ticketsHref, URGENT_PRIORITIES, type TicketStatus, type TicketsQuery } from "@/lib/ticketsQuery";
import { Blank, Pulse, Quiet, Row, Rows, St } from "./kit";
import { Seg, SearchField, type SegItem } from "./kitClient";
import { ghostBtn } from "./panelKit";

const PRIORITY: Record<string, { label: string; tone: "danger" | "wait" | "muted" }> = {
  critical: { label: "קריטית", tone: "danger" }, urgent: { label: "דחופה", tone: "danger" }, "דחוף": { label: "דחופה", tone: "danger" },
  high: { label: "גבוהה", tone: "wait" }, medium: { label: "בינונית", tone: "muted" }, low: { label: "נמוכה", tone: "muted" },
};
const STATUS_TONE: Record<Exclude<TicketStatus, "">, "danger" | "info" | "ok" | "muted"> = { open: "danger", in_progress: "info", resolved: "ok", closed: "muted" };
const day = (d: string) => new Date(d).toLocaleDateString("he-IL", { day: "numeric", month: "numeric", year: "2-digit", timeZone: "Asia/Jerusalem" });

export default function TicketsTable({ rows, total, query, counts }: {
  rows: PanelTicket[] | null; total: number | null; query: TicketsQuery; counts: { open: number | null; inProgress: number | null; urgent: number | null };
}) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [q, setQ] = useState(query.q);
  const go = (f: Partial<TicketsQuery>) => start(() => router.replace(ticketsHref({ ...query, ...f }), { scroll: false }));

  useEffect(() => {
    if (q.trim() === query.q) return;
    const t = setTimeout(() => go({ q: q.trim(), page: 1 }), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const pages = total ? Math.max(1, Math.ceil(total / TICKETS_PAGE)) : 1;
  const v = (x: number | null) => (x === null ? "—" : x.toLocaleString("he-IL"));
  const openNow = (counts.open ?? 0) + (counts.inProgress ?? 0);
  const BASE_FILTERS: SegItem<TicketStatus>[] = [
    { key: "", label: "הכל" },
    { key: "open", label: "פתוחות", count: counts.open },
    { key: "in_progress", label: "בטיפול", count: counts.inProgress },
    { key: "resolved", label: "טופלו" },
    { key: "closed", label: "סגורות" },
  ];
  const FILTERS: SegItem<TicketStatus>[] = BASE_FILTERS.map((f) => ({ ...f, data: { "data-tickets-filter": f.key || "all" } }));

  return (
    <div className="stack" data-tickets="">
      <Pulse kicker="תקלות, בכל הבניינים"
        title={counts.open === null ? "התקלות" : openNow === 0 ? "אין תקלות פתוחות" : `${v(openNow)} תקלות פתוחות`}
        sub={(counts.urgent ?? 0) > 0 ? `${v(counts.urgent)} מהן דחופות. הדחופות קודם.` : "החיפוש והסינון על כל התקלות, לא רק על האחרונות."}
        data={{ "data-tickets-pulse": "" }}
        facts={[
          { label: "פתוחות", value: v(counts.open), tone: (counts.open ?? 0) > 0 ? "alert" : undefined, onClick: () => go({ status: "open", urgent: false, page: 1 }) },
          { label: "בטיפול", value: v(counts.inProgress), onClick: () => go({ status: "in_progress", urgent: false, page: 1 }) },
          { label: "דחופות", value: v(counts.urgent), tone: (counts.urgent ?? 0) > 0 ? "alert" : undefined, onClick: () => go({ status: "", urgent: true, page: 1 }) },
        ]} />

      <div className="toolbar">
        <SearchField value={q} onChange={setQ} placeholder="חיפוש לפי כותרת או בניין" label="חיפוש בתקלות" data={{ "data-tickets-search": "" }} />
        <Seg items={FILTERS} value={query.status} onChange={(s) => go({ status: s, page: 1 })} label="סינון לפי מצב" />
        {query.urgent && (
          <div><button type="button" className="chip active" onClick={() => go({ urgent: false, page: 1 })} data-tickets-urgent="">רק דחופות, לביטול</button></div>
        )}
      </div>

      <div style={{ opacity: busy ? 0.55 : 1, transition: "opacity .15s" }}>
        {rows === null ? (
          <Rows><Quiet bad data={{ "data-tickets-failed": "" }}>התקלות לא נטענו. רעננו את הדף בעוד רגע.</Quiet></Rows>
        ) : rows.length === 0 ? (
          <Blank icon={<Wrench size={44} />} title={query.q || query.status || query.urgent ? "לא נמצאו תקלות" : "אין תקלות"}>
            {query.q || query.status || query.urgent ? "נסו חיפוש אחר או סינון אחר." : "תקלה שדייר מדווח תופיע כאן."}
          </Blank>
        ) : (
          <>
            <p className="list-count">{`${(total ?? 0).toLocaleString("he-IL")} תקלות${query.q ? ` לחיפוש "${query.q}"` : ""}${pages > 1 ? `, עמוד ${query.page} מתוך ${pages}` : ""}`}</p>
            <Rows data={{ "data-tickets-rows": rows.length }}>
              {rows.map((t) => {
                const k = ticketStatusKey(t.status);
                const pr = PRIORITY[t.priority] ?? null;
                return (
                  <Row key={t.id} href={`/buildings/${t.building_id}`} lead={<Wrench size={26} />} title={t.title} wrap
                    meta={`${t.building_name}${t.reporter_name ? `, דיווח: ${t.reporter_name}` : ""}${t.description ? `. ${t.description.length > 90 ? `${t.description.slice(0, 90)}…` : t.description}` : ""}`}
                    time={day(t.created_at)}
                    tags={<><St tone={STATUS_TONE[k]}>{TICKET_STATUS_LABEL[k]}</St>{pr && pr.tone !== "muted" && <St tone={pr.tone}>{pr.label}</St>}</>}
                    data={{ "data-ticket": k, "data-ticket-urgent": URGENT_PRIORITIES.includes(t.priority) ? "1" : "0" }} />
                );
              })}
            </Rows>
          </>
        )}
      </div>

      {rows && pages > 1 && (
        <div className="pager">
          <button type="button" style={ghostBtn} disabled={query.page <= 1 || busy} onClick={() => go({ page: query.page - 1 })} aria-label="העמוד הקודם"><ChevronRight size={18} /> הקודם</button>
          <span>עמוד {query.page} מתוך {pages}</span>
          <button type="button" style={ghostBtn} disabled={query.page >= pages || busy} onClick={() => go({ page: query.page + 1 })} aria-label="העמוד הבא">הבא <ChevronLeft size={18} /></button>
        </div>
      )}
    </div>
  );
}
