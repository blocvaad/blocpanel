"use client";
// src/components/layout/NotificationCenter.tsx, panel 66 (הבעלים 12/12 21:46: "את כפתור ההתראות הראשי תשדרג אותו משמעותית ובלתי
// רגילה, עם נראות ועיצוב חדש, כולל אייקונים, מידע, התראות לכל מה שחשוב לקבל עליהם מכל הפלטפורמות, ושייפתח במסך מלא עם סגירה").
// מרכז ההתראות: מסך מלא (גם במחשב), עם סגירה בכפתור, ב-Escape ובכפתור "אחורה" של הטלפון. בתוכו, מכל הפלטפורמות:
//   1. הדופק: כמה חדשות, כמה מחכה לטיפול, כמה דחופים וכמה אירועים ב-24 שעות;
//   2. "מחכה לטיפול עכשיו": התורים של דיירים וועד, חברות ניהול, ספקים וכסף (מהמסך החי של bloc, מהתפריט ומבקרת הכסף);
//   3. ההתראות השמורות לפי יום בשעון ישראל, כל אחת עם האייקון של הנושא שלה (לחיצה: נקראה, ופותחת את המסך שלה);
//   4. "פעילות ב-24 השעות האחרונות": מה שקרה בכל הבניינים (דיירים חדשים, תקלות, סליקות שנדחו, webhook).
// סינון לפי פלטפורמה. מה שלא נטען — נאמר בשמו (לא 0 ולא "אין").
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, Inbox, RefreshCw, X } from "@/components/icons";
import { Blank, Pulse, Quiet, Row, Rows, Sec, St, ago } from "@/components/ui/kit";
import { Seg, type SegItem } from "@/components/ui/kitClient";
import { fetchWithTimeout } from "@/lib/clientFetch";
import { can, type PanelRole } from "@/lib/permissions";
import type { LiveEvent } from "@/lib/liveEvents";
import { liveRow } from "@/components/ui/LiveDashboard";
import { moneyHeadline } from "@/components/ui/MoneyBoard";
import {
  BUCKET_LABEL, PLATFORM_LABEL, buildQueues, centerHeadline, dayBucket, eventKind, internalHref, kindOf, openQueues,
  type DayBucket, type Platform, type QueueInput,
} from "@/lib/notifications";
import { iconByName } from "./navIcons";

export interface Notif { id: string; type: string; title: string; content: string; link: string | null; is_read: boolean; created_at: string; }

/** MOD-1: גוף רשימת ההתראות — טוען / לא נטען / אין התראות / השורות ככפתורים (מקלדת), לפי יום. כשיש כבר רשימה, משיכה חוזרת
 *  (כל 30 שניות) או קריאה שנכשלה לא מחליפות אותה ב"טוען..." או ב"לא נטענו". panel 66: כל שורה עם האייקון של הנושא שלה. */
export function BellList({ loading, failed, notifs, onPick, now = Date.now() }: {
  loading: boolean; failed: boolean; notifs: Notif[]; onPick: (n: Notif) => void; now?: number;
}) {
  if (loading && notifs.length === 0) return <Rows><Quiet icon={null}>טוען...</Quiet></Rows>;
  if (failed && notifs.length === 0) return <Rows><Quiet bad data={{ "data-nc-failed": "" }}>ההתראות לא נטענו. נסו שוב בעוד רגע.</Quiet></Rows>;
  if (notifs.length === 0) return <Blank icon={<Inbox size={44} />} title="אין התראות">התראה חדשה על דיווח, ועד או תשלום תופיע כאן.</Blank>;
  let last: DayBucket | null = null;
  return (
    <Rows data={{ "data-nc-list": notifs.length }}>
      {notifs.map((n) => {
        const b = dayBucket(n.created_at, now);
        const head = b !== last ? <div className="rows-label" key={`d-${b}`}>{BUCKET_LABEL[b]}</div> : null;
        last = b;
        const k = kindOf(n.type);
        const Icon = iconByName(k.icon);
        return [
          head,
          <Row key={n.id} onClick={() => onPick(n)} wrap lead={<Icon size={26} />}
            title={n.title} meta={n.content || undefined} time={ago(n.created_at, now)}
            tags={<><St tone={k.urgent ? "danger" : "muted"}>{k.label}</St><span className="st plain">{PLATFORM_LABEL[k.platform]}</span></>}
            end={!n.is_read ? <span className="nc-dot" aria-label="חדשה" /> : undefined}
            style={!n.is_read ? { background: "color-mix(in srgb, var(--brand) 4%, white)" } : undefined}
            data={{ "data-nc-notif": n.type, "data-nc-unread": n.is_read ? "0" : "1" }} />,
        ];
      })}
    </Rows>
  );
}

