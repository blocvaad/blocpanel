// src/components/charts/svg.tsx, panel 66: הגרפים של הפאנל ב-SVG שלנו, במקום recharts (ספרייה כבדה שנטענה בכל מסך עם גרף).
// בלי hooks ובלי JavaScript בדפדפן: מתאים לעמוד שרת (הסקירה) כמו לרכיב לקוח. הזמן זורם מימין לשמאל, כמו הקריאה בעברית:
// החודש הישן מימין והחדש משמאל. הקו והעמודות בסגול של ה-P; הערך האחרון כתוב על הגרף (בטלפון אין ריחוף).
import type { CSSProperties, ReactNode } from "react";

export type Point = { label: string; value: number };

/** מספר קצר לציר: 950, 1.2K, 184K, 1.3M. */
export function compact(n: number): string {
  const a = Math.abs(n), s = n < 0 ? "-" : "";
  const fix = (v: number, d: number) => v.toFixed(d).replace(/\.0+$/, "");
  if (a < 1000) return s + fix(a, a < 10 && a % 1 ? 1 : 0);
  if (a < 1e6) return s + fix(a / 1000, a < 1e4 ? 1 : 0) + "K";
  return s + fix(a / 1e6, a < 1e7 ? 1 : 0) + "M";
}

/** קצה עליון "עגול" לציר: 1, 2, 2.5, 5 כפול חזקה של 10, לא פחות מהערך. 0 ומטה — 1. */
export function niceMax(v: number): number {
  if (!(v > 0)) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

/** מיקום x של נקודה i מתוך n: מימין לשמאל (rtl), עם שוליים. */
export function xAt(i: number, n: number, w: number, pad: number, rtl = true): number {
  if (n <= 1) return w / 2;
  const step = (w - 2 * pad) / (n - 1);
  return rtl ? w - pad - i * step : pad + i * step;
}

/** קו חלק (monotone) דרך הנקודות, בלי "קפיצות" מעל הערכים. */
export function smoothPath(pts: [number, number][]): string {
  if (pts.length === 0) return "";
  if (pts.length === 1) return `M${pts[0][0]},${pts[0][1]}`;
  const n = pts.length;
  const d: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0] || 1));
  m.push(d[0]);
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2);
  m.push(d[n - 2]);
  let out = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const h = (x1 - x0) / 3;
    out += ` C${(x0 + h).toFixed(1)},${(y0 + m[i] * h).toFixed(1)} ${(x1 - h).toFixed(1)},${(y1 - m[i + 1] * h).toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`;
  }
  return out;
}

/** קו קטן: בתוך שורה או בדופק. tone: סגול על לבן, או לבן על סגול. */
export function Spark({ values, w = 120, h = 28, tone = "brand" }: { values: number[]; w?: number; h?: number; tone?: "brand" | "white" }) {
  if (values.length < 2) return null;
  const max = Math.max(...values), min = Math.min(...values);
  const span = max - min || 1;
  const pts: [number, number][] = values.map((v, i) => [xAt(i, values.length, w, 2), 2 + (h - 4) * (1 - (v - min) / span)]);
  const stroke = tone === "white" ? "#FFFFFF" : "var(--brand)";
  const last = pts[pts.length - 1];
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden data-spark={values.length} style={{ display: "block", overflow: "visible" }}>
      <path d={smoothPath(pts)} fill="none" stroke={stroke} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" opacity={tone === "white" ? 0.95 : 1} />
      <circle cx={last[0]} cy={last[1]} r={3} fill={stroke} />
    </svg>
  );
}

/**
 * גרף שטח: הקו בסגול ומילוי שנעלם למטה; שלושה קווי רשת דקים, הציר בצד ימין, החודשים מתחת, והערך האחרון בבועה.
 * הצורות ב-SVG שנמתח לרוחב (העובי קבוע), והכתב, הנקודה והבועה ב-HTML שממוקם באחוזים: חד בכל רוחב, בלי למדוד את המסך.
 */
