// src/components/ui/kit.tsx, panel 66 (הבעלים 12/12: "אני רוצה מבנה חדש לגמרי" בכל הקטגוריות): החלקים של המסכים בפנים.
// הדופק (Pulse): הדבר הבולט היחיד בכל מסך, בסגול של ה-P: מה המצב במשפט, ועד ארבעה מספרים. השאר שקט: מקטע עם כותרת (Sec),
// שורות על קווים דקים (Rows / Row) במקום כרטיסים, ספר מספרים (Ledger / Lg) במקום ריבועים, ושורה שקטה כשאין מה להראות (Quiet).
// בלי hooks: מתאים גם לעמוד שרת (הסקירה) וגם לרכיב לקוח. הפעולות (סינון, חיפוש) — ב-./kitClient.
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { ChevronLeft, CheckCircle } from "@/components/icons";

type Data = Record<`data-${string}`, string | number | undefined>;

export type PulseFact = { value: ReactNode; label: string; href?: string; onClick?: () => void; tone?: "alert"; data?: Data };

/** הראש של המסך: kicker קטן, הכותרת (מה המצב), שורה מתחתיה, ויזואל בצד (טבעת, קו), עד ארבע עובדות ופעולות. */
export function Pulse({ kicker, title, sub, visual, facts, actions, live, data }: {
  kicker?: ReactNode; title: ReactNode; sub?: ReactNode; visual?: ReactNode; facts?: PulseFact[]; actions?: ReactNode;
  /** נקודה חיה ליד ה-kicker (מסך שמתעדכן לבד). */
  live?: boolean;
  data?: Data;
}) {
  return (
    <section className="pulse" data-pulse="" {...data}>
      <div className="pulse-top">
        <div style={{ minWidth: 0 }}>
          {(kicker || live) && <div className="pulse-kicker">{live && <span className="pulse-live" aria-hidden />}{kicker}</div>}
          <h2 className="pulse-title" data-pulse-title="">{title}</h2>
          {sub && <p className="pulse-sub" data-pulse-sub="">{sub}</p>}
        </div>
        {visual && <div className="pulse-visual" aria-hidden>{visual}</div>}
      </div>
      {facts && facts.length > 0 && (
        <div className="pulse-facts">
          {facts.map((f) => {
            const inner = <><b style={f.tone === "alert" ? { color: "#FFE2E2" } : undefined}>{f.value}</b><span>{f.label}</span></>;
            if (f.href) return <Link key={f.label} href={f.href} className="pulse-fact" data-pulse-fact={f.label} {...f.data}>{inner}</Link>;
            if (f.onClick) return (
              <button key={f.label} type="button" onClick={f.onClick} className="pulse-fact" data-pulse-fact={f.label} {...f.data}
                style={{ background: "none", border: "none", textAlign: "start", font: "inherit", cursor: "pointer" }}>{inner}</button>
            );
            return <div key={f.label} className="pulse-fact" data-pulse-fact={f.label} {...f.data}>{inner}</div>;
          })}
        </div>
      )}
      {actions && <div className="pulse-actions">{actions}</div>}
    </section>
  );
}

/** טבעת לבנה בדופק: כמה מתוך כמה (למשל בדיקות שעברו). total 0 — טבעת מלאה. */
export function Ring({ value, total, size = 68, children }: { value: number; total: number; size?: number; children?: ReactNode }) {
  const r = (size - 8) / 2, c = 2 * Math.PI * r;
  const frac = total > 0 ? Math.min(1, Math.max(0, value / total)) : 1;
  return (
    <div style={{ position: "relative", width: size, height: size }} data-ring={`${value}/${total}`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,.24)" strokeWidth={6} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round"
          strokeDasharray={`${c * frac} ${c}`} />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "15px", fontWeight: 800, color: "#FFFFFF" }}>
        {children}
      </div>
    </div>
  );
}

/** מקטע: כותרת, מספר, הסבר קצר וקישור/פעולה בצד; התוכן בלי קופסה. */
export function Sec({ title, count, hint, link, action, id, children, data }: {
  title: ReactNode; count?: number | string | null; hint?: ReactNode; link?: { href: string; label: string }; action?: ReactNode;
  id?: string; children: ReactNode; data?: Data;
}) {
  return (
    <section className="sec" id={id} aria-label={typeof title === "string" ? title : undefined} {...data}>
      <div className="sec-head">
        <h2 className="sec-title">{title}{count !== undefined && count !== null && <> <span className="sec-count">{count}</span></>}</h2>
        {link ? <Link href={link.href} className="sec-link">{link.label}<ChevronLeft size={15} /></Link> : action}
      </div>
      {hint && <p className="sec-hint">{hint}</p>}
      {children}
    </section>
  );
}

export function Rows({ children, flush = false, label, data }: { children: ReactNode; flush?: boolean; label?: string; data?: Data }) {
  return <div className={flush ? "rows flush" : "rows"} aria-label={label} {...data}>{children}</div>;
}

