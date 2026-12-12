"use client";
// StaffNotes — הערות צוות על בניין, אדם, חברת ניהול וספק (bloc PANEL-OPS-1, החלטה 922). פנימי: לקוח לא רואה.
// collapsible — בכרטיס ברשימה (ספק): כפתור "הערות צוות", והן נטענות רק כשפותחים. כשל — נאמר (לא "אין הערות").
// מחיקה — מי שכתב או מנהל; שואלים פעם אחת ("למחוק?") לפני.
import { useCallback, useEffect, useState } from "react";
import { MessageSquareText } from "@/components/icons";
import { NOTE_MAX, type NoteEntity } from "@/lib/staffNotes";
import { ghostBtn, solidBtn, textareaStyle } from "@/components/ui/panelKit";

type Note = { id: string; body: string; author_email: string; created_at: string; mine: boolean; can_delete: boolean };
type Load = { state: "idle" | "loading" | "ok" | "error" | "missing"; notes: Note[]; error?: string };

const when = (iso: string) => new Date(iso).toLocaleString("he-IL", { day: "numeric", month: "numeric", year: "2-digit", hour: "2-digit", minute: "2-digit" });

export default function StaffNotes({ entity, id, collapsible = false }: { entity: NoteEntity; id: string; collapsible?: boolean }) {
  const [open, setOpen] = useState(!collapsible);
  const [load, setLoad] = useState<Load>({ state: "idle", notes: [] });
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoad((l) => ({ ...l, state: "loading" }));
    try {
      const r = await fetch(`/api/staff-notes?entity=${entity}&id=${encodeURIComponent(id)}`, { credentials: "include", cache: "no-store" });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setLoad({ state: "error", notes: [], error: typeof j.error === "string" ? j.error : "ההערות לא נטענו. נסו שוב." }); return; }
      setLoad({ state: j.missing ? "missing" : "ok", notes: Array.isArray(j.notes) ? j.notes : [] });
    } catch {
      setLoad({ state: "error", notes: [], error: "אין חיבור לשרת. בדקו את החיבור ונסו שוב." });
    }
  }, [entity, id]);

  useEffect(() => { if (open && load.state === "idle") void refresh(); }, [open, load.state, refresh]);

  async function add() {
    const body = draft.trim();
    if (!body || busy) return;
    setBusy(true); setMsg(null);
    try {
      const r = await fetch("/api/staff-notes", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entity_type: entity, entity_id: id, body }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setMsg({ ok: false, text: typeof j.error === "string" ? j.error : "ההערה לא נשמרה. נסו שוב." }); return; }
      setDraft("");
      setLoad((l) => ({ state: "ok", notes: [j.note as Note, ...l.notes] }));
      setMsg({ ok: true, text: "ההערה נשמרה." });
    } catch {
      setMsg({ ok: false, text: "אין חיבור לשרת. ההערה לא נשמרה." });
    } finally { setBusy(false); }
  }

  async function remove(noteId: string) {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch("/api/staff-notes", { method: "DELETE", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: noteId }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setMsg({ ok: false, text: typeof j.error === "string" ? j.error : "המחיקה לא נשמרה. נסו שוב." }); return; }
      setLoad((l) => ({ ...l, notes: l.notes.filter((n) => n.id !== noteId) }));
      setMsg({ ok: true, text: "ההערה נמחקה." });
    } catch {
      setMsg({ ok: false, text: "אין חיבור לשרת. ההערה לא נמחקה." });
    } finally { setBusy(false); setConfirming(null); }
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} style={ghostBtn} data-staff-notes-open={entity}>
        <MessageSquareText size={15} /> הערות צוות
      </button>
    );
  }

  return (
    <section className="card" style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "10px" }} aria-label="הערות צוות" data-staff-notes={entity} dir="rtl">
      <div>
        <h2 style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "15px", fontWeight: 700, color: "var(--text)" }}><MessageSquareText size={16} /> הערות צוות</h2>
        <p style={{ fontSize: "13px", color: "var(--text-3)", marginTop: "2px" }}>פנימי לצוות bloc. הלקוח לא רואה. בלי פרטי תשלום וסיסמאות.</p>
      </div>

      {load.state === "missing" ? (
        <p style={{ fontSize: "14px", color: "var(--text-2)" }} data-staff-notes-missing="">הערות הצוות יפעלו אחרי ש-SQL 276 ירוץ ב-Supabase.</p>
      ) : (
        <>
          <textarea value={draft} onChange={(e) => setDraft(e.target.value.slice(0, NOTE_MAX))} maxLength={NOTE_MAX} rows={3} disabled={busy}
            placeholder="מה חשוב שהצוות יידע (שיחה, בקשה, הבטחה)…" aria-label="הערה חדשה" style={textareaStyle} data-staff-note-input="" />
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <button type="button" onClick={() => void add()} disabled={busy || !draft.trim()} style={{ ...solidBtn("var(--blue)"), opacity: busy || !draft.trim() ? 0.6 : 1 }} data-staff-note-save="">
              {busy ? "שומרים…" : "שמירת הערה"}
            </button>
            <span style={{ fontSize: "12.5px", color: "var(--text-3)" }}>{draft.length}/{NOTE_MAX}</span>
          </div>
        </>
      )}
      {msg && <p role={msg.ok ? "status" : "alert"} style={{ fontSize: "14px", color: msg.ok ? "var(--green)" : "var(--red)" }} data-staff-note-msg={msg.ok ? "ok" : "error"}>{msg.text}</p>}

      {(load.state === "loading" || load.state === "idle") && <p style={{ fontSize: "14px", color: "var(--text-3)" }} data-staff-notes-loading="">טוען…</p>}
      {load.state === "error" && (
        <div role="alert" style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }} data-staff-notes-error="">
          <span style={{ fontSize: "14px", color: "var(--red)" }}>{load.error}</span>
          <button type="button" onClick={() => void refresh()} style={ghostBtn}>נסו שוב</button>
        </div>
      )}
      {load.state === "ok" && load.notes.length === 0 && <p style={{ fontSize: "14px", color: "var(--text-3)" }} data-staff-notes-empty="">עוד אין הערות.</p>}
      {load.notes.length > 0 && (
        <ul style={{ display: "flex", flexDirection: "column", gap: "8px", listStyle: "none", padding: 0, margin: 0 }}>
          {load.notes.map((n) => (
            <li key={n.id} style={{ border: "1px solid var(--border)", borderRadius: "16px", padding: "10px 12px" }} data-staff-note={n.id}>
              <p style={{ fontSize: "14.5px", color: "var(--text)", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{n.body}</p>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginTop: "6px", flexWrap: "wrap" }}>
                <span style={{ fontSize: "12.5px", color: "var(--text-3)" }}>{n.mine ? "את/ה" : n.author_email} · {when(n.created_at)}</span>
                {n.can_delete && (confirming === n.id ? (
                  <>
                    <button type="button" onClick={() => void remove(n.id)} disabled={busy} style={{ ...ghostBtn, color: "var(--red)" }} data-staff-note-confirm="">למחוק</button>
                    <button type="button" onClick={() => setConfirming(null)} disabled={busy} style={ghostBtn}>ביטול</button>
                  </>
                ) : (
                  <button type="button" onClick={() => setConfirming(n.id)} disabled={busy} style={ghostBtn} data-staff-note-delete="">מחיקה</button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
