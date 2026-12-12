"use client";
// פיד חי — משיכה מ-/api/live כל 15 שניות (לא Realtime עם anon; ראה lib/liveEvents).
import { useState, useRef, useCallback } from "react";
import { Users, Wrench, Bell, RefreshCw, Wifi, WifiOff, Receipt, BadgeCheck } from "@/components/icons";
import Link from "next/link";
import { usePoll } from "@/hooks/usePoll";
import { mergeLiveEvents, LIVE_POLL_MS, type LiveEvent } from "@/lib/liveEvents";

// null — המונה לא נטען ב-bloc (בכרטיס "—", לא 0).
interface Stats { pending_approvals: number | null; open_tickets: number | null; pending_reports: number | null; supplier_queue: number | null }

/** א3-1: חלק מהקריאות נכשלו ב-bloc בסבב הזה. אירועים שלא נטענו ייקלטו בסבב הבא (bloc לא מקדם את ה-cursor). */
export const LIVE_PARTIAL_TEXT = "חלק מהנתונים לא נטענו מ-bloc. מה שמסומן בקו (—) לא ידוע כרגע, ואירועים שחסרו יגיעו בעדכון הבא.";

const TYPE_STYLE: Record<string, { bg: string; color: string; icon: string }> = {
  new_tenant:       { bg: "var(--brand-soft)", color: "var(--brand)", icon: "👤" },
  urgent_ticket:    { bg: "var(--red-soft)", color: "var(--red)", icon: "🚨" },
  new_ticket:       { bg: "var(--yellow-soft)", color: "var(--yellow)", icon: "🔧" },
  declined_payment: { bg: "var(--red-soft)", color: "var(--red)", icon: "💳" },
  webhook_error:    { bg: "var(--red-soft)", color: "var(--red)", icon: "⚠️" },
};

function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "עכשיו";
  if (s < 3600) return `לפני ${Math.floor(s / 60)}ד׳`;
  if (s < 86400) return `לפני ${Math.floor(s / 3600)}ש׳`;
  return `לפני ${Math.floor(s / 86400)}י׳`;
}

export default function LiveDashboard() {
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [lastOk, setLastOk] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [partial, setPartial] = useState(false);
  const cursor = useRef<string | null>(null);
  const inFlight = useRef(false);

  const poll = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const qs = cursor.current ? `?since=${encodeURIComponent(cursor.current)}` : "";
      const r = await fetch(`/api/live${qs}`, { credentials: "include", cache: "no-store" });
      if (!r.ok) throw new Error(String(r.status));
      const j = await r.json();
      cursor.current = j.cursor;
      setStats(j.stats);
      setEvents((prev) => mergeLiveEvents(prev, j.events ?? []));
      setLastOk(new Date().toISOString());
      setFailed(false);
      setPartial(Array.isArray(j.failed) && j.failed.length > 0);
    } catch {
      setFailed(true);
    } finally {
      inFlight.current = false;
    }
  }, []);

  usePoll(poll, LIVE_POLL_MS);

  return <LiveDashboardView stats={stats} events={events} lastOk={lastOk} failed={failed} partial={partial} onRefresh={() => void poll()} />;
}

export type LiveDashboardViewProps = {
  stats: Stats | null; events: LiveEvent[]; lastOk: string | null; failed: boolean; partial: boolean; onRefresh: () => void;
};