export function AreaChart({ id, points, height = 200, format = compact, valueLabel }: {
  id: string; points: Point[]; height?: number; format?: (n: number) => string; valueLabel?: (p: Point) => string;
}) {
  const W = 1000, H = height, top = 34, bottom = 30;
  const axis = 46; // רוחב הציר (פיקסלים) בצד ימין
  const n = points.length;
  const max = niceMax(Math.max(0, ...points.map((p) => p.value)));
  const yPx = (v: number) => top + (H - top - bottom) * (1 - Math.max(0, v) / max);
  // x באחוזים מתוך השטח שמשמאל לציר: הישן מימין, החדש משמאל
  const xPct = (i: number) => (n <= 1 ? 50 : 4 + (92 * (n - 1 - i)) / (n - 1));
  const pts: [number, number][] = points.map((p, i) => [(xPct(i) / 100) * W, yPx(p.value)]);
  const line = smoothPath(pts);
  const area = n > 1 ? `${line} L${pts[n - 1][0].toFixed(1)},${H - bottom} L${pts[0][0].toFixed(1)},${H - bottom} Z` : "";
  const lastP = n ? points[n - 1] : null;
  const bubble = lastP ? (valueLabel ? valueLabel(lastP) : format(lastP.value)) : "";
  const lab: CSSProperties = { position: "absolute", fontSize: "11.5px", color: "var(--text-3)", whiteSpace: "nowrap", lineHeight: 1 };
  return (
    <div className="chart" data-area-chart={n} role="img"
      aria-label={points.map((p) => `${p.label}: ${valueLabel ? valueLabel(p) : format(p.value)}`).join(", ")}
      style={{ position: "relative", height: `${H}px` }}>
      {[0, 0.5, 1].map((f) => (
        <span key={f} aria-hidden style={{ ...lab, right: 0, top: `${top + (H - top - bottom) * f - 6}px` }}>{format(max * (1 - f))}</span>
      ))}
      <div aria-hidden style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: `${axis}px` }}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible" }}>
          <defs>
            <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7605E9" stopOpacity={0.2} />
              <stop offset="100%" stopColor="#7605E9" stopOpacity={0} />
            </linearGradient>
          </defs>
          {[0, 0.5, 1].map((f) => {
            const yy = top + (H - top - bottom) * f;
            return <line key={f} x1={0} x2={W} y1={yy} y2={yy} stroke="var(--hair)" strokeWidth={1} vectorEffect="non-scaling-stroke" />;
          })}
          {area && <path d={area} fill={`url(#${id}-fill)`} />}
          {n > 1 && <path d={line} fill="none" stroke="#7605E9" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />}
        </svg>
        {points.map((p, i) => (
          <span key={p.label + i} style={{ ...lab, bottom: "6px", left: `${xPct(i)}%`, transform: "translateX(-50%)",
            color: i === n - 1 ? "var(--text)" : "var(--text-3)", fontWeight: i === n - 1 ? 700 : 400 }}>{p.label}</span>
        ))}
        {lastP && (
          <>
            <span style={{ position: "absolute", left: `${xPct(n - 1)}%`, top: `${yPx(lastP.value)}px`, width: "12px", height: "12px", borderRadius: "50%",
              background: "#FFFFFF", border: "2.5px solid #7605E9", transform: "translate(-50%,-50%)", boxSizing: "border-box" }} />
            <span data-area-last="" style={{ position: "absolute", left: `${xPct(n - 1)}%`, top: `${Math.max(0, yPx(lastP.value) - 36)}px`,
              transform: `translateX(${xPct(n - 1) < 12 ? "-12%" : "-50%"})`, height: "24px", padding: "0 10px", borderRadius: "12px", background: "#0B0B12",
              color: "#FFFFFF", fontSize: "12.5px", fontWeight: 700, display: "flex", alignItems: "center", whiteSpace: "nowrap" }}>{bubble}</span>
          </>
        )}
      </div>
    </div>
  );
}

