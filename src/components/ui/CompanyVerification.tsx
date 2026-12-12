"use client";
// bloc MGMT-TRUST (שלב 11; ההחלטה של הבעלים 09/12 19:08: "רשימת בדיקה ותג 'מאומתת'"; bloc החלטה 1235) — רשימת הבדיקה של חברת ניהול:
//   • VerificationChecklist — ארבע בדיקות חובה ושתיים רשות, כל אחת עם "איך בודקים", ושם החברה כפי שמופיע ברשם. בחלון האישור
//     (CompanyDecisionModal) ובחלון האימות של חברה פעילה.
//   • useChecklist — ה-state של הרשימה; CompanyVerifyModal (אימות של חברה פעילה) — בקובץ משלו.
import { useState } from "react";
import { fieldLabel, inputStyle } from "./panelKit";
import {
  CHECK_HOW, CHECK_LABEL, OPTIONAL_CHECKS, REGISTRY_NAME_MAX, REQUIRED_CHECKS, emptyChecks, missingRequired, verificationPayload,
  type Checks, type VerificationCheck,
} from "@/lib/companyTrust";
import { ilDate } from "@/lib/committee";

function CheckRow({ k, checked, onChange, disabled }: { k: VerificationCheck; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label style={{ display: "flex", alignItems: "flex-start", gap: "10px", minHeight: "44px", cursor: disabled ? "default" : "pointer" }} data-check-row={k}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} data-check={k}
        style={{ width: "20px", height: "20px", marginTop: "3px", flexShrink: 0 }} />
      <span style={{ minWidth: 0 }}>
        <span style={{ display: "block", fontSize: "14.5px", color: "var(--text)", lineHeight: 1.5 }}>{CHECK_LABEL[k]}</span>
        <span style={{ display: "block", fontSize: "12.5px", color: "var(--text-3)", lineHeight: 1.5, marginTop: "1px" }}>{CHECK_HOW[k]}</span>
      </span>
    </label>
  );
}

/** הרשימה עצמה — בלי state (נבדקת ברינדור לשרת). */
export function VerificationChecklist({ checks, onToggle, registryName, onRegistryName, disabled }: {
  checks: Checks; onToggle: (k: VerificationCheck, v: boolean) => void
  registryName: string; onRegistryName: (v: string) => void; disabled?: boolean
}) {
  const missing = missingRequired(checks);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "10px", padding: "12px 14px", borderRadius: "16px", border: "1px solid var(--border)" }}
      data-verification-checklist={missing.length ? `missing-${missing.length}` : "ready"}>
      <div style={{ fontSize: "14px", fontWeight: 700, color: "var(--text)" }}>רשימת הבדיקה: חובה</div>
      {REQUIRED_CHECKS.map((k) => <CheckRow key={k} k={k} checked={checks[k]} disabled={disabled} onChange={(v) => onToggle(k, v)} />)}
      <label style={fieldLabel}>
        <span>שם החברה ברשם (לא חובה)</span>
        <input value={registryName} onChange={(e) => onRegistryName(e.target.value)} maxLength={REGISTRY_NAME_MAX} disabled={disabled}
          style={inputStyle} data-registry-name="" placeholder="כפי שמופיע ברשם החברות" />
      </label>
      <div style={{ fontSize: "14px", fontWeight: 700, color: "var(--text)", marginTop: "4px" }}>רשות</div>
      {OPTIONAL_CHECKS.map((k) => <CheckRow key={k} k={k} checked={checks[k]} disabled={disabled} onChange={(v) => onToggle(k, v)} />)}
      {missing.length > 0 && (
        <p style={{ fontSize: "13px", color: "var(--text-3)" }} data-checks-missing={missing.length}>
          {missing.length === 1 ? "חסרה בדיקה אחת שחובה." : `חסרות ${missing.length} בדיקות שחובה.`}
        </p>
      )}
    </div>
  );
}

/** state של הרשימה — לחלון האישור ולחלון האימות. */
export function useChecklist() {
  const [checks, setChecks] = useState<Checks>(emptyChecks);
  const [registryName, setRegistryName] = useState("");
  return {
    checks, registryName, setRegistryName,
    toggle: (k: VerificationCheck, v: boolean) => setChecks((c) => ({ ...c, [k]: v })),
    ready: missingRequired(checks).length === 0,
    payload: (note: string) => verificationPayload(checks, registryName, note),
  };
}

export type VerifyDone = { due_at: string | null };

/** ההודעה במסך אחרי אימות. */
export function verifyDoneText(d: VerifyDone): string {
  return d.due_at ? `האימות נשמר. החברה מאומתת עד ${ilDate(d.due_at)}.` : "האימות נשמר.";
}
