"use client";
import type { PanelAdmin } from "@/lib/auth";
import { Bell, X, CheckCheck } from "@/components/icons";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { pageTitle, navItemOf } from "@/lib/nav";
import { ICONS as NAV_ICONS } from "./Sidebar";
import { usePoll } from "@/hooks/usePoll";
import { COMMITTEE_ALERT_ICON } from "@/lib/committee";

export interface Notif { id: string; type: string; title: string; content: string; link: string | null; is_read: boolean; created_at: string; }

function ago(d: string) {
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 60) return "עכשיו";
  if (s < 3600) return `${Math.floor(s / 60)}ד׳`;
  if (s < 86400) return `${Math.floor(s / 3600)}ש׳`;
  return `${Math.floor(s / 86400)}י׳`;
}

const ICONS: Record<string, string> = { payment: "₪", ticket: "🔧", announcement: "📢", maintenance: "🛠️", dm_report: "💬", story_report: "🚩", content_report: "🚩", review_report: "⭐", ...COMMITTEE_ALERT_ICON };

/** MOD-1: גוף הרשימה בפעמון — טוען / לא נטען / אין התראות / השורות ככפתורים (מקלדת). כשיש כבר רשימה, משיכה חוזרת (כל 30 שניות)
 *  או קריאה שנכשלה לא מחליפות אותה ב"טוען..." או ב"לא נטענו". */
