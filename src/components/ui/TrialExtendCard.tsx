"use client";
// TrialExtendCard — הארכת ניסיון בדף הבניין (bloc PANEL-OPS-1, החלטה 919; הבעלים 02/12: "admin ותמיכה, עד 14 יום").
// מה מצב הניסיון, מי האריך ולמה, וטופס: ימים (עד 14), סיבה (5+ תווים) והתאריך החדש לפני שמאשרים; קוד אישור (step-up)
// נפתח כשהשרת מבקש. admin / תמיכה — פעם אחת לבניין; סופר-אדמין — גם שוב. ההחלטה ב-bloc: כשל — המשפט שלו, במילים.
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus } from "@/components/icons";
import { stepUpFetch, actionErrorText } from "@/lib/stepUpClient";
import { ROLE_LABELS, isPanelRole } from "@/lib/permissions";
import {
  TRIAL_DAY_OPTIONS, TRIAL_REASON_MAX, TRIAL_REASON_MIN, extendedExpiry, ilDate, roleMayExtend,
  type Extension, type TrialState,
} from "@/lib/trialExtend";
import { ghostBtn, solidBtn, textareaStyle, inputStyle, fieldLabel } from "@/components/ui/panelKit";

export default function TrialExtendCard({ buildingId, state, extensions, role, canExtend, now = new Date() }: {
  buildingId: string; state: TrialState; extensions: Extension[] | "missing" | null; role: string; canExtend: boolean; now?: Date;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState<number>(7);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const expires = state.kind === "not_trial" ? null : state.expires;
  const preview = useMemo(() => (expires ? extendedExpiry(expires, days) : null), [expires, days]);
  const previewPast = !!preview && Date.parse(preview) <= now.getTime();
  const allowed = canExtend && state.kind !== "not_trial" && roleMayExtend(role, extensions) && extensions !== "missing";

  async function submit() {
    const r = reason.trim();
    if (r.length < TRIAL_REASON_MIN) { setMsg({ ok: false, text: `כתבו סיבה (${TRIAL_REASON_MIN} תווים לפחות).` }); return; }
    if (previewPast) { setMsg({ ok: false, text: "גם אחרי ההארכה התאריך כבר עבר. בחרו יותר ימים." }); return; }
    setBusy(true); setMsg(null);
    try {
      const res = await stepUpFetch(`/api/buildings/${buildingId}/trial`, {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ days, reason: r, expected_expires: expires }),
      }, { what: `הארכת ניסיון ב-${days} ימים` });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) { setMsg({ ok: false, text: actionErrorText(j, "ההארכה נכשלה. נסו שוב.") }); return; }
      setMsg({ ok: true, text: `הניסיון הוארך עד ${ilDate(j.plan_expires)}.${j.notified ? " הוועד קיבל הודעה." : ""}` });
      setOpen(false); setReason("");
      router.refresh();
    } catch {
      setMsg({ ok: false, text: "אין חיבור לשרת. ההארכה לא נשלחה." });
    } finally { setBusy(false); }
  }

  const stateLine = state.kind === "running" ? `הניסיון נגמר ב-${ilDate(state.expires)}.`
    : state.kind === "ended_recently" ? `הניסיון נגמר ב-${ilDate(state.expires)} (בשבוע האחרון, אז עוד אפשר להאריך).`
    : state.why;
  const roleName = (r: string) => (isPanelRole(r) ? ROLE_LABELS[r] : r);

  return (
    <section id="trial" className="card" style={{ padding: "16px 18px", display: "flex", flexDirection: "column", gap: "10px" }} aria-label="הארכת ניסיון" data-trial-card={state.kind} dir="rtl">
      <h2 style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "15px", fontWeight: 700, color: "var(--text)" }}><CalendarPlus size={16} /> הארכת ניסיון</h2>
      <p style={{ fontSize: "14px", color: "var(--text-2)" }} data-trial-state="">{stateLine}</p>

      {extensions === "missing" ? <p style={{ fontSize: "13.5px", color: "var(--text-3)" }}>הארכת ניסיון תפעל אחרי ש-SQL 276 ירוץ ב-Supabase.</p>
        : extensions === null ? <p style={{ fontSize: "13.5px", color: "var(--red)" }} data-trial-history-error="">ההארכות הקודמות לא נטענו.</p>
        : extensions.length > 0 && (
          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "6px" }} data-trial-history={extensions.length}>
            {extensions.map((e) => (
              <li key={e.id} style={{ fontSize: "13.5px", color: "var(--text-2)", lineHeight: 1.6 }}>
                הוארך ב-{e.days} ימים, עד {ilDate(e.new_expires)} · {e.by_email} ({roleName(e.by_role)}) · {ilDate(e.created_at)}
                <span style={{ color: "var(--text-3)" }}> · {e.reason}</span>
              </li>
            ))}
          </ul>
        )}

      {msg && <p role={msg.ok ? "status" : "alert"} style={{ fontSize: "14px", color: msg.ok ? "var(--green)" : "var(--red)" }} data-trial-msg={msg.ok ? "ok" : "error"}>{msg.text}</p>}

      {allowed && !open && (
        <button type="button" onClick={() => { setOpen(true); setMsg(null); }} style={ghostBtn} data-trial-open="">הארכת ניסיון</button>
      )}
      {canExtend && state.kind !== "not_trial" && !allowed && extensions !== "missing" && (
        <p style={{ fontSize: "13.5px", color: "var(--text-3)" }} data-trial-once="">כבר הוארך פעם אחת. הארכה נוספת רק אצל סופר-אדמין.</p>
      )}
      {allowed && open && (
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }} data-trial-form="">
          <label style={fieldLabel}>כמה ימים
            <select value={days} onChange={(e) => setDays(Number(e.target.value))} disabled={busy} style={inputStyle} data-trial-days="">
              {TRIAL_DAY_OPTIONS.map((d) => <option key={d} value={d}>{d} ימים</option>)}
            </select>
          </label>
          <label style={fieldLabel}>סיבה (נשמרת ביומן; הוועד לא רואה אותה)
            <textarea value={reason} onChange={(e) => setReason(e.target.value.slice(0, TRIAL_REASON_MAX))} maxLength={TRIAL_REASON_MAX} rows={2} disabled={busy}
              placeholder="למשל: הוועד ביקש עוד שבוע כדי לחבר את הסליקה" style={textareaStyle} data-trial-reason="" />
          </label>
          {preview && <p style={{ fontSize: "14px", color: previewPast ? "var(--red)" : "var(--text)" }} data-trial-preview="">התאריך החדש: {ilDate(preview)}</p>}
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button type="button" onClick={() => void submit()} disabled={busy} style={{ ...solidBtn("var(--blue)"), opacity: busy ? 0.6 : 1 }} data-trial-submit="">
              {busy ? "מאריכים…" : `הארכה ב-${days} ימים`}
            </button>
            <button type="button" onClick={() => setOpen(false)} disabled={busy} style={ghostBtn}>ביטול</button>
          </div>
        </div>
      )}
    </section>
  );
}
