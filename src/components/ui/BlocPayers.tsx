"use client";
// bloc PAY-HYP-2b (החלטות 1113–1114) — "משלמים והחזרים": מי שילם ל-bloc במסוף של bloc ב-Hyp, כמה ממה ששילם כבר נוצל, וכמה מגיע
// לו עכשיו. החזר: מחזירים בפורטל של Hyp, ורושמים כאן עם הסכום שכבר ממולא — bloc בודק ומפעיל את מה שנבחר.
import { useState, type CSSProperties } from "react";
import type { PayerOrder, PayerRead, PayerRow } from "@/lib/blocRead";
import {
  ils, OWNER_LABEL, fmtDate, usageText, usedPct, dueText, endLabel, KEEP_LABEL, canEnd, refundableAgorot, refundFormCheck,
  defaultAmount, liveText, payerDueText, FAILED_TEXT,
} from "@/lib/payersView";
import { inputStyle, textareaStyle } from "./panelKit";

const card: CSSProperties = { background: "var(--card)", border: "1px solid var(--border)", borderRadius: "12px", padding: "16px" };
const muted: CSSProperties = { fontSize: "12px", color: "var(--text-3)" };

export function FailedLine({ failed }: { failed: string[] }) {
  if (!failed.length) return null;
  return (
    <p role="status" data-payers-failed="" style={{ ...muted, color: "var(--yellow)", marginBottom: "10px" }}>
      לא נטען מ-bloc: {failed.map((f) => FAILED_TEXT[f] ?? f).join(", ")}. מה שתלוי בזה מסומן "לא ידוע".
    </p>
  );
}

export function PayersTable({ rows, onOpen }: { rows: PayerRow[]; onOpen: (p: PayerRow) => void }) {
  if (!rows.length) return <p style={muted} data-payers-empty="">עוד אין תשלומים ל-bloc במסוף של bloc ב-Hyp.</p>;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }} data-payers-list="">
      {rows.map((p) => (
        <button key={`${p.ownerType}:${p.ownerId}`} type="button" onClick={() => onOpen(p)} data-payer={p.ownerId}
          style={{ ...card, padding: "12px 14px", textAlign: "right", cursor: "pointer", display: "grid", gridTemplateColumns: "1fr auto", gap: "4px 12px" }}>
          <span style={{ fontWeight: 700, color: "var(--text)" }}>{p.name ?? "בלי שם"} <span style={muted}>· {OWNER_LABEL[p.ownerType]}</span></span>
          <span style={{ fontWeight: 700, color: p.dueUnknown ? "var(--text-3)" : "var(--text)" }} data-payer-due="">
            {payerDueText(p)}
          </span>
          <span style={muted}>
            שולם {ils(p.paidAgorot)}{p.refundedAgorot > 0 ? ` · הוחזר ${ils(p.refundedAgorot)}` : ""} · {p.orders === 1 ? "תשלום אחד" : `${p.orders} תשלומים`} · אחרון {fmtDate(p.lastPaidAt)}
          </span>
          <span style={muted}>מגיע עכשיו</span>
          {liveText(p) && <span style={{ ...muted, gridColumn: "1 / -1" }}>{liveText(p)}</span>}
        </button>
      ))}
    </div>
  );
}

export type RefundSubmit = (o: PayerOrder, v: { amountAgorot: number; hypRef: string; effect: "end" | "keep"; note: string }) =>
  Promise<{ ok: true; message: string } | { ok: false; message: string }>;