/** עמודות: גלולות סגולות; האחרונה מלאה, הקודמות בהירות; הערך מעל כל עמודה (עד 8) או רק מעל האחרונה. HTML בשורה מימין לשמאל. */
export function Bars({ points, height = 180, format = compact, allValues, strong }: {
  points: Point[]; height?: number; format?: (n: number) => string; allValues?: boolean;
  /** איזו עמודה מודגשת: ברירת המחדל האחרונה (ציר זמן); בקטגוריות — מה שחשוב (למשל "דחוף"). */
  strong?: (p: Point, i: number) => boolean;
}) {
  const n = points.length;
  const max = niceMax(Math.max(0, ...points.map((p) => p.value)));
  const showAll = allValues ?? n <= 8;
  const plot = height - 44;
  return (
    <div className="chart" data-bars={n} role="img" aria-label={points.map((p) => `${p.label}: ${format(p.value)}`).join(", ")}
      style={{ display: "flex", alignItems: "flex-end", gap: "6px", height: `${height}px`, borderBottom: "1px solid var(--hair)", paddingBottom: "24px", position: "relative" }}>
      {points.map((p, i) => {
        const lastOne = strong ? strong(p, i) : i === n - 1;
        const h = Math.max(p.value > 0 ? 6 : 0, plot * (Math.max(0, p.value) / max));
        return (
          <div key={p.label + i} aria-hidden style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: "100%", position: "relative" }}>
            {(showAll || lastOne) && (
              <span style={{ fontSize: "12px", fontWeight: lastOne ? 800 : 600, color: lastOne ? "var(--text)" : "var(--text-2)", marginBottom: "5px", whiteSpace: "nowrap" }}>
                {format(p.value)}
              </span>
            )}
            <span style={{ width: "min(46px, 62%)", height: `${h}px`, borderRadius: "12px 12px 6px 6px", background: lastOne ? "#7605E9" : "#D9C2FB" }} />
            <span style={{ position: "absolute", bottom: "-20px", fontSize: "11.5px", whiteSpace: "nowrap", color: lastOne ? "var(--text)" : "var(--text-3)", fontWeight: lastOne ? 700 : 400 }}>
              {p.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export type Part = { label: string; value: number; color: string };

/** טבעת חלקים: קשתות דקות עם רווח, המספר באמצע; המקרא כשורות (בצד במחשב, מתחת בטלפון). */
export function Donut({ parts, size = 168, thickness = 16, center, sub }: { parts: Part[]; size?: number; thickness?: number; center?: ReactNode; sub?: ReactNode }) {
  const total = parts.reduce((s, p) => s + Math.max(0, p.value), 0);
  const r = (size - thickness) / 2, c = 2 * Math.PI * r;
  const live = parts.filter((p) => p.value > 0);
  const gap = live.length > 1 ? 4 : 0;
  let acc = 0;
  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }} data-donut={total}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: "rotate(-90deg)" }} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--wash)" strokeWidth={thickness} />
        {total > 0 && live.map((p) => {
          const len = (p.value / total) * c;
          const dash = Math.max(0, len - gap);
          const el = <circle key={p.label} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={p.color} strokeWidth={thickness}
            strokeDasharray={`${dash} ${c - dash}`} strokeDashoffset={-acc} strokeLinecap={live.length > 1 ? "butt" : "round"} />;
          acc += len;
          return el;
        })}
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center" }}>
        <div style={{ fontSize: "26px", fontWeight: 800, letterSpacing: "-.02em", lineHeight: 1.1 }}>{center ?? total.toLocaleString("he-IL")}</div>
        {sub && <div style={{ fontSize: "12.5px", color: "var(--text-2)", marginTop: "2px" }}>{sub}</div>}
      </div>
    </div>
  );
}

/** חצי קשת (שיעור, אחוז): 0 עד 1, בסגול, והמספר באמצע. */
export function Gauge({ value, size = 200, label, sub }: { value: number; size?: number; label: ReactNode; sub?: ReactNode }) {
  const v = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  const sw = 16, r = (size - sw) / 2, cx = size / 2, cy = size / 2;
  const arc = (f: number) => {
    const a = Math.PI * (1 - f);
    return [cx + r * Math.cos(a), cy - r * Math.sin(a)] as const;
  };
  const [sx, sy] = arc(0), [ex, ey] = arc(1), [vx, vy] = arc(v);
  return (
    <div style={{ position: "relative", width: size, height: size / 2 + 26, flexShrink: 0 }} data-gauge={Math.round(v * 100)}>
      <svg width={size} height={size / 2 + sw / 2} viewBox={`0 0 ${size} ${size / 2 + sw / 2}`} aria-hidden>
        <path d={`M${sx},${sy} A${r},${r} 0 0 1 ${ex},${ey}`} fill="none" stroke="var(--wash)" strokeWidth={sw} strokeLinecap="round" />
        {v > 0 && <path d={`M${sx},${sy} A${r},${r} 0 0 1 ${vx},${vy}`} fill="none" stroke="#7605E9" strokeWidth={sw} strokeLinecap="round" />}
      </svg>
      <div style={{ position: "absolute", insetInline: 0, bottom: 0, textAlign: "center" }}>
        <div style={{ fontSize: "30px", fontWeight: 800, letterSpacing: "-.02em", lineHeight: 1.1 }}>{label}</div>
        {sub && <div style={{ fontSize: "12.5px", color: "var(--text-2)", marginTop: "2px" }}>{sub}</div>}
      </div>
    </div>
  );
}

/** עמודות שוכבות: שורה לכל פריט, השם מימין, הפס והערך; הגבוה ביותר מלא. */
export function HBars({ rows, format = (n: number) => n.toLocaleString("he-IL"), max: maxIn }: {
  rows: { label: string; value: number; sub?: string; color?: string }[]; format?: (n: number) => string; max?: number;
}) {
  const max = maxIn ?? Math.max(1, ...rows.map((r) => r.value));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }} data-hbars={rows.length}>
      {rows.map((r) => (
        <div key={r.label}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: "10px", fontSize: "14px", marginBottom: "6px" }}>
            <span style={{ fontWeight: 600, color: "var(--text)", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {r.label}{r.sub && <span style={{ color: "var(--text-3)", fontWeight: 400 }}> {r.sub}</span>}
            </span>
            <span style={{ fontWeight: 800, flexShrink: 0 }}>{format(r.value)}</span>
          </div>
          <div className="meter"><i style={{ width: `${Math.max(r.value > 0 ? 2 : 0, (r.value / max) * 100)}%`, background: r.color ?? "var(--brand)" }} /></div>
        </div>
      ))}
    </div>
  );
}
