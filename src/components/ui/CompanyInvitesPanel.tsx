"use client";
// bloc MGMT-TRUST (שלב 11; ההחלטה של הבעלים 09/12 19:08: "רק בהזמנה מהפאנל"; bloc החלטות 1231, 1236) — בראש מסך חברות הניהול:
//   • "הזמנת חברת ניהול": שם, איש קשר, טלפון / מייל, תיעוד ותוקף (14 יום כברירת מחדל, עד 60). bloc מחזיר קוד חד-פעמי וקישור —
//     מוצגים פעם אחת בלבד, עם הודעה מוכנה לוואטסאפ / למייל ו"העתקה". הקוד לא נשמר בשום מקום (ב-bloc — רק הטביעה שלו).
//   • פניות: ועד שמבקש שנזמין את החברה שלו, וחברה שהשאירה פרטים בלי קוד. "הזמנה" (ממלאת את הטופס מהפנייה), "יצרנו קשר", "סגירה".
//   • ההזמנות של 60 הימים האחרונים: פתוחה / נוצלה / פג תוקף / בוטלה, ו"ביטול" להזמנה פתוחה.
// viewer רואה ולא פועל (בלי טלפון ומייל — השרת מסתיר). כשל בטעינה — הודעה עם "נסו שוב", לא "אין פניות".
import { useCallback, useEffect, useState } from "react";
import { Modal, Banner, Tag, ghostBtn, solidBtn, fieldLabel, inputStyle, textareaStyle } from "./panelKit";
import {
  INVITE_DAYS, INVITE_MAIL_SUBJECT, INVITE_STATE_LABEL, LEAD_STATUS_LABEL, inviteMessage, inviteState, leadDoneText, leadSourceText,
  mailtoHref, whatsappHref, type Invite, type Lead, type LeadStatus,
} from "@/lib/companyTrust";
import { ilDate } from "@/lib/committee";
import { isMasked } from "@/lib/mask";

export type PanelLead = Lead & { opened_by_name?: string | null };
type Result = { ok: true; data: Record<string, unknown> } | { ok: false; error: string; field?: string };

async function post(body: Record<string, unknown>): Promise<Result> {
  try {
    const r = await fetch("/api/management-companies/invites", {
      method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return { ok: false, error: typeof j.error === "string" ? j.error : "הפעולה נכשלה. נסו שוב.", ...(typeof j.field === "string" ? { field: j.field } : {}) };
    return { ok: true, data: j as Record<string, unknown> };
  } catch {
    return { ok: false, error: "אין חיבור לשרת. בדקו את החיבור ונסו שוב." };
  }
}

const LEAD_TONE: Record<LeadStatus, "wait" | "info" | "ok" | "muted"> = { new: "wait", contacted: "info", invited: "ok", closed: "muted" };
const INVITE_TONE = { open: "info", used: "ok", expired: "muted", revoked: "muted" } as const;
const small: React.CSSProperties = { fontSize: "13.5px", color: "var(--text-2)" };

// ── ההזמנה שנוצרה: הקוד, הקישור וההודעה — פעם אחת ───────────────────────────

export type CreatedInvite = { code: string; url: string; expires_at: string; company_name: string; contact_name: string | null; contact_phone: string | null; contact_email: string | null };

export function InviteResult({ inv, copied, onCopy }: { inv: CreatedInvite; copied: boolean; onCopy: (text: string) => void }) {
  const text = inviteMessage({ companyName: inv.company_name, contactName: inv.contact_name, code: inv.code, url: inv.url, expiresAt: inv.expires_at });
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }} data-invite-result="">
      <Banner tone="ok">ההזמנה נוצרה. הקוד מוצג רק עכשיו: שלחו אותו לחברה לפני שסוגרים.</Banner>
      <div>
        <div style={{ fontSize: "12.5px", color: "var(--text-3)" }}>קוד ההזמנה</div>
        <div dir="ltr" style={{ fontFamily: "var(--mono)", fontSize: "24px", fontWeight: 800, color: "var(--text)", letterSpacing: ".08em", textAlign: "right" }} data-invite-code="">{inv.code}</div>
        <div style={{ fontSize: "13px", color: "var(--text-3)" }}>בתוקף עד {ilDate(inv.expires_at)}, לשימוש אחד</div>
      </div>
      <div>
        <div style={{ fontSize: "12.5px", color: "var(--text-3)" }}>הקישור</div>
        <div dir="ltr" style={{ fontSize: "13px", color: "var(--text-2)", wordBreak: "break-all", textAlign: "right" }} data-invite-url="">{inv.url}</div>
      </div>
      <div style={{ padding: "12px 14px", borderRadius: "16px", border: "1px solid var(--border)", whiteSpace: "pre-line", fontSize: "14px", color: "var(--text)", lineHeight: 1.7 }} data-invite-message="">
        {text}
      </div>
      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
        <a href={whatsappHref(inv.contact_phone, text)} target="_blank" rel="noopener noreferrer" style={{ ...solidBtn("var(--green)"), flex: 1, textDecoration: "none" }} data-invite-whatsapp="">
          שליחה בוואטסאפ
        </a>
        <a href={mailtoHref(inv.contact_email, INVITE_MAIL_SUBJECT, text)} style={{ ...ghostBtn, minHeight: "48px", flex: 1, textDecoration: "none" }} data-invite-mail="">
          שליחה במייל
        </a>
        <button type="button" onClick={() => onCopy(text)} style={{ ...ghostBtn, minHeight: "48px", flex: 1 }} data-invite-copy={copied ? "done" : ""}>
          {copied ? "ההודעה הועתקה" : "העתקת ההודעה"}
        </button>
      </div>
    </div>
  );
}

