"use client";
// משלמים והחזרים — bloc PAY-HYP-2b (החלטות 1113–1114; הבעלים 07/12: "כמה כל אחד השתמש באופן אישי על קרדיטים מנוי וכו', ושידע
// באופן אוטומטי לחשב כמה צריך להחזיר"). סופר-אדמין. כל מי ששילם ל-bloc במסוף של bloc ב-Hyp: שולם, נוצל, הוחזר, ומגיע עכשיו.
// הכסף לא זז מכאן: מחזירים בפורטל של Hyp, ורושמים כאן (bloc בודק ומפעיל את מה שנבחר).
import { useEffect, useState, type CSSProperties } from "react";
import Link from "next/link";
import { RefreshCw, ArrowRight } from "@/components/icons";
import type { PayerRead, PayerRow, PayersRead } from "@/lib/blocRead";
import { PayersTable, PayerDetail, FailedLine, type RefundSubmit } from "@/components/ui/BlocPayers";
import { filterPayers, ils, totalDueText } from "@/lib/payersView";
import { inputStyle } from "@/components/ui/panelKit";

const card: CSSProperties = { background: "var(--card)", border: "1px solid var(--border)", borderRadius: "12px", padding: "16px" };

export default function PayersPage() {
  const [list, setList] = useState<PayersRead | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<PayerRow | null>(null);
  const [detail, setDetail] = useState<PayerRead | null>(null);
  const [detailError, setDetailError] = useState("");

  const load = async () => {
    setLoading(true); setError("");
    try {
      const res = await fetch("/api/billing/payers", { credentials: "include", cache: "no-store" });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) setError(j.error ?? "הטעינה נכשלה"); else setList(j as PayersRead);
    } catch { setError("שגיאת רשת"); }
    setLoading(false);
  };
  const loadDetail = async (p: PayerRow) => {
    setDetailError("");
    try {
      const res = await fetch(`/api/billing/payers?owner_type=${p.ownerType}&owner_id=${p.ownerId}`, { credentials: "include", cache: "no-store" });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) { setDetailError(j.error ?? "הטעינה נכשלה"); setDetail(null); } else setDetail(j as PayerRead);
    } catch { setDetailError("שגיאת רשת"); setDetail(null); }
  };
  useEffect(() => { void load(); }, []);

  const openPayer = (p: PayerRow) => { setOpen(p); setDetail(null); void loadDetail(p); };

  const refund: RefundSubmit = async (o, v) => {
    try {
      const res = await fetch("/api/billing/refunds", {
        method: "POST", credentials: "include", headers: { "content-type": "application/json" },
        body: JSON.stringify({ order_id: o.id, amount_agorot: v.amountAgorot, hyp_ref: v.hypRef, effect: v.effect, note: v.note }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, message: j.error ?? "הרישום נכשל" };
      if (open) { await loadDetail(open); void load(); }
      if (j.result === "duplicate") return { ok: true, message: "ההחזר הזה כבר נרשם." };
      return { ok: true, message: j.effect === "ended" ? `נרשם החזר של ${ils(v.amountAgorot)}, ומה שהוחזר הסתיים.` : `נרשם החזר של ${ils(v.amountAgorot)}.` };
    } catch {
      return { ok: false, message: "שגיאת רשת — ייתכן שההחזר נרשם. רעננו לפני שמנסים שוב." };
    }
  };

  const rows = list ? filterPayers(list.payers, q) : [];

  return (
    <div dir="rtl" style={{ padding: "20px", maxWidth: "900px", display: "grid", gap: "14px" }} data-payers-page="">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
        <div>
          <h1 style={{ fontSize: "20px", fontWeight: 800 }}>משלמים והחזרים</h1>
          <p style={{ fontSize: "13px", color: "var(--text-3)" }}>מי שילם ל-bloc ב-Hyp, כמה נוצל, וכמה מגיע אם מחזירים עכשיו</p>
        </div>
        <div style={{ display: "flex", gap: "8px" }}>
          <Link href="/billing" style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "13px" }}><ArrowRight size={14} /> חיוב ומנויים</Link>
          <button type="button" onClick={() => { void load(); if (open) void loadDetail(open); }} aria-label="רענון"
            style={{ background: "none", border: "1px solid var(--border)", borderRadius: "var(--pill)", padding: "6px" }}><RefreshCw size={14} /></button>
        </div>
      </div>

      {open ? (
        <div style={{ display: "grid", gap: "10px" }}>
          <button type="button" onClick={() => { setOpen(null); setDetail(null); }} data-payer-back=""
            style={{ justifySelf: "start", background: "none", border: "none", color: "var(--blue)", fontWeight: 700, cursor: "pointer" }}>
            ← כל המשלמים
          </button>
          {detailError ? <p role="alert" style={{ color: "var(--red)" }}>לא נטען: {detailError}</p>
            : detail ? <PayerDetail data={detail} onRefund={refund} />
            : <p style={{ color: "var(--text-3)" }}>טוען…</p>}
        </div>
      ) : (
        <>
          <div style={card}>
            <input value={q} onChange={(e: { target: { value: string } }) => setQ(e.target.value)} placeholder="חיפוש לפי שם" data-payers-search=""
              style={inputStyle} />
            {list && (
              <p style={{ fontSize: "13px", color: "var(--text-3)", marginTop: "8px" }}>
                {rows.length} משלמים · מגיע עכשיו, אם מחזירים לכולם: {totalDueText(rows)}
                {list.partial ? " · מוצגים 1,000 התשלומים האחרונים" : ""}
              </p>
            )}
          </div>
          {error ? <p role="alert" style={{ color: "var(--red)" }}>לא נטען: {error}</p>
            : loading && !list ? <p style={{ color: "var(--text-3)" }}>טוען…</p>
            : list ? (<><FailedLine failed={list.failed} /><PayersTable rows={rows} onOpen={openPayer} /></>)
            : null}
        </>
      )}
    </div>
  );
}
