"use client";
// broadcastKit — חלקים משותפים לשליחת הודעה לבניינים ולניהול מה שנשלח (bloc UI-R5a):
// כרטיס עם כותרת, חלון, מתג, בחירת עדיפות, בחירת "כמה זמן תוצג", הודעה, ובקשה ל-API.
import type { CSSProperties } from "react";
import { Sheet } from "./kitClient";
import { X, AlertTriangle, Info, CheckCircle2 } from "@/components/icons";
import { ilDateTime } from "@/lib/committee";
import {
  PRIORITIES, DURATIONS, MAX_DAYS, expiryFor, ilTodayKey, addDaysKey,
  type Priority, type DurationKey,
} from "@/lib/broadcasts";

export function Section({ title, hint, children, id }: { title: string; hint?: string; children: React.ReactNode; id?: string }) {
  return (
    <section className="card" style={{ padding: "18px", display: "flex", flexDirection: "column", gap: "12px" }} aria-labelledby={id}>
      <div>
        <h2 id={id} style={{ fontSize: "15.5px", fontWeight: 700, color: "var(--text)" }}>{title}</h2>
        {hint && <p style={{ fontSize: "13.5px", color: "var(--text-2)", marginTop: "3px", lineHeight: 1.6 }}>{hint}</p>}
      </div>
      {children}
    </section>
  );
}

/** panel 66: החלון של הפאנל: בטלפון עולה מלמטה (כמו ב-bloc), במחשב באמצע (ה-Sheet של kitClient; אותם props ואותו מיקוד). */
export function Modal({ title, onClose, children, width = 520, busy = false }: {
  title: string; onClose: () => void; children: React.ReactNode; width?: number; busy?: boolean;
}) {
  return <Sheet title={title} onClose={onClose} width={width} busy={busy}>{children}</Sheet>;
}

export function Toggle({ checked, onChange, label, hint, name }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string; name: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} data-toggle={name} onClick={() => onChange(!checked)}
      style={{ width: "100%", minHeight: "48px", display: "flex", alignItems: "center", gap: "12px", padding: "10px 12px", borderRadius: "var(--pill)", border: `1px solid ${checked ? "var(--blue)" : "var(--border)"}`, background: checked ? "var(--brand-soft)" : "transparent", textAlign: "right", color: "var(--text)" }}>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: "14.5px", fontWeight: 600 }}>{label}</span>
        {hint && <span style={{ display: "block", fontSize: "13px", color: "var(--text-2)", marginTop: "2px", lineHeight: 1.5 }}>{hint}</span>}
      </span>
      <span aria-hidden style={{ width: "40px", height: "24px", borderRadius: "99px", background: checked ? "var(--blue)" : "var(--border-2)", position: "relative", flexShrink: 0, transition: "background .15s" }}>
        <span style={{ position: "absolute", top: "3px", right: checked ? "19px" : "3px", width: "18px", height: "18px", borderRadius: "50%", background: "white", transition: "right .15s" }} />
      </span>
    </button>
  );
}

export function PriorityPicker({ value, onChange }: { value: Priority; onChange: (p: Priority) => void }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(130px,1fr))", gap: "8px" }} role="radiogroup" aria-label="עדיפות">
      {PRIORITIES.map((p) => {
        const on = value === p.key;
        return (
          <button key={p.key} type="button" role="radio" aria-checked={on} data-priority={p.key} onClick={() => onChange(p.key)}
            style={{ minHeight: "56px", padding: "10px 12px", borderRadius: "var(--pill)", border: `2px solid ${on ? p.color : "var(--border)"}`, background: on ? `color-mix(in srgb, ${p.color} 12%, transparent)` : "transparent", textAlign: "right", color: "var(--text)" }}>
            <span style={{ display: "block", fontSize: "15px", fontWeight: 700, color: on ? p.color : "var(--text)" }}>{p.label}</span>
            <span style={{ display: "block", fontSize: "12.5px", color: "var(--text-2)", marginTop: "2px" }}>{p.hint}</span>
          </button>
        );
      })}
    </div>
  );
}

