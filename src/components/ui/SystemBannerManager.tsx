"use client";
// SystemBannerManager — מסך "באנר מערכת" (bloc PANEL-OPS-1, החלטה 924). מה שמוצג עכשיו (כמו שהמשתמשים רואים), פרסום
// באנר חדש (טקסט עד 200, חומרה, קהל, תוקף עד שבוע — מחליף את החי, ושואלים לפני), סיום, ו-20 האחרונים. כשל — המשפט של
// bloc / של הפאנל, לא מסך ריק.
import { useCallback, useEffect, useState } from "react";
import { Megaphone, RefreshCw } from "@/components/icons";
import {
  AUDIENCE_LABEL, BANNER_DURATIONS, BANNER_MESSAGE_MAX, SEVERITY_COLOR, SEVERITY_LABEL, SEVERITY_TITLE, isLive,
  type BannerAudience, type BannerRecord, type BannerSeverity,
} from "@/lib/systemBanner";
import { Banner, ghostBtn, solidBtn, textareaStyle, inputStyle, fieldLabel } from "@/components/ui/panelKit";

const when = (iso: string) => new Date(iso).toLocaleString("he-IL", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jerusalem" });

/** מה מוצג ב"מה מוצג עכשיו": טעינה, כשל, אין, או הבאנר. כשל ≠ "אין באנר פעיל". pure. */
export function liveSectionState(data: { live: BannerRecord | null } | null, loadError: string | null, now: Date = new Date()): "loading" | "error" | "none" | "live" {
  if (!data) return loadError ? "error" : "loading";
  return data.live && isLive(data.live, now) ? "live" : "none";
}

export function BannerPreview({ b }: { b: Pick<BannerRecord, "message" | "severity"> }) {
  const tone = SEVERITY_COLOR[b.severity];
  return (
    <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderInlineStart: `3px solid ${tone}`, borderRadius: "20px", padding: "12px 14px", maxWidth: "440px" }} data-banner-preview={b.severity}>
      <p style={{ fontSize: "15px", fontWeight: 800, color: "var(--text)" }}>{SEVERITY_TITLE[b.severity]}</p>
      <p style={{ fontSize: "14px", color: "var(--text-2)", marginTop: "2px", wordBreak: "break-word" }}>{b.message || "הטקסט יופיע כאן"}</p>
    </div>
  );
}