// ── הטופס ─────────────────────────────────────────────────────────────────────

export type InviteDraft = { company_name: string; contact_name: string; contact_phone: string; contact_email: string; note: string; days: number };
export const draftFromLead = (l: PanelLead | null): InviteDraft => ({
  company_name: l?.company_name ?? "", contact_name: l?.contact_name ?? "",
  // מוסתר לתפקיד (viewer) — לא נכנס לטופס (וממילא viewer לא מזמין)
  contact_phone: l?.contact_phone && !isMasked(l.contact_phone) ? l.contact_phone : "",
  contact_email: l?.contact_email && !isMasked(l.contact_email) ? l.contact_email : "",
  note: l ? `מפנייה: ${leadSourceText(l)}` : "", days: INVITE_DAYS,
});

/** מה חסר בטופס — או null. אותם כללים כמו ב-bloc: שם, וטלפון או מייל. */
export function draftIssue(d: InviteDraft): string | null {
  if (d.company_name.trim().length < 2) return "כתבו את שם החברה.";
  if (!d.contact_phone.trim() && !d.contact_email.trim()) return "צריך טלפון או מייל, כדי לשלוח את ההזמנה.";
  return null;
}

export function draftPayload(d: InviteDraft, leadId: string | null): Record<string, unknown> {
  const t = (s: string) => (s.trim() ? s.trim() : null);
  return {
    action: "create", company_name: d.company_name.trim(), contact_name: t(d.contact_name), contact_phone: t(d.contact_phone),
    contact_email: t(d.contact_email), note: t(d.note), ...(leadId ? { lead_id: leadId } : {}), days: d.days,
  };
}