export function RefundForm({ order, onSubmit, now }: { order: PayerOrder; onSubmit: RefundSubmit; now?: Date }) {
  const endable = canEnd(order, now);
  const max = refundableAgorot(order);
  const [amount, setAmount] = useState(defaultAmount(order));
  const [hypRef, setHypRef] = useState("");
  const [effect, setEffect] = useState<"end" | "keep">(endable ? "end" : "keep");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const { agorot, amountError, refError, ready } = refundFormCheck({ amount, hypRef, note, maxAgorot: max, busy });

  const submit = async () => {
    if (!ready || agorot === null) return;
    setBusy(true); setMsg(null);
    const r = await onSubmit(order, { amountAgorot: agorot, hypRef: hypRef.trim(), effect, note: note.trim() });
    setMsg({ ok: r.ok, text: r.message });
    setBusy(false);
  };

  return (
    <div data-refund-form={order.id} style={{ marginTop: "10px", paddingTop: "10px", borderTop: "1px dashed var(--border)", display: "grid", gap: "8px" }}>
      <p style={muted}>קודם מחזירים בפורטל של Hyp (העסקה {order.tx ?? "—"}), ואז רושמים כאן את מספר ההחזר.</p>
      <label style={{ display: "grid", gap: "4px", fontSize: "13px" }}>
        סכום ההחזר (₪)
        <input dir="ltr" inputMode="decimal" value={amount} onChange={(e: { target: { value: string } }) => setAmount(e.target.value)} data-refund-amount=""
          style={inputStyle} />
        {amountError && <span style={{ ...muted, color: "var(--red)" }}>{amountError}</span>}
      </label>
      <label style={{ display: "grid", gap: "4px", fontSize: "13px" }}>
        מספר ההחזר ב-Hyp
        <input dir="ltr" value={hypRef} onChange={(e: { target: { value: string } }) => setHypRef(e.target.value)} data-refund-ref=""
          style={inputStyle} />
        {refError && <span style={{ ...muted, color: "var(--red)" }}>{refError}</span>}
      </label>
      <fieldset style={{ border: "none", padding: 0, margin: 0, display: "grid", gap: "4px", fontSize: "13px" }}>
        <legend style={{ fontSize: "13px", marginBottom: "4px" }}>מה קורה עם מה שהוחזר</legend>
        <label style={{ opacity: endable ? 1 : 0.5 }}>
          <input type="radio" name={`effect-${order.id}`} checked={effect === "end"} disabled={!endable} onChange={() => setEffect("end")} data-refund-end="" /> {endLabel(order.kind)}
        </label>
        <label>
          <input type="radio" name={`effect-${order.id}`} checked={effect === "keep"} onChange={() => setEffect("keep")} data-refund-keep="" /> {KEEP_LABEL}
        </label>
        {!endable && order.due.reason === "not_applied" ? (
          <span style={muted} data-refund-why="not_applied">התשלום הזה לא הוחל (יש משימה בחיוב), ולכן אפשר רק לרשום — מגיע כל מה ששולם.</span>
        ) : !endable && (order.kind === "subscription" || order.kind === "renewal") ? (
          <span style={muted} data-refund-why="not_current">התשלום הזה כבר לא מכסה את היום, ולכן אפשר רק לרשום.</span>
        ) : null}
      </fieldset>
      <label style={{ display: "grid", gap: "4px", fontSize: "13px" }}>
        תיעוד (למה הוחזר ואיך אומת ב-Hyp)
        <textarea value={note} onChange={(e: { target: { value: string } }) => setNote(e.target.value)} rows={2} data-refund-note=""
          style={textareaStyle} />
      </label>
      <button type="button" disabled={!ready} onClick={submit} data-refund-submit=""
        style={{ padding: "10px", borderRadius: "var(--pill)", border: "none", background: ready ? "var(--blue)" : "var(--border)", color: "#fff", fontWeight: 700, cursor: ready ? "pointer" : "default" }}>
        {busy ? "רושם…" : `רישום החזר${agorot ? ` של ${ils(agorot)}` : ""}`}
      </button>
      {msg && <p role="status" data-refund-msg={msg.ok ? "ok" : "error"} style={{ ...muted, color: msg.ok ? "var(--green)" : "var(--red)" }}>{msg.text}</p>}
    </div>
  );
}

