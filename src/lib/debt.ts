// src/lib/debt.ts, panel 66: גיל החוב במסך החובות — לפי החיוב הפתוח הוותיק בכל בניין. pure, נבדק לבד.
export interface DebtRow {
  building_id: string; building_name: string;
  open_count: number; open_amount: number;
  approval_count: number; approval_amount: number;
  external_count: number; external_amount: number;
  oldest_open: string | null;
}

export type AgingBucket = "fresh" | "month" | "two" | "old";
export const AGING_LABEL: Record<AgingBucket, string> = { fresh: "עד חודש", month: "חודש עד חודשיים", two: "חודשיים עד שלושה", old: "מעל שלושה חודשים" };

/** כמה ימים מאז החיוב הוותיק → חלון. בלי תאריך — "עד חודש" (חיוב חדש שעוד לא נספר). */
export function agingOf(oldest: string | null, now: number = Date.now()): AgingBucket {
  const t = oldest ? Date.parse(oldest) : NaN;
  if (!Number.isFinite(t)) return "fresh";
  const days = Math.floor((now - t) / 86_400_000);
  return days <= 30 ? "fresh" : days <= 60 ? "month" : days <= 90 ? "two" : "old";
}

/** לכל חלון: כמה בניינים וכמה כסף (החוב של הבניין כולו נספר בחלון של החיוב הוותיק שלו). */
export function debtAging(rows: DebtRow[], now: number = Date.now()): Record<AgingBucket, { count: number; amount: number }> {
  const out: Record<AgingBucket, { count: number; amount: number }> = { fresh: { count: 0, amount: 0 }, month: { count: 0, amount: 0 }, two: { count: 0, amount: 0 }, old: { count: 0, amount: 0 } };
  for (const r of rows) {
    const amount = r.open_amount + r.approval_amount;
    if (r.open_count + r.approval_count <= 0) continue;
    const b = agingOf(r.oldest_open, now);
    out[b].count += 1;
    out[b].amount += amount;
  }
  return out;
}
