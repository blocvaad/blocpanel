"use client";
// panelKit — חלקי ממשק משותפים לפאנל (מקורם ב-broadcastKit, UI-R5a), ובקשה ל-/api/members (UI-R5c-1).
export { Section, Modal, Banner, ghostBtn, solidBtn, fieldLabel, type ApiResult } from "./broadcastKit";
import type { ApiResult } from "./broadcastKit";
import { stepUpFetch, actionErrorText } from "@/lib/stepUpClient";

/**
 * פעולה על אדם (/api/members → bloc). שגיאה — המשפט מהשרת, בעברית. PANEL-PAY א1: מינוי לוועד / הסרה ממנו דורשים קוד
 * אישור — stepUpFetch פותח את החלון כשהשרת מבקש, ושולח שוב פעם אחת (שאר הפעולות לא מבקשות).
 */
export async function postMember<T = Record<string, unknown>>(body: Record<string, unknown>): Promise<ApiResult<T>> {
  try {
    const r = await stepUpFetch("/api/members", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return { ok: false, status: r.status, error: j.code ? actionErrorText(j, "הפעולה נכשלה. נסו שוב.") : (j.error ?? j.issues?.[0]?.message ?? "הפעולה נכשלה. נסו שוב.") };
    return { ok: true, data: j as T };
  } catch {
    return { ok: false, status: 0, error: "אין חיבור לשרת. בדקו את החיבור ונסו שוב." };
  }
}

export const inputStyle: React.CSSProperties = {
  width: "100%", minHeight: "48px", padding: "0 14px", borderRadius: "10px", border: "1px solid var(--border)",
  background: "var(--card)", color: "var(--text)", fontSize: "15px", outline: "none", fontFamily: "inherit",
};

export const textareaStyle: React.CSSProperties = {
  ...inputStyle, minHeight: "96px", padding: "12px 14px", lineHeight: 1.6, resize: "vertical",
};

/** צ'יפ מצב קטן (טקסט + צבע). */
export function Tag({ tone, children }: { tone: "ok" | "wait" | "danger" | "muted" | "info"; children: React.ReactNode }) {
  const c = tone === "ok" ? "var(--green)" : tone === "wait" ? "var(--yellow)" : tone === "danger" ? "var(--red)" : tone === "info" ? "var(--brand)" : "var(--text-2)";
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", padding: "3px 10px", borderRadius: "99px", fontSize: "13px", fontWeight: 600, background: `color-mix(in srgb, ${c} 9%, transparent)`, color: c, whiteSpace: "nowrap" }}>
      {children}
    </span>
  );
}
