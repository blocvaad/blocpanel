// src/lib/documents.ts — bloc LAUNCH-3a (שלב 11, החלטות 778–786): "מסמכים" בפאנל — הקבלות שהוועדים הנפיקו, והחשבוניות שעסקים נתנו.
//
// כשמישהו מתלונן (דייר, ועד, חברת ניהול, ספק) — הצוות מוצא את המסמך: לפי בניין, חברה, ספק, תאריכים, מספר, קוד אימות, סוג ומצב.
// אין כאן קריאה למסד: הכל דרך bloc החתום (/api/internal/documents).
//   • הרשימה — כל התפקידים (documents.read): בלי שמות של אנשים (הדירה בלבד), מספר עוסק מקוצר. החלטה 782, הבעלים 29/11.
//   • פתיחה — admin וסופר-אדמין (documents.open): המסמך המלא / הקובץ (קישור ל-5 דקות). נרשמת ב-bloc לפני שהמסמך יוצא, וביומן הפאנל.
// כאן: הצורות, הבדיקה של מה ש-bloc מחזיר, הסינון מהכתובת, הבקשות והמילים. pure.
// bloc LAUNCH-3b (SQL 284): גם הזמנות עבודה ואישורי תשלום לספקים (והביטולים שלהם) — כל ספר במספור משלו לכל בניין; ברשימה בלי שמות.
import { CONNECTION_CODES } from "@/lib/moneyActions";

export type DocTab = "issued" | "received";
export type IssuedKind = "receipt" | "receipt_cancel" | "work_order" | "work_order_cancel" | "supplier_payment" | "supplier_payment_cancel";
export const ISSUED_KINDS: readonly IssuedKind[] = ["receipt", "receipt_cancel", "work_order", "work_order_cancel", "supplier_payment", "supplier_payment_cancel"];
export const isIssuedKind = (v: unknown): v is IssuedKind => typeof v === "string" && (ISSUED_KINDS as readonly string[]).includes(v);
/** ביטול (של קבלה, הזמנה או אישור) — מוצג עם מינוס. */
export const isCancelKind = (k: IssuedKind): boolean => k.endsWith("_cancel");
export type ReceivedSource = "supplier" | "expense";

export const KIND_LABEL: Record<IssuedKind, string> = {
  receipt: "קבלה", receipt_cancel: "ביטול קבלה", work_order: "הזמנת עבודה", work_order_cancel: "ביטול הזמנת עבודה",
  supplier_payment: "אישור תשלום לספק", supplier_payment_cancel: "ביטול אישור תשלום",
};
/** לסינון — ברבים. */
export const KIND_FILTER_LABEL: Record<IssuedKind, string> = {
  receipt: "קבלות", receipt_cancel: "ביטולי קבלות", work_order: "הזמנות עבודה", work_order_cancel: "ביטולי הזמנות",
  supplier_payment: "אישורי תשלום לספקים", supplier_payment_cancel: "ביטולי אישורי תשלום",
};
export const METHOD_LABEL: Record<string, string> = {
  cash: "מזומן", cheque: "צ׳ק", check: "צ׳ק", transfer: "העברה", bank_transfer: "העברה", bit: "ביט", card: "כרטיס (מקוון)", company: "דרך חברת הניהול", manual: "סומן על ידי הוועד", other: "אחר",
};
export const LEVEL_LABEL: Record<string, string> = {
  committee_checked: "הוועד בדק", provider_confirmed: "חברת הסליקה אישרה", company_collected: "חברת הניהול גבתה",
};
export const DOC_TYPE_LABEL: Record<string, string> = {
  tax_invoice: "חשבונית מס", tax_invoice_receipt: "חשבונית מס קבלה", receipt: "קבלה", invoice: "חשבון עסקה", other: "מסמך אחר",
};
export const SOURCE_LABEL: Record<ReceivedSource, string> = { supplier: "ספק צירף לתשלום", expense: "ועד צירף להוצאה" };
export const UPLOADER_LABEL: Record<string, string> = { supplier: "הספק", committee: "הוועד", management: "חברת הניהול" };

export interface IssuedItem {
  id: string; kind: IssuedKind; number: number
  building: { id: string; name: string | null; city: string | null }
  company: { id: string; name: string | null } | null
  amount_agorot: number; issued_at: string; received_on: string | null; unit_label: string | null
  cancelled: boolean; cancels_number: number | null; method: string | null; level: string | null; verify_code: string; late: boolean
}
export interface ReceivedItem {
  id: string; source: ReceivedSource
  building: { id: string; name: string | null; city: string | null }
  company: { id: string; name: string | null } | null
  supplier: { id: string; name: string | null } | null
  vendor: string | null
  /** null — קבלה של הוצאה שצורפה בלי הפרטים שעליה */
  document_type: string | null; number: string | null; document_date: string | null; amount_agorot: number | null
  business_id_masked: string | null; has_allocation: boolean; allocation_missing: boolean
  uploaded_role: string; created_at: string
}