/** שורה: אייקון/אות בהתחלה, כותרת ושורת פרטים, תגיות, ובסוף ערך, זמן וחץ. קישור, כפתור, או סתם שורה. */
export function Row({ href, onClick, lead, title, meta, tags, value, valueTone, time, chev, wrap = false, end, data, label, style }: {
  href?: string; onClick?: () => void; lead?: ReactNode; title: ReactNode; meta?: ReactNode; tags?: ReactNode;
  value?: ReactNode; valueTone?: "red" | "green" | "muted"; time?: ReactNode; chev?: boolean; wrap?: boolean; end?: ReactNode;
  data?: Data; label?: string; style?: CSSProperties;
}) {
  const showChev = chev ?? !!(href || onClick);
  const body = (
    <>
      {lead !== undefined && <span className="row-lead" aria-hidden>{lead}</span>}
      <span className="row-main">
        <span className={wrap ? "row-title wrap" : "row-title"}>{title}</span>
        {meta && <span className="row-meta">{meta}</span>}
        {tags && <span className="row-tags">{tags}</span>}
      </span>
      {(value !== undefined || time || end || showChev) && (
        <span className="row-end">
          {end}
          {value !== undefined && time ? (
            <span className="row-vt">
              <span className={valueTone ? `row-value ${valueTone}` : "row-value"}>{value}</span>
              <span className="row-time">{time}</span>
            </span>
          ) : (
            <>
              {value !== undefined && <span className={valueTone ? `row-value ${valueTone}` : "row-value"}>{value}</span>}
              {time && <span className="row-time">{time}</span>}
            </>
          )}
          {showChev && <ChevronLeft size={18} className="row-chev" />}
        </span>
      )}
    </>
  );
  if (href) return <Link href={href} className="row" aria-label={label} style={style} {...data}>{body}</Link>;
  if (onClick) return <button type="button" className="row" aria-label={label} onClick={onClick} style={style} {...data}>{body}</button>;
  return <div className="row" aria-label={label} style={style} {...data}>{body}</div>;
}

/** ספר מספרים: מספרים על קווים דקים, שניים בשורה בטלפון. */
export function Ledger({ cols = 4, children, label, data }: { cols?: 2 | 3 | 4; children: ReactNode; label?: string; data?: Data }) {
  return <div className={cols === 4 ? "ledger" : `ledger c${cols}`} aria-label={label} {...data}>{children}</div>;
}

export function Lg({ label, icon, value, tone, sub, href, spark, data }: {
  label: string; icon?: ReactNode; value: ReactNode; tone?: "red" | "muted" | "green"; sub?: ReactNode; href?: string; spark?: ReactNode; data?: Data;
}) {
  const inner = (
    <>
      <span className="lg-label">{icon}{label}</span>
      <span className={tone ? `lg-num ${tone}` : "lg-num"} data-stat={label}>{value}</span>
      {sub && <span className="lg-sub">{sub}</span>}
      {spark && <span className="lg-spark">{spark}</span>}
    </>
  );
  return href
    ? <Link href={href} className="lg" {...data}>{inner}</Link>
    : <div className="lg" {...data}>{inner}</div>;
}

/** שורה שקטה: תור ריק, הכל תקין, או "לא נטען" (bad, באדום). */
export function Quiet({ children, bad = false, icon, data }: { children: ReactNode; bad?: boolean; icon?: ReactNode; data?: Data }) {
  return (
    <div className={bad ? "quiet bad" : "quiet"} role={bad ? "alert" : "status"} {...data}>
      {icon === undefined ? (bad ? null : <CheckCircle size={20} />) : icon}
      <span>{children}</span>
    </div>
  );
}

/** מסך ריק באמת (אין בכלל): אייקון אפור, משפט, ומה אפשר לעשות. */
export function Blank({ icon, title, children, data }: { icon?: ReactNode; title?: ReactNode; children?: ReactNode; data?: Data }) {
  return (
    <div className="blank" {...data}>
      {icon}
      {title && <b>{title}</b>}
      {children}
    </div>
  );
}

/** מצב: נקודה צבעונית ומילה, בגלולה אפורה (אדום רק לסכנה). */
export function St({ tone = "muted", children, data }: { tone?: "ok" | "wait" | "danger" | "info" | "muted"; children: ReactNode; data?: Data }) {
  return <span className={tone === "muted" ? "st" : `st ${tone}`} {...data}>{children}</span>;
}

/** האות הראשונה של שם, לעיגול של אדם / חברה. */
export function initial(name: string | null | undefined): string {
  const t = (name ?? "").trim();
  return t ? Array.from(t)[0] : "?";
}

export function Avatar({ name, small = false }: { name: string | null | undefined; small?: boolean }) {
  return <span className={small ? "avatar sm" : "avatar"} aria-hidden>{initial(name)}</span>;
}

/** ₪ עם פסיקים. */
export function ils(n: unknown): string {
  const v = Number(n ?? 0);
  return `₪${(Number.isFinite(v) ? v : 0).toLocaleString("he-IL")}`;
}

/** "לפני X": דקות, שעות, ימים; מעל שבוע — התאריך. */
export function ago(iso: string | null | undefined, now: number = Date.now()): string {
  if (!iso) return "";
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return "";
  const s = Math.max(0, (now - t) / 1000);
  if (s < 60) return "עכשיו";
  if (s < 3600) { const m = Math.floor(s / 60); return m === 1 ? "לפני דקה" : `לפני ${m} דקות`; }
  if (s < 86400) { const h = Math.floor(s / 3600); return h === 1 ? "לפני שעה" : h === 2 ? "לפני שעתיים" : `לפני ${h} שעות`; }
  const d = Math.floor(s / 86400);
  if (d === 1) return "אתמול";
  if (d < 7) return `לפני ${d} ימים`;
  return new Date(t).toLocaleDateString("he-IL", { timeZone: "Asia/Jerusalem", day: "numeric", month: "numeric", year: "2-digit" });
}
