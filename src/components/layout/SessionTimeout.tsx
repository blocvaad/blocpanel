"use client";
import { useEffect, useRef, useState } from "react";
import { Clock } from "@/components/icons";
import LogoutButton from "./LogoutButton";

const TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
const WARNING_MS = 5 * 60 * 1000;  // warn 5 min before

export default function SessionTimeout() {
  const [showWarning, setShowWarning] = useState(false);
  const [remaining, setRemaining] = useState(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const warnRef  = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countRef = useRef<ReturnType<typeof setInterval> | null>(null);

  function reset() {
    setShowWarning(false);
    if (timerRef.current) clearTimeout(timerRef.current);
    if (warnRef.current)  clearTimeout(warnRef.current);
    if (countRef.current) clearInterval(countRef.current);

    warnRef.current = setTimeout(() => {
      setShowWarning(true);
      setRemaining(WARNING_MS / 1000);
      countRef.current = setInterval(() => {
        setRemaining(r => {
          if (r <= 1) { logout(); return 0; }
          return r - 1;
        });
      }, 1000);
    }, TIMEOUT_MS - WARNING_MS);

    timerRef.current = setTimeout(logout, TIMEOUT_MS);
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login?error=timeout";
  }

  useEffect(() => {
    reset();
    const events = ["mousedown","keydown","touchstart","scroll"];
    events.forEach(e => document.addEventListener(e, reset, { passive: true }));
    return () => {
      events.forEach(e => document.removeEventListener(e, reset));
      if (timerRef.current) clearTimeout(timerRef.current);
      if (warnRef.current)  clearTimeout(warnRef.current);
      if (countRef.current) clearInterval(countRef.current);
    };
  }, []);

  if (!showWarning) return null;

  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 200,
      display: "flex", alignItems: "center", justifyContent: "center",
      padding: "20px", background: "rgba(28,10,60,.32)", backdropFilter: "blur(4px)",
    }}>
      <div style={{
        width: "100%", maxWidth: "360px",
        background: "var(--surface)", border: "1px solid var(--yellow-line)",
        borderRadius: "22px", padding: "28px", textAlign: "center",
        boxShadow: "var(--pop-shadow)",
      }}>
        <div style={{ width: "56px", height: "56px", borderRadius: "50%", background: "var(--yellow-soft)", border: "1px solid var(--yellow-line)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" }}>
          <Clock size={26} color="var(--yellow)" />
        </div>
        <div style={{ fontSize: "18px", fontWeight: "700", color: "var(--text)", marginBottom: "8px" }}>
          פג תוקף הסשן בקרוב
        </div>
        <div style={{ fontSize: "13px", color: "var(--text-3)", marginBottom: "20px", lineHeight: 1.6 }}>
          תנותק אוטומטית בעוד
        </div>
        <div style={{ fontSize: "48px", fontWeight: "800", color: "var(--yellow)", fontFamily: "var(--mono)", letterSpacing: "-.03em", marginBottom: "24px" }}>
          {String(mins).padStart(2,"0")}:{String(secs).padStart(2,"0")}
        </div>
        <div style={{ display: "flex", gap: "10px" }}>
          {/* bloc LAUNCH-UX (1229): אותו כפתור התנתקות כמו בסרגל ובהגדרות של bloc */}
          <LogoutButton onClick={logout} style={{ flex: 1, width: "auto" }} />
          <button onClick={reset} style={{ flex: 2, padding: "12px", borderRadius: "var(--pill)", border: "none", background: "var(--brand)", color: "#FFFFFF", fontSize: "14px", fontWeight: "700", cursor: "pointer" }}>
            המשך סשן
          </button>
        </div>
      </div>
    </div>
  );
}
