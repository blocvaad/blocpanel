"use client";
import type { PanelAdmin } from "@/lib/auth";
import { Bell, Menu, X, CheckCheck } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { pageTitle } from "@/lib/nav";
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
            background: n.is_read ? "transparent" : "#3b82f608",
            border: "none", borderBottom: "1px solid var(--border)",
          }}>
          <div style={{
            width: "30px", height: "30px", borderRadius: "7px",
            background: "var(--card)", border: "1px solid var(--border)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: "14px", flexShrink: 0,
          }}>
            {ICONS[n.type] ?? "🔔"}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: "13px", fontWeight: "500", color: "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{n.title}</div>
            <div style={{ fontSize: "11px", color: "var(--text-3)", marginTop: "2px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{n.content}</div>
            <div style={{ fontSize: "10px", color: "var(--text-3)", marginTop: "4px", fontFamily: "var(--mono)" }}>{ago(n.created_at)}</div>
          </div>
          {!n.is_read && <div style={{ width: "6px", height: "6px", borderRadius: "50%", background: "var(--blue)", flexShrink: 0, marginTop: "5px" }} />}
        </button>
      ))}
    </>
  );
}

export default function TopBar({ admin, onMenuClick }: { admin: PanelAdmin; onMenuClick: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const title = pageTitle(pathname);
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
      height: "52px", display: "flex", alignItems: "center",
      padding: "0 16px", gap: "12px", flexShrink: 0,
      background: "var(--surface)", borderBottom: "1px solid var(--border)",
    }}>
      <button onClick={onMenuClick} style={{
        display: "flex", width: "40px", height: "40px", border: "1px solid var(--border)",
        borderRadius: "8px", background: "transparent", color: "var(--text-2)",
        alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0,
      }}>
        <Menu size={16} />
      </button>

      <div style={{ flex: 1 }}>
        <span style={{ fontSize: "15px", fontWeight: "600", color: "var(--text)", letterSpacing: "-.02em" }}>{title}</span>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "11px", color: "var(--green)", fontFamily: "var(--mono)" }}>
        <span style={{ width: "5px", height: "5px", borderRadius: "50%", background: "var(--green)", display: "inline-block" }} className="pulse-dot" />
        live
      </div>

      <div style={{ position: "relative" }} ref={ref}>
        <button type="button" aria-label={unread === 1 ? "התראות, אחת חדשה" : unread > 1 ? `התראות, ${unread} חדשות` : "התראות"} aria-expanded={open} onClick={() => { setOpen(!open); if (!open) fetchNotifs(); }} style={{
          width: "34px", height: "34px", borderRadius: "8px",
          border: "1px solid var(--border)", background: open ? "var(--card)" : "transparent",
          color: unread > 0 ? "var(--text)" : "var(--text-3)",
          display: "flex", alignItems: "center", justifyContent: "center",
          position: "relative", transition: "all .15s",
        }}>
          <Bell size={15} strokeWidth={1.8} />
          {unread > 0 && (
            <span style={{
              position: "absolute", top: "-5px", right: "-5px",
              minWidth: "17px", height: "17px", borderRadius: "99px",
              background: "var(--red)", color: "white", fontSize: "9px",
              fontWeight: "700", display: "flex", alignItems: "center",
              justifyContent: "center", padding: "0 4px",
              border: "2px solid var(--surface)",
            }}>{unread > 9 ? "9+" : unread}</span>
          )}
        </button>

        {open && (
          <div className="fade-in" style={{
            position: "absolute", left: "0", top: "calc(100% + 8px)",
            width: "340px", borderRadius: "12px", zIndex: 50, overflow: "hidden",
            background: "var(--surface)", border: "1px solid var(--border)",
            boxShadow: "0 24px 64px rgba(0,0,0,.7)",
          }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px", borderBottom: "1px solid var(--border)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span style={{ fontSize: "13px", fontWeight: "600", color: "var(--text)" }}>התראות</span>
                {unread > 0 && <span style={{ fontSize: "10px", background: "var(--border)", color: "var(--text-2)", padding: "1px 7px", borderRadius: "99px" }}>{unread}</span>}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                {unread > 0 && (
                  <button onClick={markAll} style={{ fontSize: "11px", color: "var(--blue)", background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: "3px" }}>
                    <CheckCheck size={11} />סמן הכל
                  </button>
                )}
                <button onClick={() => setOpen(false)} style={{ color: "var(--text-3)", background: "none", border: "none", cursor: "pointer" }}><X size={14} /></button>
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
