"use client";
import { useState } from "react";
import { Shield, CheckCircle } from "@/components/icons";

export default function SecurityClient() {
  const [loading, setLoading] = useState(false);
  const [otp, setOtp] = useState("");
  const [sent, setSent] = useState(false);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState("");

  async function sendOTP() {
    setLoading(true); setError("");
    const res = await fetch("/api/auth/2fa", {
      method: "POST", credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "send" }),
    });
    const j = await res.json();
    if (res.ok) { setSent(true); }
    else setError(j.error ?? "שגיאה");
    setLoading(false);
  }

  async function verifyOTP() {
    setLoading(true); setError("");
    const res = await fetch("/api/auth/2fa", {
      method: "POST", credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "verify", code: otp }),
    });
    const j = await res.json();
    if (res.ok) setVerified(true);
    else setError(j.error ?? "קוד שגוי");
    setLoading(false);
  }

  return (
    <div className="card" style={{ padding: "20px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "14px" }}>
        {verified
          ? <CheckCircle size={18} style={{ color: "var(--green)" }} />
          : <Shield size={18} style={{ color: "var(--blue)" }} />
        }
        <span style={{ fontSize: "14px", fontWeight: "600", color: "var(--text)" }}>אימות דו-שלבי (2FA)</span>
      </div>

      {verified ? (
        <div style={{ padding: "14px", borderRadius: "12px", background: "var(--green-soft)", border: "1px solid var(--green-line)", fontSize: "14px", color: "var(--green)", fontWeight: "500", textAlign: "center" }}>
          ✓ אומת בהצלחה
        </div>
      ) : !sent ? (
        <>
          <p style={{ fontSize: "13px", color: "var(--text-3)", marginBottom: "14px", lineHeight: 1.6 }}>
            שלח קוד חד-פעמי למייל שלך.
          </p>
          <button onClick={sendOTP} disabled={loading} style={{
            width: "100%", padding: "13px", borderRadius: "var(--pill)", border: "none",
            background: "var(--blue)", color: "white", fontSize: "14px", fontWeight: "600", cursor: "pointer",
            opacity: loading ? .6 : 1,
          }}>
            {loading ? "שולח..." : "שלח קוד OTP"}
          </button>
        </>
      ) : (
        <>
          <p style={{ fontSize: "13px", color: "var(--text-3)", marginBottom: "14px" }}>הזן את הקוד שנשלח למייל:</p>

          <input value={otp} onChange={e => setOtp(e.target.value)} maxLength={6}
            placeholder="123456" style={{
              width: "100%", background: "var(--surface)", border: "1px solid var(--border)",
              borderRadius: "12px", padding: "13px", fontSize: "22px", fontWeight: "700",
              color: "var(--text)", outline: "none", fontFamily: "var(--mono)",
              textAlign: "center", letterSpacing: ".2em", marginBottom: "12px",
            }} />
          {error && <div style={{ color: "var(--red)", fontSize: "12px", marginBottom: "10px" }}>{error}</div>}
          <button onClick={verifyOTP} disabled={loading || otp.length !== 6} style={{
            width: "100%", padding: "13px", borderRadius: "var(--pill)", border: "none",
            background: otp.length === 6 ? "var(--blue)" : "var(--border)",
            color: otp.length === 6 ? "white" : "var(--text-3)",
            fontSize: "14px", fontWeight: "600", cursor: otp.length === 6 ? "pointer" : "not-allowed",
          }}>
            {loading ? "מאמת..." : "אמת"}
          </button>
        </>
      )}
    </div>
  );
}
