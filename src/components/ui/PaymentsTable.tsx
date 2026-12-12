"use client";
// תשלומי דיירים. panel 66 (הבעלים 12/12: "מבנה חדש לגמרי ... איפה שיש לייעל תייעל"): במקום טבלה של 100 האחרונים עם סינון בדפדפן —
// הדופק (כמה תשלומים יש בכל הבניינים ובכל מצב; לחיצה מסננת), חיפוש וסינון שעוברים לשרת (על כל התשלומים), שורה לכל תשלום
// (הדייר, הבניין והדירה, הסכום, המצב והתאריך), עמודים, וייצוא CSV של כל מה שבסינון (עד 5,000, דרך השרת, נרשם ביומן).
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, CreditCard, Download, Lock } from "@/components/icons";
import type { PanelPayment } from "@/types";
import { PAYMENT_FILTERS, paymentStatusLabel } from "@/lib/paymentStatus";
import { PAYMENTS_PAGE, paymentsHref, type PaymentsQuery } from "@/lib/paymentsQuery";
import { Blank, Pulse, Quiet, Row, Rows, St, ils } from "./kit";
import { Seg, SearchField, type SegItem } from "./kitClient";
import { ghostBtn } from "./panelKit";

export type PaymentCounts = { all: number | null; paid: number | null; pending: number | null; reported: number | null };

const day = (d: string) => new Date(d).toLocaleDateString("he-IL", { day: "numeric", month: "numeric", year: "2-digit", timeZone: "Asia/Jerusalem" });
const tone = (s: string) => (s === "paid" ? "ok" : s === "pending" || s === "pending_approval" ? "wait" : "muted") as "ok" | "wait" | "muted";

export default function PaymentsTable({ rows, total, query, counts }: {
  rows: PanelPayment[] | null; total: number | null; query: PaymentsQuery; counts: PaymentCounts;
}) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [q, setQ] = useState(query.q);
  const go = (f: Partial<PaymentsQuery>) => start(() => router.replace(paymentsHref({ ...query, ...f }), { scroll: false }));

  // החיפוש עובר לשרת אחרי הפסקה קצרה בהקלדה
  useEffect(() => {
    if (q.trim() === query.q) return;
    const t = setTimeout(() => go({ q: q.trim(), page: 1 }), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const pages = total ? Math.max(1, Math.ceil(total / PAYMENTS_PAGE)) : 1;
  const v = (x: number | null) => (x === null ? "—" : x.toLocaleString("he-IL"));
  const FILTERS: SegItem<string>[] = PAYMENT_FILTERS.map((f) => ({
    key: f.status, label: f.label, count: f.status === query.status ? total : null, data: { "data-payments-filter": f.status || "all" },
  }));
  const exportHref = paymentsHref({ q: query.q, status: query.status }, "/api/payments/export");

  return (
    <div className="stack" data-payments="">
      <Pulse kicker="תשלומי דיירים, הכסף של הבניינים" title={counts.all === null ? "תשלומי הדיירים" : `${v(counts.all)} תשלומים בכל הבניינים`}
        sub="החיפוש והסינון על כל התשלומים, לא רק על האחרונים."
        data={{ "data-payments-pulse": "" }}
        facts={[
          { label: "שולמו", value: v(counts.paid), onClick: () => go({ status: "paid", page: 1 }) },
          { label: "ממתינים לתשלום", value: v(counts.pending), onClick: () => go({ status: "pending", page: 1 }) },
          { label: "דווחו, ממתינים לוועד", value: v(counts.reported), tone: (counts.reported ?? 0) > 0 ? "alert" : undefined, onClick: () => go({ status: "pending_approval", page: 1 }) },
        ]}
        actions={<a className="pulse-btn" href={exportHref} download data-payments-export=""><Download size={17} /> ייצוא CSV</a>} />

      <div className="toolbar">
        <SearchField value={q} onChange={setQ} placeholder="חיפוש לפי בניין או דייר" label="חיפוש בתשלומים" data={{ "data-payments-search": "" }} />
        <Seg items={FILTERS} value={query.status} onChange={(s) => go({ status: s, page: 1 })} label="סינון לפי מצב" />
      </div>

      <div style={{ opacity: busy ? 0.55 : 1, transition: "opacity .15s" }}>
        {rows === null ? (
          <Rows><Quiet bad data={{ "data-payments-failed": "" }}>התשלומים לא נטענו. רעננו את הדף בעוד רגע.</Quiet></Rows>
        ) : rows.length === 0 ? (
          <Blank icon={<CreditCard size={44} />} title={query.q || query.status ? "לא נמצאו תשלומים" : "עוד אין תשלומים"}>
            {query.q || query.status ? "נסו חיפוש אחר או סינון אחר." : "תשלום ראשון של דייר יופיע כאן."}
          </Blank>
        ) : (
          <>
            <p className="list-count">{`${(total ?? 0).toLocaleString("he-IL")} תשלומים${query.q ? ` לחיפוש "${query.q}"` : ""}${pages > 1 ? `, עמוד ${query.page} מתוך ${pages}` : ""}`}</p>
            <Rows data={{ "data-payments-rows": rows.length }}>
              {rows.map((p) => (
                <Row key={p.id} href={`/buildings/${p.building_id}`} lead={<CreditCard size={26} />}
                  title={(p.tenant_name ?? "").trim() || "דייר"}
                  meta={<>{p.building_name}{p.apartment_display === "🔒" ? <>, <Lock size={14} /> דירה מוסתרת</> : p.apartment_display ? `, דירה ${p.apartment_display}` : ""}{p.description ? `. ${p.description}` : ""}</>}
                  value={ils(p.amount)} time={day(p.created_at)}
                  tags={<St tone={tone(p.status)}>{paymentStatusLabel(p.status)}</St>} data={{ "data-payment": p.status }} />
              ))}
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