function InviteModal({ lead, onClose, onCreated }: { lead: PanelLead | null; onClose: () => void; onCreated: () => void }) {
  const [d, setD] = useState<InviteDraft>(() => draftFromLead(lead));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState<CreatedInvite | null>(null);
  const [copied, setCopied] = useState(false);
  const issue = draftIssue(d);
  const set = (k: keyof InviteDraft) => (e: { target: { value: string } }) => { setD((p) => ({ ...p, [k]: k === "days" ? Number(e.target.value) : e.target.value })); setError(""); };

  const submit = async () => {
    if (issue || busy) return;
    setBusy(true); setError("");
    const r = await post(draftPayload(d, lead?.id ?? null));
    setBusy(false);
    if (!r.ok) { setError(r.error); return; }
    if (typeof r.data.code !== "string" || typeof r.data.url !== "string") { setError("bloc לא החזיר קוד. רעננו, ובטלו את ההזמנה אם היא ברשימה."); return; }
    setCreated({
      code: r.data.code, url: r.data.url, expires_at: String(r.data.expires_at ?? ""), company_name: d.company_name.trim(),
      contact_name: d.contact_name.trim() || null, contact_phone: d.contact_phone.trim() || null, contact_email: d.contact_email.trim() || null,
    });
    onCreated();
  };
  const copy = (text: string) => {
    void navigator.clipboard?.writeText(text).then(() => setCopied(true), () => setCopied(false));
  };

  return (
    <Modal title={created ? "ההזמנה נוצרה" : "הזמנת חברת ניהול"} onClose={onClose} busy={busy} width={560}>
      {created ? (
        <>
          <InviteResult inv={created} copied={copied} onCopy={copy} />
          <button type="button" onClick={onClose} style={{ ...ghostBtn, minHeight: "48px" }} data-invite-finish="">סיום</button>
        </>
      ) : (
        <>
          <p style={{ fontSize: "14.5px", color: "var(--text-2)", lineHeight: 1.7 }}>
            החברה תקבל קישור וקוד חד-פעמי. אחרי שהיא נרשמת, הבקשה שלה מגיעה לכאן לאישור עם רשימת הבדיקה.
          </p>
          <label style={fieldLabel}><span>שם החברה</span>
            <input value={d.company_name} onChange={set("company_name")} maxLength={120} style={inputStyle} data-invite-field="company_name" /></label>
          <label style={fieldLabel}><span>איש קשר (לא חובה)</span>
            <input value={d.contact_name} onChange={set("contact_name")} maxLength={80} style={inputStyle} data-invite-field="contact_name" /></label>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "12px" }}>
            <label style={fieldLabel}><span>טלפון</span>
              <input value={d.contact_phone} onChange={set("contact_phone")} maxLength={30} dir="ltr" inputMode="tel" style={{ ...inputStyle, textAlign: "right" }} data-invite-field="contact_phone" /></label>
            <label style={fieldLabel}><span>מייל</span>
              <input value={d.contact_email} onChange={set("contact_email")} maxLength={200} dir="ltr" inputMode="email" style={{ ...inputStyle, textAlign: "right" }} data-invite-field="contact_email" /></label>
          </div>
          <label style={fieldLabel}><span>בתוקף</span>
            <select value={d.days} onChange={set("days")} style={inputStyle} data-invite-field="days">
              {[7, 14, 30, 60].map((n) => <option key={n} value={n}>{n} ימים</option>)}
            </select></label>
          <label style={fieldLabel}><span>תיעוד פנימי (לא נשלח לחברה)</span>
            <textarea value={d.note} onChange={set("note")} maxLength={500} style={{ ...textareaStyle, minHeight: "72px" }} data-invite-field="note" /></label>
          {issue && (d.company_name || d.contact_phone || d.contact_email) && <p style={{ fontSize: "13px", color: "var(--text-3)" }} data-invite-issue="">{issue}</p>}
          {error && <Banner tone="error">{error}</Banner>}
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <button type="button" onClick={onClose} disabled={busy} style={{ ...ghostBtn, flex: 1, minHeight: "48px" }}>סגירה</button>
            <button type="button" onClick={submit} disabled={!!issue || busy} data-invite-submit=""
              style={{ ...solidBtn("var(--blue)"), flex: 2, opacity: !issue && !busy ? 1 : 0.5 }}>
              {busy ? "יוצרים…" : "יצירת הזמנה"}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}

function CloseLeadModal({ lead, onClose, onDone }: { lead: PanelLead; onClose: () => void; onDone: (text: string) => void }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async () => {
    setBusy(true); setError("");
    const r = await post({ action: "lead", lead_id: lead.id, status: "closed", ...(note.trim() ? { status_note: note.trim() } : {}) });
    setBusy(false);
    if (!r.ok) { setError(r.error); return; }
    onDone(leadDoneText("closed"));
  };
  return (
    <Modal title="סגירת הפנייה" onClose={onClose} busy={busy}>
      <p style={{ fontSize: "14.5px", color: "var(--text-2)", lineHeight: 1.7 }}>
        {lead.company_name}. הפנייה תישאר ברשימה עם הסיבה. מי שפנה לא מקבל הודעה.
      </p>
      <label style={fieldLabel}><span>למה נסגרה (פנימי, לא חובה)</span>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} style={{ ...textareaStyle, minHeight: "72px" }} data-lead-close-note=""
          placeholder="למשל: החברה לא רשומה ברשם, או שהבניין עבר לחברה אחרת" /></label>
      {error && <Banner tone="error">{error}</Banner>}
      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
        <button type="button" onClick={onClose} disabled={busy} style={{ ...ghostBtn, flex: 1, minHeight: "48px" }}>ביטול</button>
        <button type="button" onClick={submit} disabled={busy} data-lead-close-submit="" style={{ ...solidBtn("var(--text-3)"), flex: 2 }}>
          {busy ? "שולחים…" : "סגירת הפנייה"}
        </button>
      </div>
    </Modal>
  );
}

