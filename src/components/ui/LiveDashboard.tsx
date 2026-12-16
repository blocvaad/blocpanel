"use client";
// פיד חי: משיכה מ-/api/live כל דקה, רק כשהלשונית גלויה (usePoll; לא Realtime עם anon; ראה lib/liveEvents).
// panel 66 (הבעלים 12/12: "מבנה חדש לגמרי"): הדופק אומר מה קורה עכשיו במשפט (תקלות דחופות קודם), ארבעת המונים הם העובדות
// שלו (קישור למסך שמטפל), והפיד הוא שורות על קווים לפי זמן: ב-5 הדקות האחרונות, בשעה האחרונה, מוקדם יותר. סינון לפי סוג.
// אמינות: בקשה שנתקעה נקטעת אחרי 12 שניות (lib/clientFetch), כדי שלא תחסום את הסבבים הבאים.
import { useState, useRef, useCallback } from "react";
import { AlertOctagon, CreditCard, RefreshCw, ShieldAlert, UserPlus, Wrench } from "@/components/icons";
import { usePoll } from "@/hooks/usePoll";
import { fetchWithTimeout } from "@/lib/clientFetch";
import { mergeLiveEvents, LIVE_POLL_MS, type LiveEvent, type LiveEventType } from "@/lib/liveEvents";
import { Pulse, Quiet, Row, Rows, Sec, St, ago } from "./kit";
import { Seg, Updated, type SegItem } from "./kitClient";

// null — המונה לא נטען ב-bloc (בכרטיס "—", לא 0).
interface Stats { pending_approvals: number | null; open_tickets: number | null; pending_reports: number | null; supplier_queue: number | null }

/** א3-1: חלק מהקריאות נכשלו ב-bloc בסבב הזה. אירועים שלא נטענו ייקלטו בסבב הבא (bloc לא מקדם את ה-cursor). */
export const LIVE_PARTIAL_TEXT = "חלק מהנתונים לא נטענו מ-bloc. מה שמסומן בקו (—) לא ידוע כרגע, ואירועים שחסרו יגיעו בעדכון הבא.";

/** בקשה אחת לא מחכה יותר מזה (הסבב הבא בעוד דקה). */
export const LIVE_FETCH_TIMEOUT_MS = 12_000;

export type LiveKind = "all" | "people" | "tickets" | "money";
const KIND_OF: Record<LiveEventType, Exclude<LiveKind, "all">> = {
  new_tenant: "people", urgent_ticket: "tickets", new_ticket: "tickets", declined_payment: "money", webhook_error: "money",
};
const ICON_OF: Record<LiveEventType, typeof Wrench> = {
  new_tenant: UserPlus, urgent_ticket: AlertOctagon, new_ticket: Wrench, declined_payment: CreditCard, webhook_error: ShieldAlert,
};

/** איזה חלון זמן: 0 — ב-5 הדקות האחרונות, 1 — בשעה האחרונה, 2 — מוקדם יותר. */
export function liveBucket(at: string, now: number): 0 | 1 | 2 {
  const age = now - new Date(at).getTime();
  if (!Number.isFinite(age) || age < 5 * 60_000) return 0;
  return age < 3_600_000 ? 1 : 2;
}
const BUCKET_LABEL = ["ב-5 הדקות האחרונות", "בשעה האחרונה", "מוקדם יותר"] as const;

/** איך אירוע נראה בשורה: הפרט (שם הדייר, כותרת התקלה) הוא הכותרת, וסוג האירוע והבניין מתחת. סליקה: הסוג בכותרת והסכום בסוף.
 *  אירוע ישן בלי החלקים (bloc/route לפני panel 66): המשפט המלא בכותרת. */
export function liveRow(ev: LiveEvent): { title: string; meta: string | null; value: string | null } {
  if (!ev.kind) return { title: ev.message, meta: null, value: null };
  if (ev.type === "declined_payment") return { title: ev.kind, meta: ev.place ?? null, value: ev.detail ?? null };
  if (!ev.detail) return { title: ev.kind, meta: ev.place ?? null, value: null };
  return { title: ev.detail, meta: [ev.kind, ev.place].filter(Boolean).join(" · "), value: null };
}

/** הכותרת של הדופק: מה קורה עכשיו, במשפט אחד. "שקט" נאמר רק כשכל המקורות נטענו (חלקי — לא "שקט"). */
export function liveHeadline(events: LiveEvent[], lastOk: string | null, failed: boolean, partial = false): string {
  if (!lastOk) return failed ? "המסך החי לא נטען" : "טוען את מה שקורה עכשיו…";
  const urgent = events.filter((e) => e.type === "urgent_ticket").length;
  if (urgent > 0) return urgent === 1 ? "תקלה דחופה בפיד" : `${urgent} תקלות דחופות בפיד`;
  if (events.length === 0) return partial ? "לא כל המקורות נטענו כרגע" : "שקט כרגע";
  return events.length === 1 ? "אירוע אחד מהשעה האחרונה" : `${events.length} אירועים מהשעה האחרונה`;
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
      const r = await fetchWithTimeout(`/api/live${qs}`, { credentials: "include", cache: "no-store" }, LIVE_FETCH_TIMEOUT_MS);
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
  /** לבדיקות: "עכשיו" קבוע. */
  now?: number;
};

