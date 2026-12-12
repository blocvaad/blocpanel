"use client";
// src/components/ui/kitClient.tsx, panel 66: החלקים של המסכים שמגיבים ללחיצה: סינון בגלולות (Seg), חיפוש (SearchField),
// חלון שעולה מלמטה בטלפון ובאמצע במחשב (Sheet), שורה שנפתחת (Disclosure), העתקה (CopyCode) ו"עודכן לפני" (Updated).
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Search, X, Check, Copy, ChevronDown } from "@/components/icons";
import { ago } from "./kit";

export type SegItem<K extends string> = { key: K; label: string; count?: number | null; data?: Record<`data-${string}`, string> };

/** סינון: שורה אחת של גלולות עם המספר, גוללים לצד בטלפון. הנבחרת בסגול. */
export function Seg<K extends string>({ items, value, onChange, label }: { items: SegItem<K>[]; value: K; onChange: (k: K) => void; label: string }) {
  return (
    <div className="seg" role="tablist" aria-label={label}>
      {items.map((it) => {
        const on = it.key === value;
        return (
          <button key={it.key} type="button" role="tab" aria-selected={on} className={on ? "seg-btn on" : "seg-btn"} data-seg={it.key}
            onClick={() => onChange(it.key)} {...it.data}>
            {it.label}
            {typeof it.count === "number" && <span className="n">{it.count.toLocaleString("he-IL")}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** חיפוש: גלולה על המשטח הרך, עם ניקוי. */
export function SearchField({ value, onChange, placeholder, label, data }: {
  value: string; onChange: (v: string) => void; placeholder: string; label: string; data?: Record<`data-${string}`, string>;
}) {
  return (
    <div className="search">
      <Search size={19} />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={label} enterKeyHint="search" {...data} />
      {value && (
        <button type="button" className="search-clear" onClick={() => onChange("")} aria-label="ניקוי החיפוש" data-search-clear="">
          <X size={17} />
        </button>
      )}
    </div>
  );
}

/**
 * חלון: בטלפון עולה מלמטה עם ידית (כמו ב-bloc), במחשב באמצע. Escape וגם לחיצה על הרקע סוגרים (לא בזמן פעולה); המיקוד נכנס
 * לשדה / לכפתור הראשון וחוזר למי שפתח כשנסגר.
 */
export function Sheet({ title, onClose, children, width = 520, busy = false, data }: {
  title: string; onClose: () => void; children: ReactNode; width?: number; busy?: boolean; data?: Record<`data-${string}`, string>;
}) {
  const box = useRef<HTMLDivElement>(null);
  const live = useRef({ busy, onClose });
  live.current = { busy, onClose };
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !live.current.busy) live.current.onClose(); };
    window.addEventListener("keydown", onKey);
    box.current?.querySelector<HTMLElement>("input, textarea, select, button:not([data-modal-close])")?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      if (back && document.contains(back)) back.focus();
    };
  }, []);
  return (
    <div className="sheet-veil" onClick={() => { if (!live.current.busy) live.current.onClose(); }}>
      <div ref={box} dir="rtl" role="dialog" aria-modal="true" aria-label={title} className="sheet" style={{ maxWidth: `${width}px` }}
        onClick={(e) => e.stopPropagation()} {...data}>
        <span className="sheet-grab" aria-hidden />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px" }}>
          <h2 style={{ fontSize: "19px", fontWeight: 800, color: "var(--text)", lineHeight: 1.3 }}>{title}</h2>
          <button type="button" data-modal-close="" onClick={onClose} disabled={busy} aria-label="סגירה"
            style={{ width: "40px", height: "40px", margin: "-6px -6px 0 0", borderRadius: "50%", background: "var(--wash)", border: "none", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, cursor: "pointer" }}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** שורה שנפתחת: הכותרת והערך בשורה, ההסבר / הפרטים נפתחים מתחת. */
export function Disclosure({ lead, title, value, valueTone, meta, children, defaultOpen = false, data }: {
  lead?: ReactNode; title: ReactNode; value?: ReactNode; valueTone?: "red" | "green" | "muted"; meta?: ReactNode; children: ReactNode;
  defaultOpen?: boolean; data?: Record<`data-${string}`, string>;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div style={{ borderBottom: "1px solid var(--hair)" }} {...data}>
      <button type="button" className="row" style={{ borderBottom: "none" }} aria-expanded={open} onClick={() => setOpen((o) => !o)} data-disclosure="">
        {lead !== undefined && <span className="row-lead" aria-hidden>{lead}</span>}
        <span className="row-main">
          <span className="row-title">{title}</span>
          {meta && <span className="row-meta">{meta}</span>}
        </span>
        <span className="row-end">
          {value !== undefined && <span className={valueTone ? `row-value ${valueTone}` : "row-value"}>{value}</span>}
          <ChevronDown size={18} className="row-chev" style={{ transform: open ? "rotate(180deg)" : undefined, transition: "transform .2s" }} />
        </span>
      </button>
      {/* סגור — התוכן נשאר במסמך (hidden), כך שמה שכתוב בו קיים גם לפני הפתיחה */}
      <div hidden={!open} style={{ padding: "0 6px 16px", paddingInlineStart: lead !== undefined ? "46px" : "6px" }} data-disclosure-body="">{children}</div>
    </div>
  );
}

/** קוד (בניין, הזמנה) שאפשר להעתיק בלחיצה. */
export function CopyCode({ code, label = "העתקת הקוד" }: { code: string; label?: string }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(false), 1600);
    return () => clearTimeout(t);
  }, [done]);
  return (
    <button type="button" className="code" aria-label={`${label}: ${code}`} data-copy-code={code}
      style={{ border: "none", cursor: "pointer", gap: "6px" }}
      onClick={(e) => {
        e.preventDefault(); e.stopPropagation();
        navigator.clipboard?.writeText(code).then(() => setDone(true), () => undefined);
      }}>
      {code}{done ? <Check size={14} /> : <Copy size={14} />}
    </button>
  );
}

/** "עודכן לפני דקה" שמתקדם לבד (כל 30 שניות). */
export function Updated({ at, prefix = "עודכן" }: { at: number | null; prefix?: string }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);
  if (!at) return null;
  return <span data-updated="">{prefix} {ago(new Date(at).toISOString())}</span>;
}
