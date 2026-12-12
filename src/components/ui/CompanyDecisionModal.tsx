"use client";
// ההחלטה על חברת ניהול (bloc REG-2): אישור / דחייה / השעיה / ביטול השעיה. החלון אומר מה יקרה, מבקש סיבה לחברה
// בדחייה ובהשעיה (נשלחת לבעלים), ותיעוד פנימי (לא נשלח). הבקשה הולכת ל-/api/management-companies (→ bloc), על
// המצב והפרטים שעל המסך. השתנו בינתיים, או שלא ידוע אם ההחלטה נשמרה — השגיאה בחלון, וכפתור לרענון הרשימה.
// bloc MGMT-TRUST (1235): אישור — עם רשימת הבדיקה (ארבע חובה; הכפתור סגור עד שכולן מסומנות). bloc מאשר ורושם את האימות לשנה;
// אימות שלא נשמר אחרי אישור — נאמר בהודעה (verify), והכרטיס מציע "אימות" שוב.
// bloc ENTRY-2 (החלטה 1287; הבעלים 10/12 21:03): exception — אישור חריג של חברה בלי כל המסמכים שחובה (סופר-אדמין): מה חסר, למה מאשרים
// בכל זאת (10 תווים לפחות, ביומן), "בטוח/ה?" מסומן, ורשימת הבדיקה כרגיל. ואז "שליחת קוד למייל" → הקוד → "אישור החברה"
// (/api/management-companies/exception). בלי קוד נכון — שום דבר לא נשלח ל-bloc.
import { useState } from "react";
import { Modal, Banner, ghostBtn, solidBtn, fieldLabel, textareaStyle } from "./panelKit";
import LiveSubscriptionDialog, { parseLiveConflict, type LiveSubscriptionConflict } from "./LiveSubscriptionDialog";
import { VerificationChecklist, useChecklist } from "./CompanyVerification";
import { approveVerifyNote } from "@/lib/companyTrust";
import type { StopTaskResult } from "@/lib/billing";
import {
  DECISION_COPY, REASON_MAX, decisionPayload, deliveryOf, editedAfterSend, needsReason, offersRefresh, reasonIssue,
  type Company, type CompanyAction, type Delivery,
} from "@/lib/companies";

export type DecisionDone = { action: CompanyAction } & Delivery & { stop_task?: StopTaskResult; verify?: { ok: boolean; text: string } | null };

type Result = { ok: true; data: Record<string, unknown> } | { ok: false; error: string; code?: string; status?: number; body?: unknown };