// ── הרשימה (בלי state — נבדקת ברינדור לשרת) ─────────────────────────────────

export function CompanyInvitesView({ leads, invites, canDecide, canInvite, error, done, busyId, now = new Date(), onRetry, onInvite, onContacted, onClose, onRevoke }: {
  leads: PanelLead[]; invites: Invite[]; canDecide: boolean; error: string; done: string; busyId: string | null; now?: Date
  /** bloc ENTRY-1: הזמנה חדשה — סופר-אדמין בלבד (management.invite). */
  canInvite: boolean
  onRetry: () => void; onInvite: (lead: PanelLead | null) => void; onContacted: (lead: PanelLead) => void; onClose: (lead: PanelLead) => void; onRevoke: (inv: Invite) => void
}) {
  const fresh = leads.filter((l) => l.status === "new").length;
  const openInvites = invites.filter((i) => inviteState(i, now) === "open").length;
  return (
    <section id="invites" className="card" style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "12px" }} aria-label="הזמנות ופניות" data-company-invites={fresh}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
        <div>
          <h2 style={{ fontSize: "16px", fontWeight: 700, color: "var(--text)" }}>הזמנות ופניות</h2>
          <p style={{ fontSize: "13px", color: "var(--text-3)", marginTop: "2px", display: "flex", gap: "10px", flexWrap: "wrap" }}>
            {fresh > 0 && <span style={{ color: "var(--yellow)", fontWeight: 700 }} data-leads-new={fresh}>{fresh === 1 ? "פנייה חדשה אחת" : `${fresh} פניות חדשות`}</span>}
            <span>{openInvites === 1 ? "הזמנה פתוחה אחת" : `${openInvites} הזמנות פתוחות`}</span>
          </p>
        </div>
        {canInvite && (
          <button type="button" onClick={() => onInvite(null)} style={{ ...solidBtn("var(--blue)"), minHeight: "44px" }} data-invite-new="">הזמנת חברת ניהול</button>
        )}
      </div>
      <p style={{ fontSize: "13.5px", color: "var(--text-3)", lineHeight: 1.6 }}>
        חברת ניהול נפתחת ב-bloc רק עם קוד הזמנה. ועד יכול לבקש שנזמין את החברה שלו, וחברה בלי קוד יכולה להשאיר פרטים.
      </p>
      {canDecide && !canInvite && (
        <p style={{ fontSize: "13.5px", color: "var(--text-2)", lineHeight: 1.6 }} data-invite-superadmin-only="">
          הזמנה חדשה נשלחת רק מסופר-אדמין. כאן מטפלים בפניות ומבטלים הזמנות פתוחות.
        </p>
      )}
      {done && <Banner tone="ok">{done}</Banner>}
      {error && <Banner tone="error" action={<button type="button" onClick={onRetry} style={ghostBtn}>נסו שוב</button>}>{error}</Banner>}

      {!error && (
        <>
          <h3 style={{ fontSize: "14.5px", fontWeight: 700, color: "var(--text)", marginTop: "4px" }}>פניות</h3>
          {leads.length === 0 ? <p style={small} data-leads-empty="">אין פניות.</p> : leads.map((l) => {
            const open = l.status === "new" || l.status === "contacted";
            return (
              <div key={l.id} data-lead-row={l.status} style={{ borderTop: "1px solid var(--border)", paddingTop: "12px", display: "flex", flexDirection: "column", gap: "5px" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
                  <span style={{ fontSize: "15px", fontWeight: 700, color: "var(--text)" }}>{l.company_name}</span>
                  <Tag tone={LEAD_TONE[l.status] ?? "muted"}>{LEAD_STATUS_LABEL[l.status] ?? l.status}</Tag>
                </div>
                <div style={small} data-lead-source="">
                  {leadSourceText(l)}{l.opened_by_name ? ` · ${l.opened_by_name}` : ""} · {ilDate(l.created_at)}
                </div>
                {(l.contact_name || l.contact_phone || l.contact_email) && (
                  <div style={{ fontSize: "14px", color: "var(--text)", display: "flex", gap: "4px 12px", flexWrap: "wrap" }} data-lead-contact="">
                    {l.contact_name && <span>{l.contact_name}</span>}
                    {l.contact_phone && <bdi dir="ltr">{l.contact_phone}</bdi>}
                    {l.contact_email && <bdi dir="ltr">{l.contact_email}</bdi>}
                  </div>
                )}
                {l.note && <p style={{ fontSize: "13.5px", color: "var(--text-2)", whiteSpace: "pre-line" }}>{l.note}</p>}
                {!open && (l.status_note || l.status_by) && (
                  <div style={{ fontSize: "13px", color: "var(--text-3)" }} data-lead-status-note="">
                    {l.status_note ?? ""}{l.status_note && l.status_by ? " · " : ""}{l.status_by ? <bdi>{l.status_by}</bdi> : null}
                  </div>
                )}
                {open && canDecide && (
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    {canInvite && (
                      <button type="button" onClick={() => onInvite(l)} disabled={busyId === l.id} style={{ ...solidBtn("var(--blue)"), minHeight: "44px", flex: 2 }} data-lead-invite={l.id}>הזמנה</button>
                    )}
                    {l.status === "new" && (
                      <button type="button" onClick={() => onContacted(l)} disabled={busyId === l.id} style={{ ...ghostBtn, flex: 1, whiteSpace: "nowrap" }} data-lead-contacted={l.id}>יצרנו קשר</button>
                    )}
                    <button type="button" onClick={() => onClose(l)} disabled={busyId === l.id} style={{ ...ghostBtn, flex: 1, whiteSpace: "nowrap" }} data-lead-close={l.id}>סגירה</button>
                  </div>
                )}
              </div>
            );
          })}

          <h3 style={{ fontSize: "14.5px", fontWeight: 700, color: "var(--text)", marginTop: "8px" }}>הזמנות</h3>
          {invites.length === 0 ? <p style={small} data-invites-empty="">אין הזמנות מ-60 הימים האחרונים.</p> : invites.map((i) => {
            const st = inviteState(i, now);
            return (
              <div key={i.id} data-invite-row={st} style={{ borderTop: "1px solid var(--border)", paddingTop: "12px", display: "flex", flexDirection: "column", gap: "5px" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
                  <span style={{ fontSize: "15px", fontWeight: 700, color: "var(--text)" }}>{i.company_name}</span>
                  <Tag tone={INVITE_TONE[st]}>{INVITE_STATE_LABEL[st]}</Tag>
                </div>
                <div style={small} data-invite-when="">
                  נוצרה {ilDate(i.created_at)}{i.created_by_email ? <> ע״י <bdi>{i.created_by_email}</bdi></> : null}
                  {st === "open" ? ` · בתוקף עד ${ilDate(i.expires_at)}` : st === "used" ? ` · נוצלה ${ilDate(i.used_at)}` : st === "revoked" ? ` · בוטלה ${ilDate(i.revoked_at)}` : ` · פגה ${ilDate(i.expires_at)}`}
                </div>
                {(i.contact_name || i.contact_phone || i.contact_email) && (
                  <div style={{ fontSize: "14px", color: "var(--text)", display: "flex", gap: "4px 12px", flexWrap: "wrap" }}>
                    {i.contact_name && <span>{i.contact_name}</span>}
                    {i.contact_phone && <bdi dir="ltr">{i.contact_phone}</bdi>}
                    {i.contact_email && <bdi dir="ltr">{i.contact_email}</bdi>}
                  </div>
                )}
                {st === "open" && canDecide && (
                  <div>
                    <button type="button" onClick={() => onRevoke(i)} disabled={busyId === i.id} style={{ ...ghostBtn, color: "var(--red)", borderColor: "var(--red-line)" }} data-invite-revoke={i.id}>
                      {busyId === i.id ? "מבטלים…" : "ביטול ההזמנה"}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </>
      )}
    </section>
  );
}

export default function CompanyInvitesPanel() {
  const [leads, setLeads] = useState<PanelLead[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [canDecide, setCanDecide] = useState(false);
  const [canInvite, setCanInvite] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [inviting, setInviting] = useState<{ lead: PanelLead | null } | null>(null);
  const [closing, setClosing] = useState<PanelLead | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const r = await fetch("/api/management-companies/invites", { credentials: "include" });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setError(typeof j.error === "string" ? j.error : "הפניות וההזמנות לא נטענו."); return; }
      setLeads(Array.isArray(j.leads) ? j.leads : []);
      setInvites(Array.isArray(j.invites) ? j.invites : []);
      setCanDecide(!!j.canDecide);
      setCanInvite(!!j.canInvite);
    } catch {
      setError("אין חיבור לשרת. בדקו את החיבור ונסו שוב.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const act = async (id: string, body: Record<string, unknown>, text: string) => {
    setBusyId(id); setDone(""); setError("");
    const r = await post(body);
    setBusyId(null);
    if (!r.ok) { setError(r.error); return; }
    setDone(text); load();
  };

  if (loading && !leads.length && !invites.length && !error) return null;
  return (
    <>
      <CompanyInvitesView leads={leads} invites={invites} canDecide={canDecide} canInvite={canInvite} error={error} done={done} busyId={busyId} onRetry={load}
        onInvite={(lead) => { setDone(""); setInviting({ lead }); }}
        onContacted={(l) => void act(l.id, { action: "lead", lead_id: l.id, status: "contacted" }, leadDoneText("contacted"))}
        onClose={(l) => { setDone(""); setClosing(l); }}
        onRevoke={(i) => void act(i.id, { action: "revoke", invite_id: i.id }, `ההזמנה של ${i.company_name} בוטלה. הקוד כבר לא יעבוד.`)} />
      {inviting && <InviteModal lead={inviting.lead} onClose={() => setInviting(null)} onCreated={load} />}
      {closing && <CloseLeadModal lead={closing} onClose={() => setClosing(null)} onDone={(text) => { setClosing(null); setDone(text); load(); }} />}
    </>
  );
}