export default function SystemBannerManager() {
  const [data, setData] = useState<{ live: BannerRecord | null; recent: BannerRecord[]; canManage: boolean } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [severity, setSeverity] = useState<BannerSeverity>("warning");
  const [audience, setAudience] = useState<BannerAudience>("all");
  const [hours, setHours] = useState(6);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const r = await fetch("/api/system-banner", { credentials: "include", cache: "no-store" });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setLoadError(typeof j.error === "string" ? j.error : "הבאנר לא נטען. נסו שוב."); return; }
      setData({ live: j.live ?? null, recent: Array.isArray(j.recent) ? j.recent : [], canManage: !!j.canManage });
    } catch { setLoadError("אין חיבור לשרת. בדקו את החיבור ונסו שוב."); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function post(body: Record<string, unknown>, okText: string) {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch("/api/system-banner", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setMsg({ ok: false, text: typeof j.error === "string" ? j.error : "הפעולה נכשלה. נסו שוב." }); return false; }
      setMsg({ ok: true, text: okText });
      await load();
      return true;
    } catch { setMsg({ ok: false, text: "אין חיבור לשרת. שום דבר לא השתנה." }); return false; }
    finally { setBusy(false); }
  }

  async function publish() {
    const text = message.replace(/\s+/g, " ").trim();
    if (text.length < 3) { setMsg({ ok: false, text: "כתבו הודעה (3 תווים לפחות)." }); return; }
    const live = data?.live && isLive(data.live);
    if (live && !confirmReplace) { setConfirmReplace(true); return; }
    const ok = await post({ action: "create", message: text, severity, audience, hours }, live ? "הבאנר החדש פורסם, והקודם הסתיים." : "הבאנר פורסם. הוא יופיע אצל המשתמשים תוך כדקה.");
    if (ok) { setMessage(""); setConfirmReplace(false); }
  }

  const liveState = liveSectionState(data, loadError);
  const live = liveState === "live" ? data?.live ?? null : null;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px", maxWidth: "760px" }} dir="rtl">
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
        <div>
          <h1 style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "22px", fontWeight: 700, color: "var(--text)" }}><Megaphone size={20} /> באנר מערכת</h1>
          <p style={{ fontSize: "14px", color: "var(--text-3)", marginTop: "3px" }}>תקלה, תחזוקה או הודעה, בראש המסך של bloc. באנר אחד בכל רגע, עד שבוע.</p>
        </div>
        <button type="button" onClick={() => void load()} style={ghostBtn}><RefreshCw size={14} /> רענון</button>
      </div>

      {loadError && <Banner tone="error">{loadError}</Banner>}
      {msg && <Banner tone={msg.ok ? "ok" : "error"}>{msg.text}</Banner>}

      <section className="card" style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "10px" }} data-banner-live={live ? live.severity : "none"}>
        <h2 style={{ fontSize: "15px", fontWeight: 700 }}>מה מוצג עכשיו</h2>
        {/* טעינה, כשל וריק הם שלושה מצבים: כשהטעינה נכשלה לא אומרים "אין באנר פעיל" */}
        {liveState === "error" ? <p style={{ color: "var(--red)", fontSize: "14px" }} data-banner-live-state="error">לא ידוע מה מוצג עכשיו, כי הטעינה נכשלה. נסו לרענן.</p>
          : liveState === "loading" ? <p style={{ color: "var(--text-3)", fontSize: "14px" }} data-banner-live-state="loading">טוען…</p>
          : !live ? <p style={{ color: "var(--text-2)", fontSize: "14px" }} data-banner-live-state="none">אין באנר פעיל.</p>
          : (
            <>
              <BannerPreview b={live} />
              <p style={{ fontSize: "13.5px", color: "var(--text-3)" }}>
                {AUDIENCE_LABEL[live.audience]} · עד {when(live.ends_at)}{live.created_by_email ? ` · פורסם בידי ${live.created_by_email}` : ""}
              </p>
              {data?.canManage && (
                <button type="button" disabled={busy} onClick={() => void post({ action: "end", id: live.id }, "הבאנר הסתיים. הוא ייעלם אצל המשתמשים תוך כדקה.")}
                  style={{ ...ghostBtn, alignSelf: "flex-start", color: "var(--red)" }} data-banner-end="">סיום הבאנר</button>
              )}
            </>
          )}
      </section>

      {data?.canManage && (
        <section className="card" style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "12px" }} data-banner-form="">
          <h2 style={{ fontSize: "15px", fontWeight: 700 }}>באנר חדש</h2>
          <label style={fieldLabel}>הטקסט (מה קרה ומה לעשות, בלי פרטים אישיים)
            <textarea value={message} onChange={(e) => { setMessage(e.target.value.slice(0, BANNER_MESSAGE_MAX)); setConfirmReplace(false); }} maxLength={BANNER_MESSAGE_MAX} rows={3} disabled={busy}
              placeholder="למשל: יש עיכוב בהתראות. אנחנו מטפלים, והכל יחזור לעבוד בשעות הקרובות." style={textareaStyle} data-banner-message="" />
            <span style={{ fontSize: "12.5px", color: "var(--text-3)" }}>{message.length}/{BANNER_MESSAGE_MAX}</span>
          </label>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "10px" }}>
            <label style={fieldLabel}>חומרה
              <select value={severity} onChange={(e) => setSeverity(e.target.value as BannerSeverity)} disabled={busy} style={inputStyle} data-banner-severity="">
                {(Object.keys(SEVERITY_LABEL) as BannerSeverity[]).map((s) => <option key={s} value={s}>{SEVERITY_LABEL[s]}</option>)}
              </select>
            </label>
            <label style={fieldLabel}>למי
              <select value={audience} onChange={(e) => setAudience(e.target.value as BannerAudience)} disabled={busy} style={inputStyle} data-banner-audience="">
                {(Object.keys(AUDIENCE_LABEL) as BannerAudience[]).map((a) => <option key={a} value={a}>{AUDIENCE_LABEL[a]}</option>)}
              </select>
            </label>
            <label style={fieldLabel}>עד מתי
              <select value={hours} onChange={(e) => setHours(Number(e.target.value))} disabled={busy} style={inputStyle} data-banner-hours="">
                {BANNER_DURATIONS.map((d) => <option key={d.hours} value={d.hours}>{d.label}</option>)}
              </select>
            </label>
          </div>
          <div>
            <p style={{ fontSize: "13px", color: "var(--text-3)", marginBottom: "6px" }}>כך זה ייראה:</p>
            <BannerPreview b={{ message: message.replace(/\s+/g, " ").trim(), severity }} />
          </div>
          {confirmReplace && <Banner tone="warn">יש באנר פעיל. פרסום חדש יסיים אותו. ללחוץ שוב כדי לאשר.</Banner>}
          <button type="button" onClick={() => void publish()} disabled={busy} style={{ ...solidBtn("var(--blue)"), alignSelf: "flex-start", opacity: busy ? 0.6 : 1 }} data-banner-publish="">
            {busy ? "מפרסמים…" : confirmReplace ? "כן, להחליף ולפרסם" : "פרסום"}
          </button>
        </section>
      )}

      {data && data.recent.length > 0 && (
        <section className="card" style={{ padding: "16px" }} data-banner-recent={data.recent.length}>
          <h2 style={{ fontSize: "15px", fontWeight: 700, marginBottom: "8px" }}>אחרונים</h2>
          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "8px" }}>
            {data.recent.map((b) => (
              <li key={b.id} style={{ fontSize: "14px", color: "var(--text-2)", borderBottom: "1px solid var(--border)", paddingBottom: "8px", lineHeight: 1.6 }}>
                <span style={{ color: SEVERITY_COLOR[b.severity], fontWeight: 700 }}>{SEVERITY_LABEL[b.severity]}</span> · {b.message}
                <span style={{ display: "block", fontSize: "12.5px", color: "var(--text-3)" }}>
                  {AUDIENCE_LABEL[b.audience]} · {when(b.starts_at)} עד {when(b.ended_at ?? b.ends_at)}{b.ended_at ? " (הסתיים ידנית)" : ""}
                  {b.created_by_email ? ` · ${b.created_by_email}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