export async function patchCompany(body: Record<string, unknown>): Promise<Result> {
  try {
    const r = await fetch("/api/management-companies", {
      method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      // בלי תשובה מסודרת (502–504 של השער): ייתכן שההחלטה נשמרה — כמו TIMEOUT.
      const code = typeof j.code === "string" ? j.code : r.status >= 502 && r.status <= 504 ? "TIMEOUT" : undefined;
      const fallback = code === "TIMEOUT" ? "לא התקבלה תשובה. ייתכן שההחלטה נשמרה — רעננו לפני שמנסים שוב." : "ההחלטה נכשלה. נסו שוב.";
      return { ok: false, error: typeof j.error === "string" ? j.error : fallback, code, ...(code === "LIVE_SUBSCRIPTION" ? { status: r.status, body: j } : {}) };
    }
    return { ok: true, data: j as Record<string, unknown> };
  } catch {
    return { ok: false, error: "אין חיבור לשרת. בדקו את החיבור, רעננו ונסו שוב.", code: "NETWORK" };
  }
}

/** ENTRY-2: האישור החריג — שליחת הקוד, ואז האישור עם הקוד. */
async function postException(body: Record<string, unknown>): Promise<Result> {
  try {
    const r = await fetch("/api/management-companies/exception", {
      method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const code = typeof j.code === "string" ? j.code : r.status >= 502 && r.status <= 504 ? "TIMEOUT" : undefined;
      return { ok: false, error: typeof j.error === "string" ? j.error : "הפעולה נכשלה. נסו שוב.", code };
    }
    return { ok: true, data: j as Record<string, unknown> };
  } catch {
    return { ok: false, error: "אין חיבור לשרת. בדקו את החיבור, רעננו ונסו שוב.", code: "NETWORK" };
  }
}
const EXCEPTION_MIN = 10;

export default function CompanyDecisionModal({ company, action, exception, onClose, onDone, onStale }: {
  company: Company; action: CompanyAction
  /** ENTRY-2: אישור חריג — מה חסר מהמסמכים שחובה. */
  exception?: { missing: string[] } | null
  onClose: () => void
  onDone: (d: DecisionDone) => void
  /** מה שעל המסך כבר לא המצב: סוגרים ומרעננים. */
  onStale: () => void
}) {
  const copy = DECISION_COPY[action];
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; stale: boolean } | null>(null);
  // BILL-1b: השעיה של חברה עם מנוי חי — 409 → דיאלוג; אישור → אותה בקשה עם confirm_live_subscription:true.
  const [live, setLive] = useState<{ conflict: LiveSubscriptionConflict; busy: boolean; error: string | null } | null>(null);
  const issue = reasonIssue(action, reason);
  const list = useChecklist();
  const approve = action === "approve";
  // ENTRY-2: אישור חריג
  const ex = approve && exception ? exception : null;
  const [why, setWhy] = useState("");
  const [sure, setSure] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const whyOk = [...why.trim()].length >= EXCEPTION_MIN;
  const ready = !issue && !busy && (!approve || list.ready) && (!ex || (whyOk && sure && (sentTo === null || /^\d{6}$/.test(code))));
  const payload = () => decisionPayload(company, action, { reason, note, ...(approve ? { verification: list.payload(note) } : {}) });
  const name = company.name?.trim() || "החברה";
  const edited = company.status === "pending_approval" && editedAfterSend(company);

  const submit = async () => {
    if (ex) return void submitException();
    setBusy(true); setError(null);
    const r = await patchCompany(payload());
    setBusy(false);
    if (!r.ok) {
      const conflict = parseLiveConflict(r.status ?? 0, r.body);
      if (conflict) { setLive({ conflict, busy: false, error: null }); return; }
      setError({ text: r.error, stale: offersRefresh(r.code) }); return;
    }
    onDone({ action, ...deliveryOf(r.data), stop_task: stopTaskOf(r.data), verify: approve ? approveVerifyNote(r.data) : null });
  };

  // ENTRY-2: שלב 1 — קוד למייל (קשור לחברה); שלב 2 — האישור עם הקוד, הסיבה ורשימת הבדיקה.
  const submitException = async () => {
    setBusy(true); setError(null);
    if (sentTo === null) {
      const r = await postException({ action: "send", id: company.id });
      setBusy(false);
      if (!r.ok) { setError({ text: r.error, stale: r.code === "not_open" || r.code === "not_needed" || r.code === "not_found" }); return; }
      setSentTo(typeof r.data.sent_to === "string" ? r.data.sent_to : "המייל שלך");
      return;
    }
    const p = payload();
    const r = await postException({
      action: "approve", id: company.id, code, reason: why.trim(), expected_status: p.expected_status, seen_details_at: p.seen_details_at ?? null,
      ...(p.note ? { note: p.note } : {}), verification: p.verification,
    });
    setBusy(false);
    if (!r.ok) {
      // קוד שגוי / פג — אפשר לנסות שוב או לשלוח קוד חדש; השתנה בינתיים / לא ידוע — רענון
      if (r.code === "none" || r.code === "expired" || r.code === "used" || r.code === "too_many_tries") { setSentTo(null); setCode(""); }
      setError({ text: r.error, stale: offersRefresh(r.code) }); return;
    }
    onDone({ action, ...deliveryOf(r.data), verify: approveVerifyNote(r.data) });
  };

  const confirmLive = async () => {
    if (!live || live.busy) return;
    setLive({ ...live, busy: true, error: null });
    const r = await patchCompany({ ...payload(), confirm_live_subscription: true });
    if (!r.ok) {
      // ייתכן שההחלטה נשמרה (TIMEOUT / NETWORK): הדיאלוג אומר זאת, וכפתור הרענון שבחלון הראשי זמין אחרי סגירה.
      setLive((d) => d && { ...d, busy: false, error: r.error });
      if (offersRefresh(r.code)) setError({ text: r.error, stale: true });
      return;
    }
    setLive(null);
    onDone({ action, ...deliveryOf(r.data), stop_task: stopTaskOf(r.data) });
  };

  return (<>
    {live && <LiveSubscriptionDialog owner="company" conflict={live.conflict} busy={live.busy} error={live.error} onConfirm={() => void confirmLive()} onCancel={() => setLive(null)} />}
    <Modal title={ex ? "אישור חריג בלי כל המסמכים" : copy.title} onClose={onClose} busy={busy}>
      <div data-decision-what="">
        <div style={{ fontSize: "16px", fontWeight: 700, color: "var(--text)" }}>{name}</div>
        <p style={{ fontSize: "14.5px", color: "var(--text-2)", lineHeight: 1.7, marginTop: "4px" }}>{copy.consequence}</p>
      </div>
      {edited && action === "approve" && (
        <Banner tone="warn">הבעלים עדכן את הבקשה אחרי שנשלחה. ודאו שעברתם על הפרטים העדכניים לפני האישור.</Banner>
      )}
      {ex && (
        <div data-exception="" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <Banner tone="warn">חסר: {ex.missing.join(", ") || "לא ידוע"}. החברה תיפתח בלי המסמכים האלה, והסיבה נרשמת ביומן של bloc ושל הפאנל.</Banner>
          <label style={fieldLabel}>
            <span>למה מאשרים בלי כל המסמכים (לא נשלח לחברה)</span>
            <textarea value={why} onChange={(e) => setWhy(e.target.value)} maxLength={500} style={{ ...textareaStyle, minHeight: "72px" }} data-exception-reason=""
              disabled={busy || sentTo !== null} placeholder="למשל: הבעלים הציג את המקור בפגישה, והסריקה תגיע מחר." />
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: "10px", minHeight: "44px", fontSize: "14.5px", color: "var(--text)", cursor: "pointer" }}>
            <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} disabled={busy || sentTo !== null} data-exception-sure=""
              style={{ width: "20px", height: "20px" }} />
            בטוח/ה: לאשר את {name} בלי כל המסמכים שחובה
          </label>
          {sentTo !== null && (
            <label style={fieldLabel} data-exception-code-step="">
              <span>הקוד שנשלח אל <bdi>{sentTo}</bdi> (תקף 10 דקות, לחברה הזו בלבד)</span>
              <input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" dir="ltr"
                style={{ ...textareaStyle, minHeight: "48px", fontSize: "20px", letterSpacing: "6px", textAlign: "center" }} data-exception-code="" aria-label="הקוד מהמייל" />
            </label>
          )}
        </div>
      )}
      {approve && (
        <VerificationChecklist checks={list.checks} onToggle={list.toggle} registryName={list.registryName} onRegistryName={list.setRegistryName} disabled={busy} />
      )}
      {needsReason(action) && (
        <label style={fieldLabel}>
          <span>הסיבה לחברה (נשלחת לבעלים במייל ובהודעה)</span>
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={REASON_MAX} style={textareaStyle} data-decision-reason=""
            placeholder={action === "reject" ? "למשל: מספר העסק לא נמצא ברשם החברות. בדקו את המספר והגישו שוב." : "למשל: חוב פתוח של שלושה חודשים במסלול החברה."} />
          {reason.trim().length > 0 && issue && <span style={{ fontSize: "13px", color: "var(--yellow)" }} data-decision-issue="">{issue}</span>}
        </label>
      )}
      <label style={fieldLabel}>
        <span>תיעוד פנימי: מה נבדק (לא נשלח לחברה)</span>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} style={{ ...textareaStyle, minHeight: "72px" }} data-decision-note=""
          placeholder="למשל: ח.פ. אומת ברשם החברות, דיברנו עם הבעלים בטלפון" />
      </label>
      {error && (
        <Banner tone="error" action={error.stale ? <button type="button" onClick={onStale} style={ghostBtn} data-decision-refresh="">רענון הרשימה</button> : undefined}>
          {error.text}
        </Banner>
      )}
      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
        <button type="button" onClick={onClose} disabled={busy} style={{ ...ghostBtn, flex: 1, minHeight: "48px" }}>סגירה</button>
        <button type="button" onClick={submit} disabled={!ready} data-decision-submit={action}
          style={{ ...solidBtn(copy.tone === "danger" ? "var(--red)" : "var(--blue)"), flex: 2, opacity: ready ? 1 : 0.5 }}>
          {busy ? "שולחים…" : ex ? (sentTo === null ? "שליחת קוד למייל" : "אישור החברה") : copy.submit}
        </button>
      </div>
    </Modal>
  </>);
}

function stopTaskOf(data: Record<string, unknown>): StopTaskResult | undefined {
  const v = data.stop_task;
  return v === "opened" || v === "already" || v === "none" || v === "failed" ? v : undefined;
}