export function BellList({ loading, failed, notifs, onPick }: { loading: boolean; failed: boolean; notifs: Notif[]; onPick: (n: Notif) => void }) {
  return (
    <>
      {loading && notifs.length === 0 ? (
        <div style={{ padding: "32px", textAlign: "center", color: "var(--text-3)", fontSize: "12px" }}>טוען...</div>
      ) : failed && notifs.length === 0 ? (
        <div style={{ padding: "32px", textAlign: "center", color: "var(--text-3)", fontSize: "12px" }} role="alert">ההתראות לא נטענו. נסו שוב בעוד רגע.</div>
      ) : notifs.length === 0 ? (
        <div style={{ padding: "40px", textAlign: "center" }}>
          <div style={{ fontSize: "28px", marginBottom: "8px" }}>🔔</div>
          <div style={{ fontSize: "12px", color: "var(--text-3)" }}>אין התראות</div>
        </div>
      ) : notifs.map(n => (
        <button type="button" key={n.id}
          onClick={() => onPick(n)}
          style={{
            display: "flex", alignItems: "flex-start", gap: "12px", width: "100%", textAlign: "right", color: "inherit", font: "inherit",
            padding: "12px 16px", cursor: "pointer", transition: "background .1s",
            background: n.is_read ? "transparent" : "var(--hover)",
            border: "none", borderBottom: "1px solid var(--border)",
          }}>
          <div style={{
            width: "34px", height: "34px", borderRadius: "50%",
            background: "var(--surface)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: "14px", flexShrink: 0,
          }}>
            {ICONS[n.type] ?? "🔔"}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: "13.5px", fontWeight: 600, color: "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{n.title}</div>
            <div style={{ fontSize: "12px", color: "var(--text-3)", marginTop: "2px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{n.content}</div>
            <div style={{ fontSize: "10px", color: "var(--text-3)", marginTop: "4px", fontFamily: "var(--mono)" }}>{ago(n.created_at)}</div>
          </div>
          {!n.is_read && <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--brand)", flexShrink: 0, marginTop: "6px" }} />}
        </button>
      ))}
    </>
  );
}

// panel 65: הסרגל העליון מאפס: לבן; בטלפון ה-P מוביל לסקירה (את כל הקטגוריות פותחים מ"הכל" בסרגל התחתון), והכותרת של המסך
// עם האייקון של הקטגוריה בעיגול. onMenuClick נשאר בשביל מי שמעביר אותו, ולא נדרש.
export default function TopBar(props: { admin: PanelAdmin; onMenuClick?: () => void }) {
  void props;
  const pathname = usePathname();
  const router = useRouter();
  const title = pageTitle(pathname);
  const item = navItemOf(pathname);
  const TitleIcon = item ? NAV_ICONS[item.icon] : null;
  const [open, setOpen] = useState(false);
  const [notifs, setNotifs] = useState<Notif[]>([]);
  const [loading, setLoading] = useState(false);
  // MOD-1: קריאה שנכשלה — "לא נטענו", לא "אין התראות" (הפעמון הוא גם ההתראה על דיווח על שיחה פרטית)
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const unread = notifs.filter(n => !n.is_read).length;

  async function fetchNotifs() {
    setLoading(true);
    try {
      const r = await fetch("/api/notifications");
      const j = await r.json().catch(() => null);
      if (!r.ok || !Array.isArray(j?.data)) { setFailed(true); return; }
      setFailed(false);
      setNotifs(j.data);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }

  // משיכה כל 30 שניות (Realtime עם anon נחסם ע"י RLS deny_all על panel_notifications
  // ולכן לא הגיע אף עדכון). נעצר כשהלשונית מוסתרת.
  usePoll(fetchNotifs, 30_000);

  useEffect(() => {
    const fn = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", fn);
    return () => document.removeEventListener("mousedown", fn);
  }, []);

  async function markAll() {
    await fetch("/api/notifications/read-all", { method: "POST" });
    setNotifs(p => p.map(n => ({ ...n, is_read: true })));
  }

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

      <div style={{ flex: 1, display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
        {TitleIcon && <span className="icon-circle" data-title-icon=""><TitleIcon size={21} /></span>}
        <h1 style={{ fontSize: "19px", fontWeight: 800, color: "var(--text)", letterSpacing: "-.01em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{title}</h1>
      </div>

      <div className="topbar-live" style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12.5px", fontWeight: 600, color: "var(--green)",
        background: "var(--green-soft)", padding: "5px 12px", borderRadius: "var(--pill)" }}>
        <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: "var(--green)", display: "inline-block" }} className="pulse-dot" />
        מחובר
      </div>

      <div style={{ position: "relative" }} ref={ref}>
        <button type="button" aria-label={unread === 1 ? "התראות, אחת חדשה" : unread > 1 ? `התראות, ${unread} חדשות` : "התראות"} aria-expanded={open} onClick={() => { setOpen(!open); if (!open) fetchNotifs(); }} style={{
          width: "42px", height: "42px", borderRadius: "50%",
          border: "none", background: open ? "var(--brand-soft)" : "var(--surface)",
          color: open || unread > 0 ? "var(--brand)" : "var(--text-2)",
          display: "flex", alignItems: "center", justifyContent: "center",
          position: "relative", transition: "all .15s",
        }}>
          <Bell size={21} />
          {unread > 0 && (
            <span style={{
              position: "absolute", top: "-3px", right: "-3px",
              minWidth: "19px", height: "19px", borderRadius: "99px",
              background: "var(--red)", color: "#FFFFFF", fontSize: "10.5px",
              fontWeight: "700", display: "flex", alignItems: "center",
              justifyContent: "center", padding: "0 4px",
              border: "2px solid var(--bg)",
            }}>{unread > 9 ? "9+" : unread}</span>
          )}
        </button>

        {open && (
          <div className="fade-in" style={{
            position: "absolute", left: "0", top: "calc(100% + 8px)",
            width: "min(360px, calc(100vw - 24px))", borderRadius: "22px", zIndex: 50, overflow: "hidden",
            background: "var(--bg)", border: "1px solid var(--border)",
            boxShadow: "var(--pop-shadow)",
          }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px", borderBottom: "1px solid var(--border)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span style={{ fontSize: "15px", fontWeight: 800, color: "var(--text)" }}>התראות</span>
                {unread > 0 && <span style={{ fontSize: "12px", fontWeight: 700, background: "var(--brand-soft)", color: "var(--brand)", padding: "1px 9px", borderRadius: "99px" }}>{unread}</span>}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                {unread > 0 && (
                  <button onClick={markAll} style={{ fontSize: "13px", fontWeight: 600, color: "var(--brand)", background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: "4px" }}>
                    <CheckCheck size={15} />סמן הכל
                  </button>
                )}
                <button onClick={() => setOpen(false)} aria-label="סגירה" style={{ color: "var(--text-2)", background: "var(--surface)", border: "none", cursor: "pointer", width: "30px", height: "30px", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center" }}><X size={15} /></button>
              </div>
            </div>
            <div style={{ maxHeight: "360px", overflowY: "auto" }}>
              <BellList loading={loading} failed={failed} notifs={notifs} onPick={(n) => { if (n.link) router.push(n.link); setOpen(false); }} />
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