type Extra = {
  events: LiveEvent[] | null;
  live: QueueInput["live"];
  nav: QueueInput["nav"];
  /** undefined — אין הרשאה לבקרת הכסף (לא מוצג); null — לא נקרא */
  money: number | null | undefined;
  at: number | null;
};

export type NotificationCenterViewProps = {
  notifs: Notif[]; loading: boolean; failed: boolean; extra: Extra; extraLoading: boolean;
  onPick: (n: Notif) => void; onGo: (href: string) => void; onMarkAll: () => void; onRefresh: () => void; onClose: () => void; now?: number;
};

type Filter = "all" | "unread" | Platform;

/** המסך עצמו, בלי קריאות: נבדק ברינדור לשרת. */
export function NotificationCenterView({ notifs, loading, failed, extra, extraLoading, onPick, onGo, onMarkAll, onRefresh, onClose, now = Date.now() }: NotificationCenterViewProps) {
  const [filter, setFilter] = useState<Filter>("all");
  const queues = buildQueues({ live: extra.live, nav: extra.nav, money: extra.money });
  const { open, missing } = openQueues(queues);
  const unread = notifs.filter((n) => !n.is_read).length;
  const events = extra.events ?? [];
  const urgent = events.filter((e) => eventKind(e.type)?.urgent).length + notifs.filter((n) => !n.is_read && kindOf(n.type).urgent).length;
  const head = centerHeadline(unread, { open: open.length, missing: missing.length, loaded: !!extra.at });
  const inPlatform = (p: Platform) => filter === "all" || filter === "unread" || filter === p;
  const shownNotifs = notifs.filter((n) => (filter === "unread" ? !n.is_read : inPlatform(kindOf(n.type).platform)));
  const shownQueues = filter === "unread" ? [] : open.filter((q) => inPlatform(q.platform));
  const shownEvents = filter === "unread" ? [] : events.filter((e) => inPlatform(eventKind(e.type)?.platform ?? "system"));
  const count = (p: Platform) => notifs.filter((n) => kindOf(n.type).platform === p).length
    + open.filter((q) => q.platform === p).length + events.filter((e) => (eventKind(e.type)?.platform ?? "system") === p).length;
  const FILTERS: SegItem<Filter>[] = [
    { key: "all", label: "הכל" },
    { key: "unread", label: "חדשות", count: unread },
    ...(["tenants", "companies", "suppliers", "money", "system"] as Platform[])
      .map((p) => ({ key: p as Filter, label: PLATFORM_LABEL[p], count: count(p) }))
      .filter((f) => (f.count ?? 0) > 0),
  ];

  return (
    <div className="nc-inner">
      <Pulse kicker="מרכז ההתראות, מכל הפלטפורמות" title={head.title} sub={head.sub}
        visual={<span className="nc-bell"><Bell size={58} /></span>}
        data={{ "data-nc-pulse": "" }}
        facts={[
          { label: "חדשות", value: unread.toLocaleString("he-IL"), onClick: () => setFilter("unread"), data: { "data-nc-fact": "unread" } },
          // לא נטען (או נכשל בלי שום תור פתוח שידוע): "—", לא 0
          { label: "מחכים לטיפול", value: !extra.at || (open.length === 0 && missing.length > 0) ? "—" : open.length.toLocaleString("he-IL"), data: { "data-nc-fact": "queues" } },
          { label: "דחופים", value: urgent.toLocaleString("he-IL"), tone: urgent > 0 ? "alert" : undefined, data: { "data-nc-fact": "urgent" } },
          { label: "ב-24 שעות", value: extra.events ? events.length.toLocaleString("he-IL") : "—", data: { "data-nc-fact": "events" } },
        ]}
        actions={
          <>
            {unread > 0 && <button type="button" className="pulse-btn solid" onClick={onMarkAll} data-nc-markall=""><CheckCheck size={18} /> סמן הכל כנקרא</button>}
            <button type="button" className="pulse-btn" onClick={onRefresh} disabled={extraLoading} data-nc-refresh=""><RefreshCw size={17} /> {extraLoading ? "מרענן…" : "רענון"}</button>
          </>
        } />

      <div className="toolbar"><Seg items={FILTERS} value={filter} onChange={setFilter} label="סינון לפי פלטפורמה" /></div>

      {filter !== "unread" && (
        <Sec title="מחכה לטיפול עכשיו" count={shownQueues.length || null} data={{ "data-nc-queues": shownQueues.length }}>
          <Rows>
            {!extra.at && extraLoading ? <Quiet icon={null}>בודק את התורים בכל הפלטפורמות…</Quiet>
              : shownQueues.length === 0 && missing.length === 0 ? <Quiet>שום תור לא מחכה לטיפול{filter === "all" ? "" : " בפלטפורמה הזאת"}.</Quiet>
              : shownQueues.map((q) => {
                const Icon = iconByName(q.icon);
                return (
                  <Row key={q.key} onClick={() => onGo(q.href)} lead={<Icon size={26} />} title={q.label} meta={PLATFORM_LABEL[q.platform]}
                    value={(q.count ?? 0).toLocaleString("he-IL")} valueTone="red" data={{ "data-nc-queue": q.key }} />
                );
              })}
            {missing.length > 0 && filter === "all" && <Quiet bad data={{ "data-nc-missing": "" }}>{`לא נטען כרגע: ${missing.join(", ")}`}</Quiet>}
          </Rows>
        </Sec>
      )}

      <Sec title={filter === "unread" ? "התראות חדשות" : "התראות"} count={shownNotifs.length || null}>
        {filter !== "all" && notifs.length > 0 && shownNotifs.length === 0
          ? <Rows><Quiet>{filter === "unread" ? "אין התראות חדשות. הכל נקרא." : "אין התראות מהפלטפורמה הזאת."}</Quiet></Rows>
          : <BellList loading={loading} failed={failed} notifs={shownNotifs} onPick={onPick} now={now} />}
      </Sec>

      {filter !== "unread" && (
        <Sec title="פעילות ב-24 השעות האחרונות" count={extra.events ? shownEvents.length || null : null} link={{ href: "/live", label: "למסך החי" }}
          hint="מה שקרה בכל הבניינים: דיירים חדשים, תקלות, סליקות שנדחו ושגיאות webhook.">
          <Rows data={{ "data-nc-events": shownEvents.length }}>
            {extra.events === null && !extraLoading ? <Quiet bad>הפעילות לא נטענה מ-bloc.</Quiet>
              : extra.events === null ? <Quiet icon={null}>טוען את הפעילות…</Quiet>
              : shownEvents.length === 0 ? <Quiet icon={null}>לא היה כלום ב-24 השעות האחרונות{filter === "all" ? "" : " בפלטפורמה הזאת"}.</Quiet>
              : shownEvents.slice(0, 40).map((e) => {
                const k = eventKind(e.type);
                const Icon = iconByName(k?.icon ?? "Bell");
                const r = liveRow(e);
                return (
                  <Row key={e.id} onClick={() => onGo(e.href)} wrap lead={<Icon size={26} />} title={r.title} meta={r.meta ?? undefined}
                    value={r.value ?? undefined} time={ago(e.at, now)}
                    tags={k?.urgent ? <St tone="danger">דחוף</St> : undefined} data={{ "data-nc-event": e.type }} />
                );
              })}
          </Rows>
        </Sec>
      )}

      <p className="nc-foot">{extra.at ? `התורים והפעילות עודכנו ${ago(new Date(extra.at).toISOString(), now)}.` : ""} המסך מתעדכן לבד כל 30 שניות כשהוא פתוח.</p>
      <button type="button" className="btn btn-ghost nc-close-bottom" onClick={onClose}>סגירה</button>
    </div>
  );
}