function OrderCard({ o, onRefund, now }: { o: PayerOrder; onRefund: RefundSubmit; now?: Date }) {
  const [open, setOpen] = useState(false);
  const pct = usedPct(o.due);
  const max = refundableAgorot(o);
  return (
    <div style={card} data-order={o.id} data-order-kind={o.kind}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: "8px", alignItems: "baseline" }}>
        <span style={{ fontWeight: 700 }}>{o.label}</span>
        <span style={{ fontWeight: 700 }}>{ils(o.amountAgorot)}</span>
      </div>
      <p style={muted}>
        שולם {fmtDate(o.paidAt)}{o.tx ? ` · עסקה ${o.tx}` : ""}{o.invoice ? ` · חשבונית ${o.invoice}` : ""}
        {o.coversFrom && o.coversUntil ? ` · מכסה ${fmtDate(o.coversFrom)}–${fmtDate(o.coversUntil)}` : ""}
      </p>
      <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "8px" }}>
        <div style={{ flex: 1, height: "6px", borderRadius: "3px", background: "var(--border)", overflow: "hidden" }} aria-hidden="true">
          {pct !== null && <div style={{ width: `${pct}%`, height: "100%", background: "var(--blue)" }} data-used-pct={pct} />}
        </div>
        <span style={muted} data-order-usage="">{usageText(o.due)}</span>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: "8px", fontSize: "13px" }}>
        <span>מגיע עכשיו: <b data-order-due="">{dueText(o.due)}</b>{o.due.refundedAgorot > 0 ? <span style={muted}> · כבר הוחזר {ils(o.due.refundedAgorot)}</span> : null}</span>
        {max > 0 && (
          <button type="button" onClick={() => setOpen((v) => !v)} data-refund-open={o.id}
            style={{ background: "none", border: "none", color: "var(--blue)", fontWeight: 700, cursor: "pointer" }}>
            {open ? "סגירה" : "נרשם החזר"}
          </button>
        )}
      </div>
      {o.refunds.length > 0 && (
        <ul style={{ margin: "8px 0 0", padding: 0, listStyle: "none", display: "grid", gap: "4px" }} data-order-refunds="">
          {o.refunds.map((r) => (
            <li key={r.id} style={muted}>
              {fmtDate(r.at)} · החזר {ils(r.amountAgorot)} · Hyp {r.hypRef} · {r.effect === "ended" ? "הסתיים" : "נשאר"} · {r.actor}
            </li>
          ))}
        </ul>
      )}
      {open && <RefundForm order={o} onSubmit={onRefund} now={now} />}
    </div>
  );
}

/** now — לבדיקות (מתי תשלום עוד מכסה את היום). */
export function PayerDetail({ data, onRefund, now }: { data: PayerRead; onRefund: RefundSubmit; now?: Date }) {
  const p = data.payer;
  if (!p) return <p style={muted} data-payer-empty="">אין תשלומים שעברו למשלם הזה.</p>;
  return (
    <div style={{ display: "grid", gap: "10px" }} data-payer-detail={p.ownerId}>
      <div style={card}>
        <p style={{ fontWeight: 800, fontSize: "16px" }}>{p.name ?? "בלי שם"} <span style={muted}>· {OWNER_LABEL[p.ownerType]}</span></p>
        {liveText(p) && <p style={muted}>{liveText(p)}</p>}
        <p style={{ fontSize: "13px", marginTop: "6px" }}>
          שולם {ils(p.paidAgorot)}{p.refundedAgorot > 0 ? ` · הוחזר ${ils(p.refundedAgorot)}` : ""} · מגיע עכשיו{" "}
          <b data-payer-total-due="">{payerDueText(p)}</b>{p.dueUnknown ? <span style={muted}> (חלק לא ידוע)</span> : null}
        </p>
        {/* התוקף נשמר כמו ש-Hyp מחזיר אותו: YYMM → MM/YY */}
        {data.card && <p style={muted} data-payer-card="">כרטיס שמור לחידוש: •••• {data.card.last4 ?? "—"}{data.card.tokef ? ` · תוקף ${data.card.tokef.slice(2)}/${data.card.tokef.slice(0, 2)}` : ""}</p>}
      </div>
      <FailedLine failed={data.failed} />
      {data.orders.map((o) => <div key={o.id}><OrderCard o={o} onRefund={onRefund} now={now} /></div>)}
    </div>
  );
}