export interface DocFilter {
  tab: DocTab
  building: string | null; company: string | null; supplier: string | null
  from: string | null; to: string | null
  number: number | null; code: string | null
  kind: IssuedKind | null; status: "all" | "valid" | "cancelled"
  source: ReceivedSource | null; type: string | null; noAllocation: boolean
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** קוד אימות של bloc: 10 תווים, בלי 0, O, 1 ו-I (כמו normalizeVerifyCode ב-bloc). */
export const VERIFY_CODE = /^[A-HJ-NP-Z2-9]{10}$/;
/** קוד שהוקלד (רווחים, מקפים, אותיות קטנות) → הקוד, או null. */
export function normalizeCode(input: string): string | null {
  const c = input.toUpperCase().replace(/[\s-]/g, "");
  return VERIFY_CODE.test(c) ? c : null;
}
const DAY = /^\d{4}-\d{2}-\d{2}$/;
type Row = Record<string, unknown>;
const obj = (v: unknown): Row | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Row) : null);
const str = (v: unknown): string | null => (typeof v === "string" ? v : null);
const int = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? Math.trunc(v) : null);

/** הסינון מהכתובת (?tab&building&company&supplier&from&to&number&code&kind&status&source&type&noalloc). מה שלא תקין — נזרק. */
export function docFilterOf(sp: Record<string, string | string[] | undefined>): DocFilter {
  const one = (k: string) => { const v = sp[k]; return typeof v === "string" ? v.trim() : Array.isArray(v) ? (v[0] ?? "").trim() : ""; };
  const id = (k: string) => (UUID.test(one(k)) ? one(k).toLowerCase() : null);
  const day = (k: string) => (DAY.test(one(k)) ? one(k) : null);
  const n = Number(one("number"));
  const kind = one("kind");
  const status = one("status");
  const source = one("source");
  const type = one("type");
  const code = one("code").toUpperCase().replace(/[\s-]/g, "");
  return {
    tab: one("tab") === "received" ? "received" : "issued",
    building: id("building"), company: id("company"), supplier: id("supplier"), from: day("from"), to: day("to"),
    number: one("number") && Number.isInteger(n) && n >= 1 && n <= 999_999_999 ? n : null,
    code: VERIFY_CODE.test(code) ? code : null,
    kind: isIssuedKind(kind) ? kind : null,
    status: status === "valid" || status === "cancelled" ? status : "all",
    source: source === "supplier" || source === "expense" ? source : null,
    type: Object.prototype.hasOwnProperty.call(DOC_TYPE_LABEL, type) ? type : null,
    noAllocation: one("noalloc") === "1",
  };
}

/** הכתובת של המסך / של ה-API לסינון (רק מה שנבחר). */
export function docQuery(f: DocFilter): string {
  const q = new URLSearchParams();
  q.set("tab", f.tab);
  if (f.building) q.set("building", f.building);
  if (f.company) q.set("company", f.company);
  if (f.from) q.set("from", f.from);
  if (f.to) q.set("to", f.to);
  if (f.tab === "issued") {
    if (f.number !== null) q.set("number", String(f.number));
    if (f.code) q.set("code", f.code);
    if (f.kind) q.set("kind", f.kind);
    if (f.status !== "all") q.set("status", f.status);
  } else {
    if (f.supplier) q.set("supplier", f.supplier);
    if (f.source) q.set("source", f.source);
    if (f.type) q.set("type", f.type);
    if (f.noAllocation) q.set("noalloc", "1");
  }
  return q.toString();
}

/** הבקשה ל-bloc לרשימה. */
export function docListBody(f: DocFilter): Record<string, unknown> {
  const common = {
    ...(f.building ? { building_id: f.building } : {}), ...(f.company ? { company_id: f.company } : {}),
    ...(f.from ? { from: f.from } : {}), ...(f.to ? { to: f.to } : {}),
  };
  if (f.tab === "issued") {
    return {
      action: "list", status: f.status, ...common,
      ...(f.kind ? { kind: f.kind } : {}), ...(f.number !== null ? { number: f.number } : {}), ...(f.code ? { code: f.code } : {}),
    };
  }
  return {
    action: "received_list", ...common,
    ...(f.supplier ? { supplier_id: f.supplier } : {}), ...(f.source ? { source: f.source } : {}), ...(f.type ? { type: f.type } : {}),
    ...(f.noAllocation ? { allocation_missing: true } : {}),
  };
}

const building = (v: unknown) => { const b = obj(v); return b && str(b.id) ? { id: str(b.id)!, name: str(b.name), city: str(b.city) } : null; };
const named = (v: unknown) => { const c = obj(v); return c && str(c.id) ? { id: str(c.id)!, name: str(c.name) } : null; };

