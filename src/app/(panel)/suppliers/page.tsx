"use client";
// ספקים ואימות — תור בקשות אימות, ודירוג ומחלוקות לכל ספק.
// PANEL-PAY א2 (החלטות 368–369): אימות / דחייה / הסרת אימות רצים ב-bloc, עם קוד אישור (components/ui/SupplierVerifyCard).
// panel 66 (הבעלים 12/12: "מבנה חדש לגמרי"): הדופק (כמה ממתינים לאימות, מאומתים ונדחו; לחיצה מסננת), סינון בגלולות וחיפוש.
import { useEffect, useMemo, useState } from "react";
import { BadgeCheck, RefreshCw } from "@/components/icons";
import { Blank, Pulse, Quiet, Rows } from "@/components/ui/kit";
import { Seg, SearchField, type SegItem } from "@/components/ui/kitClient";
import { RowsSkeleton } from "@/components/ui/Skeleton";
import { Banner } from "@/components/ui/panelKit";
import { DisputesFailedNotice } from "@/components/ui/SupplierDisputes";
import SupplierVerifyCard, { type Supplier } from "@/components/ui/SupplierVerifyCard";
import StaffNotes from "@/components/ui/StaffNotes";

const FILTERS: Array<{ key: "" | Supplier["verification_status"]; label: string }> = [
  { key: "pending", label: "ממתינים" }, { key: "verified", label: "מאומתים" }, { key: "rejected", label: "נדחו" }, { key: "", label: "הכל" },
];

const LOAD_FAILED_TEXT = "לא הצלחנו לטעון את רשימת הספקים. לחצו \"רענון\" כדי לנסות שוב.";
const STALE_TEXT = "לא הצלחנו לרענן את הרשימה — ייתכן שמה שמוצג כאן לא מעודכן. לחצו \"רענון\".";

export default function SuppliersPage() {
  const [rows, setRows] = useState<Supplier[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [canVerify, setCanVerify] = useState(false);
  // bloc PANEL-OPS-1: הערות צוות (תמיכה ומעלה), וקישור מהחיפוש — ?supplier=<id> מציג רק אותו (עם "כל הספקים")
  const [canNotes, setCanNotes] = useState(false);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"" | Supplier["verification_status"]>("pending");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [disputesFailed, setDisputesFailed] = useState(false);
  // הפעולה האחרונה שבוצעה (bloc אישר) — נשארת עד שסוגרים או עד הפעולה הבאה.
  const [done, setDone] = useState<string | null>(null);
  // סקירה א2 (#6): כשל טעינה הוא לא "אין ספקים" ולא "0 ממתינים"; כשל ברענון — הרשימה שמוצגת אולי ישנה.
  const [loadedOnce, setLoadedOnce] = useState(false);

  const load = async () => {
    setLoading(true); setError("");
    try {
      const r = await fetch("/api/suppliers", { credentials: "include", cache: "no-store" });
      const j = await r.json();
      if (!r.ok) setError(loadedOnce ? STALE_TEXT : (j.error ?? LOAD_FAILED_TEXT));
      else { setRows(j.suppliers ?? []); setCounts(j.counts ?? {}); setCanVerify(!!j.canVerify); setCanNotes(!!j.canNotes); setDisputesFailed(!!j.disputes_failed); setLoadedOnce(true); }
    } catch { setError(loadedOnce ? STALE_TEXT : LOAD_FAILED_TEXT); }
    setLoading(false);
  };
  useEffect(() => { load(); }, []);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("supplier");
    if (id && /^[0-9a-f-]{36}$/i.test(id)) { setFocusId(id.toLowerCase()); setFilter(""); }
  }, []);

  const shown = useMemo(() => rows.filter((s) =>
    (!focusId || s.id === focusId) &&
    (!filter || s.verification_status === filter) &&
    (!q || `${s.business_name} ${s.category} ${s.phone}`.toLowerCase().includes(q.toLowerCase()))), [rows, filter, q, focusId]);

  const SEG: SegItem<"" | Supplier["verification_status"]>[] = FILTERS.map((f) => ({ key: f.key, label: f.label, count: f.key ? counts[f.key] ?? null : rows.length }));
  const v = (n: number | undefined) => (loadedOnce ? (n ?? 0).toLocaleString("he-IL") : "—");
  const pending = counts.pending ?? 0;

  return (
    <div dir="rtl" className="stack" style={{ gap: "18px" }}>
      <Pulse kicker="ספקים ואימות, בכל הבניינים"
        title={!loadedOnce ? "ספקים ואימות" : pending === 0 ? "אין ספקים שממתינים לאימות" : pending === 1 ? "ספק אחד ממתין לאימות" : `${pending.toLocaleString("he-IL")} ספקים ממתינים לאימות`}
        sub="אימות, דחייה והסרת אימות רצים ב-bloc, עם קוד אישור."
        data={{ "data-suppliers-pulse": "" }}
        facts={[
          { label: "ממתינים", value: v(counts.pending), tone: pending > 0 ? "alert" : undefined, onClick: () => setFilter("pending") },
          { label: "מאומתים", value: v(counts.verified), onClick: () => setFilter("verified") },
          { label: "נדחו", value: v(counts.rejected), onClick: () => setFilter("rejected") },
          { label: "סה״כ", value: loadedOnce ? rows.length.toLocaleString("he-IL") : "—", onClick: () => setFilter("") },
        ]}
        actions={<button type="button" className="pulse-btn" onClick={load} disabled={loading}><RefreshCw size={17} /> {loading ? "טוען…" : "רענון"}</button>} />

      <div className="toolbar">
        <Seg items={SEG} value={filter} onChange={setFilter} label="סינון לפי אימות" />
        <SearchField value={q} onChange={setQ} placeholder="חיפוש שם, תחום או טלפון" label="חיפוש ספק" />
      </div>

      {done && (
        <div data-suppliers-done="">
          <Banner tone="ok" action={<button type="button" onClick={() => setDone(null)} className="sec-link">סגירה</button>}>{done}</Banner>
        </div>
      )}
      {error && <Banner tone="error">{error}</Banner>}
      <DisputesFailedNotice failed={disputesFailed} />
      {loading && !loadedOnce && <RowsSkeleton rows={5} />}
      {!loading && !error && shown.length === 0 && (
        q ? <Rows><Quiet icon={null}>אין ספקים לחיפוש הזה.</Quiet></Rows>
          : <Blank icon={<BadgeCheck size={44} />} title={filter === "pending" ? "אין ספקים שממתינים לאימות" : "אין ספקים ברשימה הזו"} />
      )}

      {focusId && (
        <button type="button" onClick={() => setFocusId(null)} data-suppliers-show-all="" className="chip active" style={{ alignSelf: "flex-start" }}>
          מוצג ספק אחד מהחיפוש. הצגת כל הספקים
        </button>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        {shown.map((s) => (
          <div key={s.id} style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <SupplierVerifyCard s={s} canVerify={canVerify} onRefresh={load}
              onDone={(text) => { setDone(text); void load(); }} />
            {canNotes && <StaffNotes entity="supplier" id={s.id} collapsible />}
          </div>
        ))}
      </div>
    </div>
  );
}
