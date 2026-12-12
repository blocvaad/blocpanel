"use client";
// InviteAcceptForm — בחירת סיסמה מהזמנה לפאנל (bloc PANEL-OPS-1, החלטה 918). 12 תווים לפחות, פעמיים. אחרי הצלחה — למסך
// הכניסה עם המייל (נכנסים עם הסיסמה וקוד במייל). כשל — המשפט מהשרת.
import { useState } from "react";

const box: React.CSSProperties = { width: "100%", minHeight: "48px", padding: "0 14px", borderRadius: "10px", border: "1px solid var(--border)", background: "var(--card)", color: "var(--text)", fontSize: "16px" };

export default function InviteAcceptForm({ token, name, email, roleLabel, expiresAt }: { token: string; name: string; email: string; roleLabel: string; expiresAt: string }) {
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const until = new Date(expiresAt).toLocaleString("he-IL", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jerusalem" });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < 12) { setError("סיסמה של 12 תווים לפחות."); return; }
    if (pw !== pw2) { setError("שתי הסיסמאות לא זהות."); return; }
    setBusy(true); setError(null);
    try {
      const r = await fetch("/api/auth/invite", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, password: pw }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setError(typeof j.error === "string" ? j.error : "לא הצלחנו ליצור את החשבון. נסו שוב."); return; }
      setDone(true);
    } catch { setError("אין חיבור לשרת. בדקו את החיבור ונסו שוב."); }
    finally { setBusy(false); }
  }

  if (done) {
    return (
      <div className="card" role="status" style={{ padding: "24px", lineHeight: 1.7 }} data-invite="done">
        <p style={{ fontSize: "16px", fontWeight: 700, color: "var(--text)" }}>החשבון מוכן</p>
        <p style={{ fontSize: "14.5px", color: "var(--text-2)", marginTop: "4px" }}>עכשיו נכנסים עם המייל והסיסמה שבחרת, וקוד שיישלח למייל.</p>
        <a href="/login" style={{ display: "inline-flex", alignItems: "center", minHeight: "44px", color: "var(--blue)", marginTop: "8px", fontWeight: 600 }}>למסך הכניסה</a>
      </div>
    );
  }
  return (
    <form onSubmit={submit} className="card" style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "14px" }} data-invite="open">
      <div>
        <p style={{ fontSize: "17px", fontWeight: 700, color: "var(--text)" }}>שלום {name}</p>
        <p style={{ fontSize: "14.5px", color: "var(--text-2)", marginTop: "4px", lineHeight: 1.6 }}>
          הוזמנת לפאנל הצוות של bloc בתפקיד <b>{roleLabel}</b>. בוחרים סיסמה, ונכנסים עם <span dir="ltr">{email}</span>. הקישור תקף עד {until}.
        </p>
      </div>
      <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "14px", color: "var(--text-2)" }}>סיסמה (12 תווים לפחות)
        <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" minLength={12} maxLength={200} required style={box} data-invite-password="" />
      </label>
      <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "14px", color: "var(--text-2)" }}>שוב, לאימות
        <input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" minLength={12} maxLength={200} required style={box} data-invite-password2="" />
      </label>
      {error && <p role="alert" style={{ fontSize: "14px", color: "var(--red)" }} data-invite-error="">{error}</p>}
      <button type="submit" disabled={busy} style={{ minHeight: "48px", borderRadius: "var(--pill)", border: "none", background: "var(--blue)", color: "white", fontSize: "15px", fontWeight: 700, opacity: busy ? 0.6 : 1, cursor: busy ? "wait" : "pointer" }} data-invite-submit="">
        {busy ? "יוצרים חשבון…" : "בחירת סיסמה"}
      </button>
    </form>
  );
}
