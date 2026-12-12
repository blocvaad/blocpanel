"use client";
// panel 65: הסרגל העליון מאפס: לבן; בטלפון ה-P מוביל לסקירה (את כל הקטגוריות פותחים מ"הכל" בסרגל התחתון), והכותרת של המסך
// עם האייקון של הקטגוריה. onMenuClick נשאר בשביל מי שמעביר אותו, ולא נדרש.
// panel 66 (הבעלים 12/12 21:46): כפתור ההתראות מחדש. בלי חדשות: עיגול אפור. עם חדשות: גלולה סגולה עם הפעמון והמספר, והפעמון
// מצלצל פעם אחת כשמגיעה חדשה. לחיצה פותחת את מרכז ההתראות במסך מלא (NotificationCenter): מכל הפלטפורמות, עם סגירה.
import type { PanelAdmin } from "@/lib/auth";
import { Bell } from "@/components/icons";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { pageTitle, navItemOf } from "@/lib/nav";
import { usePoll } from "@/hooks/usePoll";
import { fetchWithTimeout } from "@/lib/clientFetch";
import { navIcon } from "./navIcons";
import NotificationCenter, { BellList, type Notif } from "./NotificationCenter";

export { BellList, type Notif };

/** השם של הכפתור לקורא מסך: כמה חדשות. */
export function bellLabel(unread: number): string {
  return unread === 1 ? "התראות, אחת חדשה" : unread > 1 ? `התראות, ${unread} חדשות` : "התראות";
}

export default function TopBar(props: { admin: PanelAdmin; onMenuClick?: () => void }) {
  const { admin } = props;
  const pathname = usePathname();
  const router = useRouter();
  const title = pageTitle(pathname);
  const item = navItemOf(pathname);
  const TitleIcon = item ? navIcon(item.href) : null;
  const [open, setOpen] = useState(false);
  const [notifs, setNotifs] = useState<Notif[]>([]);
  const [loading, setLoading] = useState(false);
  // MOD-1: קריאה שנכשלה — "לא נטענו", לא "אין התראות" (הפעמון הוא גם ההתראה על דיווח על שיחה פרטית)
  const [failed, setFailed] = useState(false);
  const [ring, setRing] = useState(false);
  const lastUnread = useRef<number | null>(null);
  // panel 66: רק התשובה של הקריאה האחרונה נכנסת; קריאה שיצאה לפני "נקראה" / "סמן הכל" לא מחזירה את הנקודה (ולא מצלצלת)
  const seq = useRef(0), staleUpTo = useRef(0);
  const unread = notifs.filter(n => !n.is_read).length;

  const fetchNotifs = useCallback(async () => {
    const my = ++seq.current;
    setLoading(true);
    try {
      const r = await fetchWithTimeout("/api/notifications", { credentials: "include", cache: "no-store" }, 12_000);
      const j = await r.json().catch(() => null);
      if (my !== seq.current || my <= staleUpTo.current) return;
      if (!r.ok || !Array.isArray(j?.data)) { setFailed(true); return; }
      setFailed(false);
      setNotifs(j.data);
    } catch {
      if (my === seq.current) setFailed(true);
    } finally {
      if (my === seq.current) setLoading(false);
    }
  }, []);

  // משיכה כל 30 שניות (Realtime עם anon נחסם ע"י RLS deny_all על panel_notifications
  // ולכן לא הגיע אף עדכון). נעצר כשהלשונית מוסתרת.
  usePoll(fetchNotifs, 30_000);

  // חדשה הגיעה (המספר עלה מאז הקריאה הקודמת): הפעמון מצלצל פעם אחת
  useEffect(() => {
    if (lastUnread.current !== null && unread > lastUnread.current) {
      setRing(true);
      const t = setTimeout(() => setRing(false), 1000);
      lastUnread.current = unread;
      return () => clearTimeout(t);
    }
    lastUnread.current = unread;
  }, [unread]);

  async function markAll() {
    staleUpTo.current = seq.current;
    setNotifs(p => p.map(n => ({ ...n, is_read: true })));
    const r = await fetch("/api/notifications/read-all", { method: "POST" }).catch(() => null);
    if (!r?.ok) void fetchNotifs();
  }

  /** התראה אחת נקראה (לחיצה עליה). */
  function readOne(n: Notif) {
    if (n.is_read) return;
    staleUpTo.current = seq.current;
    setNotifs(p => p.map(x => (x.id === n.id ? { ...x, is_read: true } : x)));
    void fetch("/api/notifications/read", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: n.id }) }).catch(() => {});
  }

  const close = useCallback(() => setOpen(false), []);

  return (
    <header style={{
      height: "64px", display: "flex", alignItems: "center",
      padding: "0 20px", gap: "12px", flexShrink: 0,
      background: "var(--bg)", borderBottom: "1px solid var(--border)",
    }}>
      <Link href="/overview" className="topbar-logo" aria-label="לסקירה" style={{ display: "none", flexShrink: 0 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon-panel-192.png" alt="" width={38} height={38} style={{ borderRadius: "50%", display: "block", border: "1px solid var(--border)" }} />
      </Link>

      <div style={{ flex: 1, display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
        {TitleIcon && <span className="title-icon" data-title-icon=""><TitleIcon size={30} /></span>}
        <h1 style={{ fontSize: "19px", fontWeight: 800, color: "var(--text)", letterSpacing: "-.01em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{title}</h1>
      </div>

      <div className="topbar-live" style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12.5px", fontWeight: 600, color: "var(--green)",
        background: "var(--green-soft)", padding: "5px 12px", borderRadius: "var(--pill)" }}>
        <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: "var(--green)", display: "inline-block" }} className="pulse-dot" />
        מחובר
      </div>

      <button type="button" aria-label={bellLabel(unread)} aria-expanded={open} aria-haspopup="dialog" data-bell={unread}
        className={`bell${unread > 0 ? " on" : ""}${ring ? " ring" : ""}`}
        onClick={() => { setOpen(true); void fetchNotifs(); }}>
        <Bell size={26} />
        {unread > 0 && <span className="bell-n" aria-hidden>{unread > 99 ? "99+" : unread}</span>}
      </button>

      {open && (
        <NotificationCenter role={admin.role} notifs={notifs} loading={loading} failed={failed}
          onPick={readOne}
          onNavigate={(href, replace) => (replace ? router.replace(href) : router.push(href))}
          onMarkAll={markAll} onRefreshNotifs={() => void fetchNotifs()} onClose={close} />
      )}
    </header>
  );
}
