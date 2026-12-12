"use client";
// השעיה / הפעלה של בניין. PANEL-PAY א2 (החלטה 369): אחרי האישור — קוד חד-פעמי מהמייל (StepUpNote).
import { PauseCircle, PlayCircle, X } from "@/components/icons";
import StepUpNote from "./StepUpNote";

interface Props {
  buildingName: string;
  isActive: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function SuspendBuildingModal({ buildingName, isActive, onConfirm, onCancel }: Props) {
  const suspending = isActive;
  const color = suspending ? "var(--orange)" : "var(--green)";

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 100,
      display: "flex", alignItems: "center", justifyContent: "center",
      padding: "20px", background: "rgba(28,10,60,.32)", backdropFilter: "blur(4px)",
    }} onClick={onCancel}>
      <div style={{
        width: "100%", maxWidth: "380px",
        background: "var(--surface)", border: `1px solid color-mix(in srgb, ${color} 19%, transparent)`,
        borderRadius: "22px", padding: "24px",
        boxShadow: "var(--pop-shadow)",
      }} onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "16px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div style={{ width: "44px", height: "44px", borderRadius: "50%", background: `color-mix(in srgb, ${color} 13%, transparent)`, border: `1px solid color-mix(in srgb, ${color} 25%, transparent)`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              {suspending
                ? <PauseCircle size={22} color={color} />
                : <PlayCircle size={22} color={color} />
              }
            </div>
            <div>
              <div style={{ fontSize: "17px", fontWeight: "700", color: "var(--text)" }}>
                {suspending ? "השעיית בניין" : "הפעלת בניין"}
              </div>
              <div style={{ fontSize: "12px", color: "var(--text-3)", marginTop: "2px" }}>
                {suspending ? "הדיירים לא יוכלו להיכנס" : "הדיירים יוכלו להיכנס שוב"}
              </div>
            </div>
          </div>
          <button onClick={onCancel} style={{ background: "none", border: "none", color: "var(--text-3)", cursor: "pointer", padding: "4px" }}>
            <X size={18} />
          </button>
        </div>

        {/* Info */}
        <div style={{ background: `color-mix(in srgb, ${color} 7%, transparent)`, border: `1px solid color-mix(in srgb, ${color} 19%, transparent)`, borderRadius: "16px", padding: "14px 16px", marginBottom: "20px", fontSize: "13px", color: "var(--text-2)", lineHeight: 1.7 }}>
          {suspending ? (
            <>
              השעיית <strong style={{ color: "var(--text)" }}>"{buildingName}"</strong> תחסום את כניסת כל הדיירים לאפליקציה באופן מיידי.<br />
              <span style={{ color: "var(--text-3)", fontSize: "12px" }}>הנתונים נשמרים. ניתן להפעיל מחדש בכל עת.</span>
            </>
          ) : (
            <>
              הפעלת <strong style={{ color: "var(--text)" }}>"{buildingName}"</strong> תאפשר לכל הדיירים המאושרים להתחבר מחדש.
            </>
          )}
        </div>

        <StepUpNote style={{ marginBottom: "16px" }} />

        {/* Buttons */}
        <div style={{ display: "flex", gap: "10px" }}>
          <button onClick={onCancel} style={{
            flex: 1, padding: "13px", borderRadius: "var(--pill)",
            border: "1px solid var(--border)", background: "transparent",
            color: "var(--text-2)", fontSize: "14px", fontWeight: "500", cursor: "pointer",
          }}>ביטול</button>
          <button onClick={onConfirm} style={{
            flex: 1, padding: "13px", borderRadius: "var(--pill)", border: "none",
            background: color, color: suspending ? "#FFFFFF" : "#FFFFFF",
            fontSize: "14px", fontWeight: "700", cursor: "pointer",
            display: "flex", alignItems: "center", justifyContent: "center", gap: "8px",
          }}>
            {suspending ? <PauseCircle size={16} /> : <PlayCircle size={16} />}
            {suspending ? "השעיה" : "הפעלה"}
          </button>
        </div>
      </div>
    </div>
  );
}