const num = (v: number | null | undefined) => (v === null || v === undefined ? "—" : v.toLocaleString("he-IL"));

/** התצוגה בלי state של נתונים — נבדקת ברינדור לשרת (בפאנל אין happy-dom). */
export function LiveDashboardView({ stats, events, lastOk, failed, partial, onRefresh, now = Date.now() }: LiveDashboardViewProps) {
  const [kind, setKind] = useState<LiveKind>("all");
  const count = (k: Exclude<LiveKind, "all">) => events.filter((e) => KIND_OF[e.type] === k).length;
  const shown = kind === "all" ? events : events.filter((e) => KIND_OF[e.type] === kind);
  const KINDS: SegItem<LiveKind>[] = [
    { key: "all", label: "הכל", count: events.length },
    { key: "people", label: "דיירים", count: count("people") },
    { key: "tickets", label: "תקלות", count: count("tickets") },
    { key: "money", label: "כסף", count: count("money") },
  ];
  const facts = [
    { label: "דיירים ממתינים", value: stats?.pending_approvals, href: "/tenants" },
    { label: "תקלות פתוחות", value: stats?.open_tickets, href: "/tickets" },
    { label: "דיווחים לוועד", value: stats?.pending_reports, href: "/debt" },
    { label: "ספקים לאימות", value: stats?.supplier_queue, href: "/suppliers" },
  ].map((f) => ({ label: f.label, href: f.href, value: num(f.value), tone: (f.value ?? 0) > 0 ? ("alert" as const) : undefined, data: { "data-live-stat": f.label } }));

  let lastBucket = -1;
  return (
    <div className="stack" data-live="">
      <Pulse live={!failed && !!lastOk} kicker={failed ? "העדכון נכשל, מנסה שוב" : lastOk ? `חי, מתעדכן כל ${LIVE_POLL_MS / 1000} שניות` : "מתחבר…"}
        title={liveHeadline(events, lastOk, failed, partial)}
        sub={failed ? "המספרים והפיד הם מהעדכון האחרון שהצליח." : "דיירים חדשים, תקלות, סליקות שנדחו ושגיאות webhook, ברגע שהם קורים."}
        facts={facts}
        data={{ "data-live-failed": failed ? "1" : "0" }}
        actions={
          <>
            <button type="button" className="pulse-btn" onClick={onRefresh} data-live-refresh=""><RefreshCw size={17} /> רענון</button>
            {lastOk && <span style={{ alignSelf: "center", fontSize: "13px", color: "rgba(255,255,255,.82)" }}><Updated at={Date.parse(lastOk)} /></span>}
          </>
        } />

      {partial && !failed && (
        <Rows><Quiet bad data={{ "data-live-partial": "" }}>{LIVE_PARTIAL_TEXT}</Quiet></Rows>
      )}

      <Sec title="הפיד" count={events.length || null} hint={events.length > 0 ? "החדשים למעלה. לחיצה על אירוע פותחת את המסך שמטפל בו." : undefined}>
        {events.length > 0 && <div className="toolbar"><Seg items={KINDS} value={kind} onChange={setKind} label="סוג האירוע" /></div>}
        <Rows data={{ "data-live-feed": shown.length }}>
          {events.length === 0 ? (
            <Quiet icon={null}>{lastOk ? "אין אירועים חדשים. דייר חדש, תקלה, סליקה שנדחתה או שגיאת webhook יופיעו כאן מיד." : "הפיד נטען…"}</Quiet>
          ) : shown.length === 0 ? (
            <Quiet icon={null}>אין כרגע אירועים מהסוג הזה.</Quiet>
          ) : shown.map((ev) => {
            const b = liveBucket(ev.at, now);
            const head = b !== lastBucket ? <div className="rows-label" key={`b${b}`}>{BUCKET_LABEL[b]}</div> : null;
            lastBucket = b;
            const Icon = ICON_OF[ev.type] ?? Wrench;
            const r = liveRow(ev);
            return [
              head,
              <Row key={ev.id} href={ev.href} wrap lead={<Icon size={21} />} title={r.title} meta={r.meta ?? undefined}
                value={r.value ?? undefined} time={ago(ev.at, now)}
                tags={ev.type === "urgent_ticket" ? <St tone="danger">דחוף</St> : undefined}
                data={{ "data-live-event": ev.type }} />,
            ];
          })}
        </Rows>
      </Sec>
    </div>
  );
}
