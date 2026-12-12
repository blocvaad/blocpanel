"use client";
// InviteManager — הזמנת איש צוות בקישור חד-פעמי (bloc PANEL-OPS-1, החלטה 918; במקום "הוסף מנהל" עם סיסמה שהסופר-אדמין בוחר).
// שם, מייל ותפקיד (מנהל / תמיכה / צפייה) → קוד אישור (step-up) → קישור של 72 שעות: נשלח במייל ומוצג כאן פעם אחת להעתקה.
// מתחת — ההזמנות האחרונות ומצבן, וביטול של הזמנה פתוחה. סופר-אדמין לא מוזמן בקישור: מקדמים איש צוות קיים ברשימה.
import { useCallback, useEffect, useState } from "react";
import { Copy, Send } from "@/components/icons";
import { stepUpFetch, actionErrorText } from "@/lib/stepUpClient";
import { ROLE_LABELS, isPanelRole } from "@/lib/permissions";
import { Banner, ghostBtn, solidBtn, inputStyle, fieldLabel } from "@/components/ui/panelKit";

type Invite = { id: string; email: string; full_name: string; role: string; state: "open" | "expired" | "accepted" | "revoked"; expires_at: string; created_by_email: string; created_at: string };
const STATE_LABEL: Record<Invite["state"], string> = { open: "ממתינה", expired: "פג תוקף", accepted: "התקבלה", revoked: "בוטלה" };
const when = (iso: string) => new Date(iso).toLocaleString("he-IL", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jerusalem" });

/** מה כל תפקיד מאפשר — מוצג מתחת לבחירה. סופר-אדמין לא מוזמן בקישור (מקדמים איש צוות קיים). */
export const INVITE_ROLE_HINT: Record<string, string> = {
  support: "תמיכה: חיפוש, פרטי קשר, מצב החשבון, הערות צוות והארכת ניסיון, וקריאה של השאר. בלי פעולות כסף, חסימות, אישורים ותפקידים.",
  admin: "מנהל: פעולות תפעול (בניינים, דיירים, אישור חברות, אימות ספקים, הודעות ודיווחים). בלי מנויים וחיוב, ובלי שינוי תפקידים.",
  viewer: "צפייה: קריאה בלבד, ופרטי קשר מוסתרים.",
};

export default function InviteManager() {
  const [invites, setInvites] = useState<Invite[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [form, setForm] = useState({ full_name: "", email: "", role: "support" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [link, setLink] = useState<{ url: string; emailed: boolean; until: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const r = await fetch("/api/settings/invites", { credentials: "include", cache: "no-store" });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setLoadError(typeof j.error === "string" ? j.error : "ההזמנות לא נטענו."); return; }
      setInvites(Array.isArray(j.invites) ? j.invites : []);
    } catch { setLoadError("אין חיבור לשרת."); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setMsg(null); setLink(null); setCopied(false);
    try {
      const r = await stepUpFetch("/api/settings/invites", {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form),
      }, { what: `הזמנה לפאנל: ${form.full_name || form.email}` });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setMsg({ ok: false, text: actionErrorText(j, "ההזמנה לא נשמרה. נסו שוב.") }); return; }
      setLink({ url: j.link, emailed: !!j.emailed, until: j.expires_at });
      setForm({ full_name: "", email: "", role: "support" });
      await load();
    } catch { setMsg({ ok: false, text: "אין חיבור לשרת. ההזמנה לא נשלחה." }); }
    finally { setBusy(false); }
  }

  async function revoke(id: string) {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch("/api/settings/invites", { method: "DELETE", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
      const j = await r.json().catch(() => ({}));
      setMsg(r.ok ? { ok: true, text: "ההזמנה בוטלה. הקישור כבר לא עובד." } : { ok: false, text: typeof j.error === "string" ? j.error : "הביטול נכשל." });
      await load();
    } catch { setMsg({ ok: false, text: "אין חיבור לשרת." }); }
    finally { setBusy(false); }
  }

  async function copy() {
    if (!link) return;
    try { await navigator.clipboard.writeText(link.url); setCopied(true); } catch { setCopied(false); }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }} dir="rtl" data-invite-manager="">
      <form onSubmit={create} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "10px" }}>
          <label style={fieldLabel}>שם מלא<input value={form.full_name} onChange={(e) => setForm((p) => ({ ...p, full_name: e.target.value }))} required maxLength={120} style={inputStyle} data-invite-name="" /></label>
          <label style={fieldLabel}>מייל<input type="email" dir="ltr" value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} required maxLength={200} style={inputStyle} data-invite-email="" /></label>
          <label style={fieldLabel}>תפקיד
            <select value={form.role} onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))} style={inputStyle} data-invite-role="">
              <option value="support">תמיכה</option>
              <option value="admin">מנהל</option>
              <option value="viewer">צפייה</option>
            </select>
          </label>
        </div>
        {/* מה התפקיד מאפשר, בשורה מתחת (בטלפון השם המלא של האפשרות נחתך בתוך הבחירה) */}
        <p style={{ fontSize: "13.5px", color: "var(--text-3)", lineHeight: 1.6 }} data-invite-role-hint={form.role}>{INVITE_ROLE_HINT[form.role] ?? ""}</p>
        <button type="submit" disabled={busy} style={{ ...solidBtn("var(--blue)"), alignSelf: "flex-start", opacity: busy ? 0.6 : 1 }} data-invite-send="">
          <Send size={15} /> {busy ? "שולחים…" : "שליחת הזמנה"}
        </button>
      </form>

      {msg && <Banner tone={msg.ok ? "ok" : "error"}>{msg.text}</Banner>}
      {link && (
        <div className="card" style={{ padding: "14px", display: "flex", flexDirection: "column", gap: "8px" }} data-invite-link="">
          <p style={{ fontSize: "14px", color: "var(--text)" }}>
            {link.emailed ? "ההזמנה נשלחה במייל." : "המייל לא נשלח, אז העבירו את הקישור בעצמכם."} הקישור תקף עד {when(link.until)} ומשמש פעם אחת. הוא מוצג רק עכשיו.
          </p>
          <code dir="ltr" style={{ fontSize: "12.5px", wordBreak: "break-all", background: "var(--surface)", padding: "8px 10px", borderRadius: "12px" }}>{link.url}</code>
          <button type="button" onClick={() => void copy()} style={{ ...ghostBtn, alignSelf: "flex-start" }} data-invite-copy=""><Copy size={14} /> {copied ? "הועתק" : "העתקת הקישור"}</button>
        </div>
      )}

      {loadError && <Banner tone="error">{loadError}</Banner>}
      {invites === null && !loadError && <p style={{ fontSize: "14px", color: "var(--text-3)" }} data-invite-list-state="loading">טוען את ההזמנות…</p>}
      {invites && invites.length === 0 && <p style={{ fontSize: "14px", color: "var(--text-3)" }} data-invite-list-state="empty">עוד לא נשלחו הזמנות.</p>}
      {invites && invites.length > 0 && (
        <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "6px" }} data-invite-list={invites.length}>
          {invites.map((i) => (
            <li key={i.id} style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", padding: "8px 0", borderBottom: "1px solid var(--border)" }} data-invite-row={i.state}>
              <span style={{ flex: "1 1 200px", fontSize: "14px", color: "var(--text)" }}>
                {i.full_name} <span dir="ltr" style={{ color: "var(--text-3)" }}>{i.email}</span>
                <span style={{ display: "block", fontSize: "12.5px", color: "var(--text-3)" }}>
                  {isPanelRole(i.role) ? ROLE_LABELS[i.role] : i.role} · {STATE_LABEL[i.state]} · נשלחה {when(i.created_at)}{i.state === "open" ? ` · תקפה עד ${when(i.expires_at)}` : ""}
                </span>
              </span>
              {i.state === "open" && <button type="button" onClick={() => void revoke(i.id)} disabled={busy} style={{ ...ghostBtn, color: "var(--red)" }} data-invite-revoke="">ביטול</button>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