/** "כמה זמן תוצג" — הספירה מעכשיו. "בלי סיום" — רק אחרי אישור מפורש. */
export function DurationPicker({ value, date, keepNone, onChange, onDate, onKeepNone }: {
  value: DurationKey; date: string; keepNone: boolean;
  onChange: (d: DurationKey) => void; onDate: (d: string) => void; onKeepNone: (v: boolean) => void;
}) {
  const today = ilTodayKey();
  const end = expiryFor(value, date);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
      <div className="chips" role="radiogroup" aria-label="כמה זמן תוצג" style={{ gap: "6px" }}>
        {DURATIONS.map((d) => (
          <button key={d.key} type="button" role="radio" aria-checked={value === d.key} data-duration={d.key}
            className={`chip${value === d.key ? " active" : ""}`} onClick={() => onChange(d.key)} style={{ minHeight: "44px", ...(value === d.key ? {} : { color: "var(--text-2)" }) }}>
            {d.label}
          </button>
        ))}
      </div>
      {value === "date" && (
        <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "13.5px", color: "var(--text-2)" }}>
          עד איזה יום (כולל)
          <input type="date" className="input" value={date} min={today} max={addDaysKey(today, MAX_DAYS)} onChange={(e) => onDate(e.target.value)} data-duration-date="" style={{ maxWidth: "220px" }} />
        </label>
      )}
      {value === "none" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "12px 14px", borderRadius: "16px", background: "var(--yellow-soft)", border: "1px solid var(--yellow-line)" }}>
          <div style={{ display: "flex", gap: "8px", fontSize: "13.5px", color: "var(--text-2)", lineHeight: 1.6 }}>
            <AlertTriangle size={16} color="var(--yellow)" style={{ flexShrink: 0, marginTop: "3px" }} />
            ההודעה תישאר אצל הדיירים עד שמורידים אותה כאן, בלשונית &quot;מוצגות עכשיו&quot;.
          </div>
          <label style={{ display: "flex", gap: "10px", alignItems: "center", minHeight: "44px", fontSize: "14px", color: "var(--text)", cursor: "pointer" }}>
            <input type="checkbox" checked={keepNone} onChange={(e) => onKeepNone(e.target.checked)} data-duration-keep="" style={{ width: "20px", height: "20px" }} />
            כן, בלי תאריך סיום
          </label>
        </div>
      ) : (
        <p style={{ fontSize: "13.5px", color: end ? "var(--text-2)" : "var(--yellow)" }} data-duration-end="">
          {end ? `ההודעה תרד ב-${ilDateTime(end)}` : "בחרו תאריך מהיום ועד שנה קדימה"}
        </p>
      )}
    </div>
  );
}

/** panel 66: הודעה בתוך מסך: משטח בגוון רך של המצב, בלי מסגרת; האייקון בקו אפור (כמו כל האייקונים בפנים), הכתב שחור. */
export function Banner({ tone, children, action }: { tone: "ok" | "error" | "warn" | "info"; children: React.ReactNode; action?: React.ReactNode }) {
  const c = tone === "ok" ? "var(--green)" : tone === "error" ? "var(--red)" : tone === "warn" ? "var(--yellow)" : "var(--brand)";
  // panel 66: רקע רך בלי מסגרת; לאזהרה הצהוב הרך של הטוקנים (הצהוב הכהה מעורבב נראה חום).
  const bg = tone === "warn" ? "var(--yellow-soft)" : `color-mix(in srgb, ${c} 8%, white)`;
  const Icon = tone === "ok" ? CheckCircle2 : tone === "info" ? Info : AlertTriangle;
  return (
    <div role={tone === "error" ? "alert" : "status"} data-banner={tone} style={{ display: "flex", gap: "10px", alignItems: "flex-start", padding: "13px 14px", borderRadius: "18px", background: bg, color: "var(--text)", fontSize: "14px", lineHeight: 1.55 }}>
      <Icon size={19} style={{ flexShrink: 0, marginTop: "1px" }} />
      <div style={{ flex: 1, minWidth: 0 }}>{children}{action && <div style={{ marginTop: "10px" }}>{action}</div>}</div>
    </div>
  );
}

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string; status: number };

/**
 * שגיאה מ-/api/broadcast. 401 הוא תמיד ההתחברות לפאנל עצמו (401 שמגיע מ-bloc הופך בשרת ל-502 עם הסבר),
 * ולכן רק אז יש כפתור להתחברות מחדש.
 */
export function ApiErrorBanner({ error, login }: { error: string; login?: boolean }) {
  return (
    <Banner tone="error" action={login ? <a href="/login" style={{ ...ghostBtn, textDecoration: "none" }} data-login-again="">להתחברות</a> : undefined}>
      {error}
    </Banner>
  );
}

/** בקשה ל-/api/broadcast: JSON פנימה והחוצה; שגיאה — המשפט מהשרת (או מה-zod), בעברית. */
export async function sendBroadcastApi<T = Record<string, unknown>>(method: "POST" | "PATCH" | "DELETE", body: unknown): Promise<ApiResult<T>> {
  try {
    const r = await fetch("/api/broadcast", { method, credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return { ok: false, status: r.status, error: j.issues?.[0]?.message ?? j.error ?? "הפעולה נכשלה. נסו שוב." };
    return { ok: true, data: j as T };
  } catch {
    return { ok: false, status: 0, error: "אין חיבור לשרת. בדקו את החיבור ונסו שוב." };
  }
}

/** panel 66: כפתור משני: גלולה לבנה עם קו דק; האייקון בו אפור (כמו בכל המסך). */
export const ghostBtn: React.CSSProperties = { display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "7px", minHeight: "44px", padding: "0 16px", borderRadius: "var(--pill)", border: "1px solid var(--border-2)", background: "var(--card)", color: "var(--text)", fontSize: "14.5px", fontWeight: 700, fontFamily: "inherit", cursor: "pointer" };
/** כפתור מלא: גלולה בצבע; האייקון בצבע הכתב (לבן על סגול). */
export const solidBtn = (bg: string, fg = "white"): React.CSSProperties => ({ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "48px", padding: "0 20px", borderRadius: "var(--pill)", border: "none", background: bg, color: fg, fontSize: "15px", fontWeight: 700, fontFamily: "inherit", cursor: "pointer", ...({ "--ic": "currentColor", "--ic-deep": "currentColor", "--ic-fill": "rgba(255,255,255,.22)", "--ic-cut": "transparent" } as CSSProperties) });
export const fieldLabel: React.CSSProperties = { display: "flex", flexDirection: "column", gap: "6px", fontSize: "13.5px", color: "var(--text-2)" };
