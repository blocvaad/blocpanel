"use client";
// bloc MGMT-TRUST (שלב 11, החלטה 1235) — אימות של חברת ניהול פעילה: חברה שאושרה לפני 294, או שהאימות שלה פג. אותה רשימת בדיקה
// כמו באישור (CompanyVerification), בלי שינוי מצב. bloc שומר מה נבדק, ומציג לוועד "מאומתת ע״י bloc" לשנה.
import { useState } from "react";
import { Modal, Banner, ghostBtn, solidBtn, fieldLabel, textareaStyle } from "./panelKit";
import { patchCompany } from "./CompanyDecisionModal";
import { VerificationChecklist, useChecklist, type VerifyDone } from "./CompanyVerification";
import { VERIFY_NOTE_MAX, verifyLine } from "@/lib/companyTrust";
import type { Company } from "@/lib/companies";

export default function CompanyVerifyModal({ company, onClose, onDone }: { company: Company; onClose: () => void; onDone: (d: VerifyDone) => void }) {
  const list = useChecklist();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ready = list.ready && !busy;
  const submit = async () => {
    setBusy(true); setError("");
    const r = await patchCompany({ id: company.id, action: "verify", verification: list.payload(note) });
    setBusy(false);
    if (!r.ok) { setError(r.error); return; }
    const v = (r.data.verification ?? {}) as { due_at?: unknown };
    onDone({ due_at: typeof v.due_at === "string" ? v.due_at : null });
  };
  return (
    <Modal title="אימות החברה" onClose={onClose} busy={busy}>
      <div data-verify-what="">
        <div style={{ fontSize: "16px", fontWeight: 700, color: "var(--text)" }}>{company.name?.trim() || "החברה"}</div>
        <p style={{ fontSize: "14px", color: "var(--text-3)", marginTop: "2px" }} data-verify-now="">{verifyLine(company)}</p>
        <p style={{ fontSize: "14.5px", color: "var(--text-2)", lineHeight: 1.7, marginTop: "4px" }}>
          אחרי האימות הוועדים של הבניינים שהחברה מנהלת יראו &quot;מאומתת ע״י bloc&quot;, לשנה. המצב של החברה לא משתנה.
        </p>
      </div>
      <VerificationChecklist checks={list.checks} onToggle={list.toggle} registryName={list.registryName} onRegistryName={list.setRegistryName} disabled={busy} />
      <label style={fieldLabel}>
        <span>תיעוד פנימי: מה נבדק ואיך (לא נשלח לחברה)</span>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={VERIFY_NOTE_MAX} style={{ ...textareaStyle, minHeight: "72px" }} data-verify-note=""
          placeholder="למשל: ח.פ. נמצא ברשם, דיברנו עם הבעלים במספר העסקי" />
      </label>
      {error && <Banner tone="error">{error}</Banner>}
      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
        <button type="button" onClick={onClose} disabled={busy} style={{ ...ghostBtn, flex: 1, minHeight: "48px" }}>סגירה</button>
        <button type="button" onClick={submit} disabled={!ready} data-verify-submit=""
          style={{ ...solidBtn("var(--blue)"), flex: 2, opacity: ready ? 1 : 0.5 }}>
          {busy ? "שולחים…" : "שמירת האימות"}
        </button>
      </div>
    </Modal>
  );
}