const EMPTY_EXTRA: Extra = { events: null, live: undefined, nav: undefined, money: undefined, at: null };

/** החלון עצמו: מסך מלא, הקריאות של התורים והפעילות (רק כשהוא פתוח), סגירה ב-X, ב-Escape ובכפתור "אחורה". */
export default function NotificationCenter({ role, notifs, loading, failed, onPick, onNavigate, onMarkAll, onRefreshNotifs, onClose }: {
  role: PanelRole; notifs: Notif[]; loading: boolean; failed: boolean;
  onPick: (n: Notif) => void; onNavigate: (href: string, replace: boolean) => void; onMarkAll: () => void; onRefreshNotifs: () => void; onClose: () => void;
}) {
  const [extra, setExtra] = useState<Extra>(EMPTY_EXTRA);
  const [extraLoading, setExtraLoading] = useState(true);
  const closeRef = useRef<HTMLButtonElement>(null);
  const seq = useRef(0), moneySeq = useRef(0);
  const leaving = useRef(false);
  const cb = useRef({ onClose, onNavigate, onPick });
  cb.current = { onClose, onNavigate, onPick };
  const moneyAllowed = can(role, "payments.read");

  const json = async (url: string) => {
    try {
      const r = await fetchWithTimeout(url, { credentials: "include", cache: "no-store" }, 12_000);
      return r.ok ? await r.json() : null;
    } catch { return null; }
  };
  /** התורים והפעילות: המסך החי של bloc (24 שעות) והמונים של התפריט. */
  const loadQueues = useCallback(async () => {
    const my = ++seq.current;
    setExtraLoading(true);
    const since = new Date(Date.now() - 24 * 3600_000).toISOString();
    const [live, nav] = await Promise.all([json(`/api/live?since=${encodeURIComponent(since)}`), json("/api/nav-counts")]);
    if (my !== seq.current) return;
    setExtra((prev) => ({ ...prev, events: live && Array.isArray(live.events) ? live.events : null, live: live ? live.stats ?? null : null, nav: nav ?? null, at: Date.now() }));
    setExtraLoading(false);
  }, []);
  /** בקרת הכסף: קריאה כבדה, רק בפתיחה וברענון ידני, ורק למי שרואה כסף. */
  const loadMoney = useCallback(async () => {
    if (!moneyAllowed) return;
    const my = ++moneySeq.current;
    const m = await json("/api/money");
    if (my !== moneySeq.current) return;
    setExtra((prev) => ({ ...prev, money: m && Array.isArray(m.tiles) ? moneyHeadline(m.tiles).open : null }));
  }, [moneyAllowed]);

  useEffect(() => {
    void loadQueues(); void loadMoney();
    const t = setInterval(() => { if (!document.hidden) void loadQueues(); }, 30_000);
    return () => clearInterval(t);
  }, [loadQueues, loadMoney]);

  // מקלדת, מיקוד, וכפתור "אחורה" של הטלפון סוגר את המסך (ולא יוצא מהעמוד)
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); cb.current.onClose(); } };
    document.addEventListener("keydown", onKey);
    let pushed = false;
    try { window.history.pushState({ ...(window.history.state ?? {}), __panelNotifs: true }, ""); pushed = true; } catch { /* בלי היסטוריה */ }
    const onPop = () => { pushed = false; cb.current.onClose(); };
    window.addEventListener("popstate", onPop);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("popstate", onPop);
      document.body.style.overflow = prevOverflow;
      // נסגר בלי מעבר מסך: מורידים את הרשומה שהוספנו להיסטוריה. במעבר מסך — הניווט מחליף אותה (replace)
      if (pushed && !leaving.current && window.history.state?.__panelNotifs) { try { window.history.back(); } catch { /* */ } }
      if (!leaving.current) opener?.focus?.();
    };
  }, []);

  const go = (href: string) => {
    leaving.current = true;
    const replace = typeof window !== "undefined" && !!window.history.state?.__panelNotifs;
    cb.current.onNavigate(href, replace);
    cb.current.onClose();
  };
  const pick = (n: Notif) => {
    cb.current.onPick(n);
    const href = internalHref(n.link);
    if (href) go(href);
  };

  return (
    <div className="nc" role="dialog" aria-modal="true" aria-label="מרכז ההתראות" data-nc="">
      <div className="nc-bar">
        <span className="nc-title"><Bell size={28} />התראות</span>
        <button type="button" ref={closeRef} className="nc-x" onClick={onClose} aria-label="סגירת ההתראות" data-nc-close=""><X size={22} /></button>
      </div>
      <div className="nc-body">
        <NotificationCenterView notifs={notifs} loading={loading} failed={failed} extra={extra} extraLoading={extraLoading}
          onPick={pick} onGo={go} onMarkAll={onMarkAll} onRefresh={() => { void loadQueues(); void loadMoney(); onRefreshNotifs(); }} onClose={onClose} />
      </div>
    </div>
  );
}
