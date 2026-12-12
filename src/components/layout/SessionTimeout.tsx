"use client";
// panel 66: ניתוק אחרי 30 דקות בלי פעילות, ואזהרה 5 דקות לפני.
// מה תוקן (CONFIRMED בקריאת הקוד של panel 65):
//  • לחיצה על "התנתקות" בחלון לא ניתקה: כל mousedown / touchstart במסמך איפס את הטיימר וסגר את החלון לפני שה-click הגיע לכפתור.
//    עכשיו, כשהאזהרה פתוחה, רק הבחירה בחלון קובעת (המשך או התנתקות).
//  • בלי רשת, הבקשה ל-/api/auth/logout נכשלה והמעבר למסך הכניסה לא קרה: עכשיו תמיד עוברים.
//  • ספירה לאחור לפי שעה בפועל (לא ספירה בתוך setState, שבדפדפן שמאט לשונית ברקע מפגרת ויכולה לנתק פעמיים).
//  • שתי לשוניות של הפאנל: פעילות באחת שומרת גם על השנייה (חותמת זמן משותפת ב-localStorage), כדי שלשונית ששכחו פתוחה
//    לא תנתק את מי שעובד בלשונית אחרת.
import { useCallback, useEffect, useRef, useState } from "react";
import LogoutButton from "./LogoutButton";

export const TIMEOUT_MS = 30 * 60 * 1000; // 30 דקות
export const WARNING_MS = 5 * 60 * 1000;  // אזהרה 5 דקות לפני
export const ACTIVITY_KEY = "blocpanel.lastActivity";
const WRITE_EVERY_MS = 15_000;

/** הפעילות האחרונה שידועה (בלשונית הזאת או באחרת). localStorage חסום — רק של הלשונית. חותמת "מהעתיד" (יותר מדקה) לא נחשבת,
 *  כדי שערך שגוי לא ישאיר את הפאנל פתוח בלי סוף. */
export function lastActivity(local: number, read: () => string | null, now: number = Date.now()): number {
  let shared = 0;
  try { shared = Number(read() ?? 0); } catch { shared = 0; }
  return Number.isFinite(shared) && shared > local && shared <= now + 60_000 ? shared : local;
}

/** כמה שניות נשארו עד הניתוק (לא פחות מ-0). */
export function secondsLeft(last: number, now: number): number {
  return Math.max(0, Math.ceil((last + TIMEOUT_MS - now) / 1000));
}

