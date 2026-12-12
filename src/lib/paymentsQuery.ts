// src/lib/paymentsQuery.ts, panel 66 (הבעלים 12/12: "איפה שיש לייעל תייעל"): תשלומי הדיירים — החיפוש, הסינון והעמודים בשרת,
// על כל התשלומים. עד עכשיו העמוד קרא את 100 האחרונים בלבד וסינן אותם בדפדפן: תשלום ישן לא נמצא בחיפוש, ו"סה״כ שולם" חושב
// רק על ה-100. pure: נבדק לבד.
import { cleanQuery } from "@/lib/people";
import { PAYMENT_FILTERS } from "@/lib/paymentStatus";

export const PAYMENTS_PAGE = 30;
export const PAYMENTS_EXPORT_MAX = 5000;

export type PaymentsQuery = { q: string; status: string; page: number };

const STATUSES = new Set(PAYMENT_FILTERS.map((f) => f.status));

/** מהכתובת: חיפוש נקי (בלי תווים ששוברים את PostgREST), סטטוס מהרשימה בלבד, עמוד 1..500. */
export function parsePaymentsQuery(sp: Record<string, string | string[] | undefined>): PaymentsQuery {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const status = one(sp.status);
  const page = Math.floor(Number(one(sp.p)) || 1);
  return { q: cleanQuery(one(sp.q)), status: STATUSES.has(status) ? status : "", page: Math.min(500, Math.max(1, page)) };
}

/** הכתובת של המסך עם הסינון (בלי ערכי ברירת מחדל). */
export function paymentsHref(f: Partial<PaymentsQuery>, base = "/payments"): string {
  const sp = new URLSearchParams();
  if (f.q) sp.set("q", f.q);
  if (f.status) sp.set("status", f.status);
  if (f.page && f.page > 1) sp.set("p", String(f.page));
  const s = sp.toString();
  return s ? `${base}?${s}` : base;
}

type Q = { eq: (c: string, v: unknown) => Q; in: (c: string, v: readonly unknown[]) => Q; or: (e: string) => Q };

/** הסינון על השאילתה: "זוכה" כולל גם את המצב הישן refunded; החיפוש בשם הבניין ובשם הדייר. */
export function applyPaymentFilters<T extends Q>(query: T, f: Pick<PaymentsQuery, "q" | "status">): T {
  let q: Q = query;
  if (f.status === "credited") q = q.in("status", ["credited", "refunded"]);
  else if (f.status) q = q.eq("status", f.status);
  if (f.q) q = q.or(`building_name.ilike.%${f.q}%,tenant_name.ilike.%${f.q}%`);
  return q as T;
}
