"use client";
// העברת בניין לארכיון — סיבה + הקלדת שם הבניין. PANEL-PAY א2 (החלטה 369): אחרי האישור — קוד חד-פעמי מהמייל (StepUpNote).
import { useState } from "react";
import { Archive, X } from "@/components/icons";
import StepUpNote from "./StepUpNote";

interface Props {
  buildingName: string;
  onConfirm: (reason: string) => void;
  onCancel: () => void;
}

const REASONS = [
  "בניין עבר לניהול עצמאי",
  "חוזה הסתיים",
  "בקשת הדיירים",
  "בעיה טכנית",
  "אחר",
];

export default function DeleteBuildingModal({ buildingName, onConfirm, onCancel }: Props) {
  const [typed, setTyped] = useState("");
  const [reason, setReason] = useState(REASONS[0]);
  const match = typed === buildingName;

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 100,
      display: "flex", alignItems: "center", justifyContent: "center",
      padding: "20px", background: "rgba(28,10,60,.32)", backdropFilter: "blur(4px)",
    }} onClick={onCancel}>
      <div style={{
        width: "100%", maxWidth: "400px",
        background: "var(--surface)", border: "1px solid var(--yellow-line)",
        borderRadius: "22px", padding: "24px",
        boxShadow: "var(--pop-shadow)",
      }} onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "16px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div style={{ width: "44px", height: "44px", borderRadius: "50%", background: "var(--yellow-soft)", border: "1px solid var(--yellow-line)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <Archive size={22} color="var(--yellow)" />
            </div>
            <div>
              <div style={{ fontSize: "17px", fontWeight: "700", color: "var(--text)" }}>ארכיב בניין</div>
              <div style={{ fontSize: "12px", color: "var(--text-3)", marginTop: "2px" }}>נתונים נשמרים לפי GDPR</div>
            </div>
          </div>
          <button onClick={onCancel} style={{ background: "none", border: "none", color: "var(--text-3)", cursor: "pointer", padding: "4px" }}><X size={18} /></button>
        </div>

        {/* Info */}
        <div style={{ background: "var(--yellow-soft)", border: "1px solid var(--yellow-line)", borderRadius: "12px", padding: "12px 14px", marginBottom: "18px", fontSize: "13px", color: "var(--text-2)", lineHeight: 1.6 }}>
          הבניין <strong style={{ color: "var(--text)" }}>"{buildingName}"</strong> יועבר לארכיב.<br />
          כל הדיירים יחסמו, אך <strong>כל הנתונים נשמרים</strong> לפי חוק שמירת מסמכים.
          <div style={{ marginTop: "8px", fontSize: "11px", color: "var(--text-3)" }}>
            לשחזור בעתיד — פנה לתמיכה טכנית
          </div>
        </div>

        {/* Reason */}
        <div style={{ marginBottom: "14px" }}>
          <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "var(--text-3)", textTransform: "uppercase", letterSpacing: ".06em", marginBottom: "8px" }}>סיבת הארכיב</label>
          <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            {REASONS.map(r => (
              <button key={r} type="button" onClick={() => setReason(r)} style={{
                padding: "10px 14px", borderRadius: "var(--pill)", border: `1px solid ${reason === r ? "var(--blue)" : "var(--border)"}`,
                background: reason === r ? "var(--brand-soft)" : "transparent",
                color: reason === r ? "var(--text)" : "var(--text-3)",
                fontSize: "13px", textAlign: "right", cursor: "pointer", transition: "all .15s",
              }}>
                {r}
              </button>
            ))}
          </div>
        </div>

        {/* Confirm */}
        <div style={{ marginBottom: "18px" }}>
          <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "var(--text-3)", textTransform: "uppercase", letterSpacing: ".06em", marginBottom: "8px" }}>
            הקלד את שם הבניין לאישור
          </label>
          <input className="input" value={typed} onChange={e => setTyped(e.target.value)}
            placeholder={buildingName} autoFocus
            style={{ fontSize: "15px", height: "46px", borderColor: typed.length > 0 ? (match ? "var(--green)" : "var(--red-line)") : "var(--border)" }} />
          {typed.length > 0 && !match && (
            <div style={{ fontSize: "12px", color: "var(--red)", marginTop: "6px" }}>השם לא תואם</div>
          )}
        </div>

        <StepUpNote style={{ marginBottom: "14px" }} />

        {/* Buttons */}
        <div style={{ display: "flex", gap: "10px" }}>
          <button onClick={onCancel} style={{ flex: 1, padding: "12px", borderRadius: "var(--pill)", border: "1px solid var(--border)", background: "transparent", color: "var(--text-2)", fontSize: "14px", fontWeight: "500", cursor: "pointer" }}>ביטול</button>
          <button onClick={() => onConfirm(reason)} disabled={!match} style={{
            flex: 1, padding: "12px", borderRadius: "var(--pill)", border: "none",
            background: match ? "var(--yellow)" : "var(--yellow-soft)",
            color: match ? "#FFFFFF" : "var(--text-3)",
            fontSize: "14px", fontWeight: "700",
            cursor: match ? "pointer" : "not-allowed", transition: "all .2s",
            display: "flex", alignItems: "center", justifyContent: "center", gap: "8px",
          }}>
            <Archive size={16} />
            העבר לארכיב
          </button>
        </div>
      </div>
    </div>
  );
}