export default function SessionTimeout() {
  const [warning, setWarning] = useState(false);
  const [left, setLeft] = useState(WARNING_MS / 1000);
  const localLast = useRef(Date.now());
  const lastWrite = useRef(0);
  const warningRef = useRef(false);
  const leaving = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ticker = useRef<ReturnType<typeof setInterval> | null>(null);

  const read = () => window.localStorage.getItem(ACTIVITY_KEY);

  const logout = useCallback(async () => {
    if (leaving.current) return;
    leaving.current = true;
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch { /* בלי רשת: מסך הכניסה בכל מקרה */ }
    window.location.href = "/login?error=timeout";
  }, []);

  const clear = () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (ticker.current) { clearInterval(ticker.current); ticker.current = null; }
  };

  const schedule = useCallback(() => {
    clear();
    const last = lastActivity(localLast.current, read);
    const now = Date.now();
    if (now >= last + TIMEOUT_MS) { void logout(); return; }
    if (now < last + TIMEOUT_MS - WARNING_MS) {
      warningRef.current = false;
      setWarning(false);
      timer.current = setTimeout(schedule, last + TIMEOUT_MS - WARNING_MS - now);
      return;
    }
    // בתוך חמש הדקות האחרונות: האזהרה, וספירה לפי השעה
    warningRef.current = true;
    setWarning(true);
    setLeft(secondsLeft(last, now));
    ticker.current = setInterval(() => {
      const l = lastActivity(localLast.current, read);
      if (Date.now() < l + TIMEOUT_MS - WARNING_MS) { schedule(); return; } // פעילות בלשונית אחרת
      const s = secondsLeft(l, Date.now());
      setLeft(s);
      if (s <= 0) { clear(); void logout(); }
    }, 1000);
  }, [logout]);

  /** פעילות (או "המשך סשן"): החותמת המקומית, והמשותפת לכל היותר פעם ב-15 שניות. */
  const active = useCallback((force = false) => {
    const now = Date.now();
    localLast.current = now;
    if (force || now - lastWrite.current > WRITE_EVERY_MS) {
      lastWrite.current = now;
      try { window.localStorage.setItem(ACTIVITY_KEY, String(now)); } catch { /* חסום: רק הלשונית הזאת */ }
    }
  }, []);

  const keepGoing = useCallback(() => { active(true); schedule(); }, [active, schedule]);

  useEffect(() => {
    active(true);
    schedule();
    const onActivity = () => {
      if (warningRef.current) return; // באזהרה רק הבחירה בחלון קובעת
      active();
    };
    const onStorage = (e: StorageEvent) => { if (e.key === ACTIVITY_KEY && warningRef.current) schedule(); };
    const onVisible = () => { if (!document.hidden) schedule(); }; // לשונית שחזרה מהרקע: לבדוק מיד
    const events = ["mousedown", "keydown", "touchstart", "scroll"] as const;
    events.forEach((e) => document.addEventListener(e, onActivity, { passive: true }));
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      events.forEach((e) => document.removeEventListener(e, onActivity));
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisible);
      clear();
    };
  }, [active, schedule]);

  if (!warning) return null;

  const mins = Math.floor(left / 60);
  const secs = left % 60;
  const total = WARNING_MS / 1000;
  const size = 132, r = 58, c = 2 * Math.PI * r;
  const frac = Math.max(0, Math.min(1, left / total));

  return (
    <div className="sheet-veil" style={{ zIndex: 200 }} data-session-warning="">
      <div className="sheet" role="alertdialog" aria-modal="true" aria-labelledby="session-warning-title" aria-describedby="session-warning-text"
        style={{ maxWidth: "380px", alignItems: "center", textAlign: "center", gap: "10px" }}>
        <span className="sheet-grab" aria-hidden />
        <div style={{ position: "relative", width: size, height: size, margin: "6px 0 2px" }} aria-hidden>
          <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: "rotate(-90deg)" }}>
            <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--brand-soft)" strokeWidth={8} />
            <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--brand)" strokeWidth={8} strokeLinecap="round"
              strokeDasharray={`${c * frac} ${c}`} style={{ transition: "stroke-dasharray 1s linear" }} />
          </svg>
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "32px", fontWeight: 800,
            letterSpacing: "-.02em", color: "var(--text)", direction: "ltr" }} data-session-left={left}>
            {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
          </div>
        </div>
        <h2 id="session-warning-title" style={{ fontSize: "20px", fontWeight: 800, color: "var(--text)" }}>פג תוקף הסשן בקרוב</h2>
        <p id="session-warning-text" style={{ fontSize: "14.5px", color: "var(--text-2)", lineHeight: 1.6, marginBottom: "8px" }}>
          לא הייתה פעילות כמעט חצי שעה. כשהזמן ייגמר תנותק אוטומטית, כדי שאף אחד לא ימשיך מהמכשיר הזה.
        </p>
        <div style={{ display: "flex", gap: "10px", width: "100%" }}>
          <button type="button" onClick={keepGoing} data-session-keep=""
            style={{ flex: 1, minHeight: "52px", borderRadius: "var(--pill)", border: "none", background: "var(--brand)", color: "#FFFFFF", fontSize: "17px", fontWeight: 800, fontFamily: "inherit", cursor: "pointer" }}>
            המשך סשן
          </button>
          {/* bloc LAUNCH-UX (1229): אותו כפתור התנתקות כמו בסרגל ובהגדרות של bloc; panel 66: גלולה */}
          <LogoutButton onClick={logout} style={{ flex: 1, width: "auto" }} />
        </div>
      </div>
    </div>
  );
}