function issuedItem(v: unknown): IssuedItem | null {
  const o = obj(v);
  const b = o ? building(o.building) : null;
  if (!o || !b || !str(o.id) || !isIssuedKind(o.kind) || int(o.number) === null || int(o.amount_agorot) === null || !str(o.issued_at)) return null;
  return {
    id: str(o.id)!, kind: o.kind, number: int(o.number)!, building: b, company: named(o.company), amount_agorot: int(o.amount_agorot)!,
    issued_at: str(o.issued_at)!, received_on: str(o.received_on), unit_label: str(o.unit_label), cancelled: o.cancelled === true,
    cancels_number: int(o.cancels_number), method: str(o.method), level: str(o.level), verify_code: str(o.verify_code) ?? "", late: o.late === true,
  };
}
function receivedItem(v: unknown): ReceivedItem | null {
  const o = obj(v);
  const b = o ? building(o.building) : null;
  // סוג — חובה בחשבונית של ספק; בהוצאה — יכול להיות ריק (קבלה שצורפה בלי הפרטים)
  if (!o || !b || !str(o.id) || (o.source !== "supplier" && o.source !== "expense") || (o.source === "supplier" && !str(o.document_type)) || !str(o.created_at)) return null;
  return {
    id: str(o.id)!, source: o.source, building: b, company: named(o.company), supplier: named(o.supplier), vendor: str(o.vendor),
    document_type: str(o.document_type), number: str(o.number), document_date: str(o.document_date), amount_agorot: int(o.amount_agorot),
    business_id_masked: str(o.business_id_masked), has_allocation: o.has_allocation === true, allocation_missing: o.allocation_missing === true,
    uploaded_role: str(o.uploaded_role) ?? "supplier", created_at: str(o.created_at)!,
  };
}

/** התשובה של bloc לרשימה — או null כשהיא לא בצורה המוכרת (גרסה ישנה של bloc). */
export function parseIssuedList(data: unknown): { items: IssuedItem[]; truncated: boolean; failures7d: number | null } | null {
  const o = obj(data);
  if (!o || o.ok !== true || !Array.isArray(o.items)) return null;
  return { items: o.items.map(issuedItem).filter((x): x is IssuedItem => !!x), truncated: o.truncated === true, failures7d: int(o.failures_7d) };
}
export function parseReceivedList(data: unknown): { items: ReceivedItem[]; truncated: boolean } | null {
  const o = obj(data);
  if (!o || o.ok !== true || !Array.isArray(o.items)) return null;
  return { items: o.items.map(receivedItem).filter((x): x is ReceivedItem => !!x), truncated: o.truncated === true };
}

/** "₪350" / "₪1,234.50" — מאגורות, בלי סימן. */
export function shekels(agorot: number | null | undefined): string {
  if (agorot === null || agorot === undefined || !Number.isFinite(agorot)) return "—";
  const n = Math.abs(Math.round(agorot)) / 100;
  return `₪${n.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
}
/** "28.11.2026" בשעון ישראל. YYYY-MM-DD — כפי שהוא. */
export function ilDate(v: string | null | undefined): string {
  if (!v) return "";
  const d = DAY.test(v) ? new Date(`${v}T12:00:00Z`) : new Date(v);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("he-IL", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Jerusalem" }).format(d).replace(/\//g, ".");
}
/** "K7P3-QM9X-2D" */
export function formatCode(c: string): string {
  return c.length === 10 ? `${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8)}` : c;
}

export const DOCS_SQL_MISSING_TEXT = "המסמכים יהיו זמינים אחרי עדכון המסד של bloc (SQL 264).";
export const DOCS_BAD_SHAPE_TEXT = "התשובה מ-bloc לא בצורה המוכרת (ייתכן שהגרסה של bloc ישנה). נסו שוב אחרי הפריסה.";

/** כשל של bloc → המשפט שהצוות רואה. אף פעם לא "אין מסמכים". */
export function docFailure(r: { status: number; error: string; code?: string }, kind: "read" | "open"): { status: number; code: string; error: string } {
  const code = r.code ?? "";
  if (code && CONNECTION_CODES.has(code)) return { status: r.status, code, error: r.error };
  if (r.status === 403) return { status: 403, code: code || "forbidden", error: kind === "open" ? "פתיחת מסמך מלא — למנהל ולסופר-אדמין." : "אין הרשאה למסמכים." };
  if (r.status === 404) return { status: 404, code: code || "not_found", error: "המסמך לא נמצא. רעננו את הרשימה." };
  if (r.status === 400) return { status: 400, code: code || "invalid", error: "הסינון לא תקין. בדקו את התאריכים ונסו שוב." };
  if (code === "sql_missing") return { status: 503, code, error: DOCS_SQL_MISSING_TEXT };
  if (code === "write_failed") return { status: 503, code, error: "הפתיחה לא נרשמה ביומן, ולכן המסמך לא מוצג. נסו שוב בעוד רגע." };
  if (code === "read_failed") return { status: 503, code, error: "bloc לא הצליח לקרוא כרגע. נסו שוב בעוד רגע." };
  return { status: r.status >= 400 ? r.status : 502, code: code || "failed", error: "הקריאה מ-bloc נכשלה. נסו שוב." };
}