/** התצוגה בלי state — נבדקת ברינדור לשרת (בפאנל אין happy-dom). */
export function LiveDashboardView({ stats, events, lastOk, failed, partial, onRefresh }: LiveDashboardViewProps) {
  const tiles = [
    { label: "דיירים ממתינים", value: stats?.pending_approvals, icon: Users, color: "var(--yellow)", border: "var(--yellow-line)", href: "/tenants" },
    { label: "תקלות פתוחות", value: stats?.open_tickets, icon: Wrench, color: "var(--red)", border: "var(--red-line)", href: "/tickets" },
    { label: "דיווחים לוועד", value: stats?.pending_reports, icon: Receipt, color: "var(--yellow)", border: "var(--yellow-line)", href: "/debt" },
    { label: "ספקים לאימות", value: stats?.supplier_queue, icon: BadgeCheck, color: "var(--blue)", border: "var(--brand-line)", href: "/suppliers" },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {failed ? <WifiOff size={14} style={{ color: "var(--red)" }} /> : <Wifi size={14} style={{ color: lastOk ? "var(--green)" : "var(--text-3)" }} />}
          <span style={{ fontSize: "12px", color: failed ? "var(--red)" : lastOk ? "var(--green)" : "var(--text-3)", fontWeight: 500 }}>
            {failed ? "העדכון נכשל — מנסה שוב" : lastOk ? `מתעדכן כל ${LIVE_POLL_MS / 1000} שניות` : "טוען..."}
          </span>
        </div>
        <button onClick={onRefresh} style={{
          display: "flex", alignItems: "center", gap: "6px", background: "none", border: "1px solid var(--border)",
          borderRadius: "var(--pill)", padding: "6px 10px", fontSize: "12px", color: "var(--text-3)", cursor: "pointer",
        }}>
          <RefreshCw size={12} />רענן
        </button>
      </div>

      {partial && !failed && (
        <div role="status" data-live-partial="" className="card" style={{ padding: "10px 14px", fontSize: "12px", color: "var(--red)", borderColor: "var(--red-line)" }}>
          {LIVE_PARTIAL_TEXT}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))", gap: "8px" }}>
        {tiles.map((t) => {
          const hot = (t.value ?? 0) > 0;
          return (
            <Link key={t.label} href={t.href} style={{ textDecoration: "none" }}>
              <div className="card" style={{ padding: "14px", borderColor: hot ? t.border : "var(--border)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
                  <t.icon size={14} style={{ color: t.color }} />
                  <span style={{ fontSize: "11px", color: "var(--text-3)", letterSpacing: ".06em" }}>{t.label}</span>
                </div>
                <div style={{ fontSize: "26px", fontWeight: 700, color: hot ? t.color : "var(--text)" }}>{t.value ?? "—"}</div>
              </div>
            </Link>
          );
        })}
      </div>

      <div className="card" style={{ padding: "16px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "14px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Bell size={15} style={{ color: "var(--text-2)" }} />
            <span style={{ fontSize: "14px", fontWeight: 600, color: "var(--text)" }}>פיד חי · שעה אחרונה ואילך</span>
          </div>
          {lastOk && <span style={{ fontSize: "11px", color: "var(--text-3)", fontFamily: "var(--mono)" }}>{ago(lastOk)}</span>}
        </div>

        {events.length === 0 ? (
          <div style={{ textAlign: "center", padding: "32px 0" }}>
            <div style={{ fontSize: "13px", color: "var(--text-3)" }}>אין אירועים חדשים</div>
            <div style={{ fontSize: "11px", color: "var(--text-3)", marginTop: "4px" }}>דייר חדש, תקלה, סליקה שנדחתה, שגיאת webhook</div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            {events.map((ev) => {
              const st = TYPE_STYLE[ev.type] ?? { bg: "var(--surface)", color: "var(--text-3)", icon: "•" };
              return (
                <Link key={ev.id} href={ev.href} style={{ textDecoration: "none" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "10px 12px", borderRadius: "12px", background: st.bg, border: `1px solid color-mix(in srgb, ${st.color} 13%, transparent)` }}>
                    <span style={{ fontSize: "18px", flexShrink: 0 }}>{st.icon}</span>
                    <span style={{ flex: 1, fontSize: "13px", color: "var(--text-2)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ev.message}</span>
                    <span style={{ fontSize: "11px", color: "var(--text-3)", fontFamily: "var(--mono)", flexShrink: 0 }}>{ago(ev.at)}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
