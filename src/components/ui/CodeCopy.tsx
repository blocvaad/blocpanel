"use client";
// src/components/ui/CodeCopy.tsx (blocpanel) — panel 67 (bloc UI-R9h; הבעלים 13/12 16:01, עם תמונה של מייל הקוד לפאנל: "ותוסיף כפתור
// העתקה"): הדף שכפתור "העתקת הקוד" במייל פותח. במייל אין JavaScript, אז ההעתקה קורית כאן: הקוד מגיע אחרי ה-# (לא נשלח לשרת), נמחק
// מהכתובת ומההיסטוריה מיד, ומוצג גדול עם כפתור אחד שמעתיק. בדפדפן שמרשה, מועתק כבר בפתיחה. אין כאן קריאה לשרת ואין שמירה.
import { useEffect, useRef, useState } from "react";
import { Check } from "@/components/icons";
import { CODE_PAGE_PATH, codeFromHash, codeGroups } from "@/lib/codeCopy";

type State = "reading" | "ready" | "copied" | "manual" | "none";

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return true; }
  } catch { /* בלי הרשאה או בלי נגיעה: ננסה בדרך הישנה */ }
  try {
    const t = document.createElement("textarea");
    t.value = text; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
    document.body.appendChild(t); t.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(t);
    return ok;
  } catch { return false; }
}

export default function CodeCopy() {
  const [code, setCode] = useState<string | null>(null);
  const [state, setState] = useState<State>("reading");
  const box = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const c = codeFromHash(window.location.hash);
    // הקוד יוצא מהכתובת ומההיסטוריה מיד (גם כשהוא לא תקין)
    try { window.history.replaceState(null, "", CODE_PAGE_PATH); } catch { /* דפדפן ישן */ }
    setCode(c);
    if (!c) { setState("none"); return; }
    setState("ready");
    // דפדפן שמרשה העתקה בלי נגיעה (כרום): מועתק כבר עכשיו; אחרת מחכים לכפתור
    void copyText(c).then((ok) => { if (ok) setState("copied"); });
  }, []);

  const copy = async () => {
    if (!code) return;
    if (await copyText(code)) { setState("copied"); return; }
    // לא הצלחנו: הקוד מסומן, ואפשר להעתיק ידנית
    setState("manual");
    const el = box.current;
    if (el) { const r = document.createRange(); r.selectNodeContents(el); const s = window.getSelection(); s?.removeAllRanges(); s?.addRange(r); }
  };

  return (
    <div dir="rtl" style={{ minHeight: "100dvh", background: "var(--bg)", display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}
      data-code-page={state}>
      <div style={{ width: "100%", maxWidth: "400px" }}>
        <div style={{ textAlign: "center", marginBottom: "24px" }}>
          {/* panel 65: רק ה-P, כמו במסך הכניסה */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon-panel-192.png" alt="פאנל הניהול" width={72} height={72} style={{ borderRadius: "50%", display: "block", margin: "0 auto 16px", border: "1px solid var(--border)" }}/>
          <h1 style={{ fontSize: "22px", fontWeight: 800, color: "var(--text)" }}>{state === "none" ? "לא הגיע קוד" : "הקוד החד-פעמי שלך"}</h1>
        </div>
        <div className="card" style={{ padding: "26px 22px", textAlign: "center" }}>
          {code ? (
            <span ref={box} dir="ltr" data-code-value={code}
              style={{ display: "block", fontSize: "42px", lineHeight: 1.15, fontWeight: 900, letterSpacing: "6px", color: "var(--text)", fontVariantNumeric: "tabular-nums", userSelect: "all" }}>
              {codeGroups(code)}
            </span>
          ) : state === "none" ? (
            <p style={{ fontSize: "15px", lineHeight: 1.7, color: "var(--text-3)" }} data-code-none="">חזרו למייל והעתיקו את הקוד משם, או בקשו קוד חדש במסך הכניסה.</p>
          ) : <span aria-hidden="true" style={{ display: "block", height: "48px" }}/>}
          {code && (
            <button type="button" className="btn btn-primary" onClick={() => { void copy(); }} data-code-copy=""
              style={{ width: "100%", minHeight: "50px", marginTop: "20px", fontSize: "16px", fontWeight: 800 }}>
              {state === "copied" && <Check size={18}/>}
              {state === "copied" ? "הקוד הועתק" : "העתקת הקוד"}
            </button>
          )}
        </div>
        <p role="status" style={{ marginTop: "14px", fontSize: "14px", lineHeight: 1.7, color: "var(--text-3)", textAlign: "center" }} data-code-status="">
          {state === "copied" ? "חזרו למסך הכניסה והדביקו את הקוד."
            : state === "manual" ? "לא הצלחנו להעתיק לבד. הקוד מסומן: העתיקו אותו מהתפריט של הטלפון."
              : state === "ready" ? "נגיעה בכפתור מעתיקה את הקוד. אחר כך חוזרים למסך הכניסה ומדביקים."
                : ""}
        </p>
        <p style={{ marginTop: "6px", fontSize: "13px", lineHeight: 1.7, color: "var(--text-3)", textAlign: "center" }}>
          הקוד לשימוש אחד. אל תמסרו אותו לאף אחד, גם לא למי שמציג את עצמו כצוות bloc.
        </p>
        <p style={{ marginTop: "16px", textAlign: "center" }}>
          <a href="/login" style={{ fontSize: "14px", fontWeight: 700, color: "var(--brand)" }} data-code-login="">למסך הכניסה</a>
        </p>
      </div>
    </div>
  );
}
