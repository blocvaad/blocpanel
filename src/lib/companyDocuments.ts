// src/lib/companyDocuments.ts — ENTRY-2 (שלב 11; החלטות 1281 עד 1288; הבעלים 10/12: "אני יאשר", 20:56, ו"מאשר על הכל", 21:03).
//
// המסמכים שחברת ניהול מעלה לפני שצוות bloc מאשר אותה. pure ובלי imports: אותו קובץ בדיוק גם ב-blocpanel (lib/companyDocuments),
// והבדיקות בשני הריפוזיטוריז נועצות את אותם ערכים. סוג העסק (חברה / שותפות / עמותה / אגודה / תאגיד / עוסק) מגיע מבחוץ
// (managementRegistration.businessKind ב-bloc, companies.businessKind בפאנל).
//   • חובה (1281): חברה, שותפות, עמותה, אגודה ותאגיד: תעודת ההתאגדות או הרישום (לחברה גם נסח חברה עדכני) ואישור זכויות חתימה.
//     עוסק: תעודת עוסק מורשה. סוג לא ידוע: כמו חברה. ביטוח אחריות מקצועית: רשות. בלי צילומי תעודת זהות (אין סוג כזה).
//   • בקשה של צוות bloc (1284) הופכת את הסוג לחובה, עד שמסמך מהסוג שהועלה אחרי הבקשה אושר (או שהבקשה בוטלה).
//   • מוכנה לאישור (1282): כל מה שחובה אושר, והקובץ שלו עוד קיים. השרת עוצר אישור בלי זה (DOCS_MISSING), חוץ מאישור חריג של
//     סופר-אדמין עם קוד במייל (1287).
//   • מעלים רק לפני ההחלטה: בקשה שבבדיקה או שלא אושרה (1283).

export const COMPANY_DOC_BUCKET = 'company-docs'
export const COMPANY_DOC_MAX_BYTES = 10 * 1024 * 1024
export const COMPANY_DOC_NOTE_MAX = 300
/** סיבה שהבעלים מקבלים כשמסמך לא אושר: לפחות 5 תווים. */
export const COMPANY_DOC_REASON_MIN = 5
/** כמה מסמכים יכולים לחכות לבדיקה בבת אחת לחברה אחת. */
export const COMPANY_DOC_PENDING_MAX = 10
/** אישור חריג (1287): הסיבה, לפחות 10 תווים. */
export const EXCEPTION_REASON_MIN = 10
export const EXCEPTION_REASON_MAX = 500

/** הקבצים שמותר להעלות, והסיומת שלהם בדלי (כמו 298). */
export const COMPANY_DOC_FILE_TYPES = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
} as const
export type CompanyDocContentType = keyof typeof COMPANY_DOC_FILE_TYPES
export const isCompanyDocContentType = (v: unknown): v is CompanyDocContentType =>
  typeof v === 'string' && Object.prototype.hasOwnProperty.call(COMPANY_DOC_FILE_TYPES, v)

/** אותה רשימה כמו ה-CHECK של 298. */
export const COMPANY_DOC_KINDS = ['incorporation', 'osek', 'signatory', 'insurance', 'other'] as const
export type CompanyDocKind = typeof COMPANY_DOC_KINDS[number]
export const isCompanyDocKind = (v: unknown): v is CompanyDocKind =>
  typeof v === 'string' && (COMPANY_DOC_KINDS as readonly string[]).includes(v)
export type CompanyDocStatus = 'pending' | 'approved' | 'rejected' | 'withdrawn'
export type DocRequestStatus = 'open' | 'done' | 'canceled'
export type DocBusinessKind = 'company' | 'partnership' | 'cooperative' | 'nonprofit' | 'corporation' | 'dealer'

/** מה חובה, לפי סוג העסק. סוג לא ידוע — כמו חברה (המחמיר). */
export function requiredKinds(b: DocBusinessKind | null | undefined): CompanyDocKind[] {
  return b === 'dealer' ? ['osek'] : ['incorporation', 'signatory']
}
export const OPTIONAL_KINDS: readonly CompanyDocKind[] = ['insurance']

const REGISTRATION_LABEL: Record<DocBusinessKind, string> = {
  company: 'תעודת התאגדות או נסח חברה',
  corporation: 'תעודת התאגדות או נסח חברה',
  partnership: 'תעודת רישום של השותפות',
  cooperative: 'תעודת רישום של האגודה',
  nonprofit: 'תעודת רישום של העמותה',
  dealer: 'תעודת התאגדות או נסח חברה',
}
const REGISTRATION_HINT: Record<DocBusinessKind, string> = {
  company: 'מרשם החברות. אפשר גם נסח חברה עדכני, שמזמינים באתר רשות התאגידים.',
  corporation: 'מרשם החברות. אפשר גם נסח חברה עדכני, שמזמינים באתר רשות התאגידים.',
  partnership: 'מרשם השותפויות, ברשות התאגידים.',
  cooperative: 'מרשם האגודות השיתופיות.',
  nonprofit: 'מרשם העמותות, ברשות התאגידים.',
  dealer: 'מרשם החברות. אפשר גם נסח חברה עדכני, שמזמינים באתר רשות התאגידים.',
}

/** השם של המסמך, כמו שהבעלים והצוות רואים אותו. */
export function kindLabel(k: CompanyDocKind, b?: DocBusinessKind | null): string {
  switch (k) {
    case 'incorporation': return REGISTRATION_LABEL[b ?? 'company']
    case 'osek':          return 'תעודת עוסק מורשה'
    case 'signatory':     return 'אישור זכויות חתימה'
    case 'insurance':     return 'אישור ביטוח אחריות מקצועית'
    case 'other':         return 'מסמך שצוות bloc ביקש'
  }
}

/** שורה אחת: מאיפה משיגים אותו. */
export function kindHint(k: CompanyDocKind, b?: DocBusinessKind | null): string {
  switch (k) {
    case 'incorporation': return REGISTRATION_HINT[b ?? 'company']
    case 'osek':          return 'מרשות המסים (מע״מ). עותק אפשר להפיק באתר רשות המסים.'
    case 'signatory':     return 'מכתב קצר מרו״ח או מעו״ד של החברה: מי רשאי לחתום בשמה.'
    case 'insurance':     return 'מסוכן הביטוח של החברה. רשות, לא חובה.'
    case 'other':         return 'מה בדיוק: בהסבר של צוות bloc.'
  }
}

// ── השורות כפי שהשרת קורא אותן ─────────────────────────────────────────────────

export interface CompanyDocRow {
  id: string
  kind: CompanyDocKind
  status: CompanyDocStatus
  content_type: string
  size_bytes: number
  review_note: string | null
  reviewed_at: string | null
  withdrawn_at?: string | null
  file_removed_at: string | null
  created_at: string
}
export interface DocRequestRow {
  id: string
  kind: CompanyDocKind
  note: string | null
  status: DocRequestStatus
  requested_at: string
}

/** המסמך כפי שהבעלים והצוות רואים אותו (בלי הנתיב בדלי). file — הקובץ עוד קיים. */
export interface DocView {
  id: string
  kind: CompanyDocKind
  status: CompanyDocStatus
  content_type: string
  size_bytes: number
  review_note: string | null
  reviewed_at: string | null
  created_at: string
  file: boolean
}
export const toDocView = (d: CompanyDocRow): DocView => ({
  id: d.id, kind: d.kind, status: d.status, content_type: d.content_type, size_bytes: d.size_bytes,
  review_note: d.review_note, reviewed_at: d.reviewed_at, created_at: d.created_at, file: !d.file_removed_at,
})

export type ItemState = 'missing' | 'pending' | 'approved' | 'rejected'
export interface DocItem {
  kind: CompanyDocKind
  label: string
  hint: string
  /** חובה: לפי סוג העסק, או שצוות bloc ביקש. */
  required: boolean
  state: ItemState
  /** הבקשה הפתוחה של צוות bloc לסוג הזה. */
  request: { id: string; note: string | null; requested_at: string } | null
  /** המסמך שקובע את המצב: שאושר, שבבדיקה, או האחרון שלא אושר. */
  doc: DocView | null
}

const at = (iso: string | null | undefined): number => {
  const t = iso ? Date.parse(iso) : NaN
  return Number.isFinite(t) ? t : 0
}
const newest = <T extends { created_at: string }>(list: T[]): T | null =>
  list.reduce<T | null>((best, d) => (!best || at(d.created_at) > at(best.created_at) ? d : best), null)

/**
 * שורה לכל סוג שצריך להופיע: החובה לפי סוג העסק, הרשות, וכל סוג שיש לו בקשה פתוחה. כשיש בקשה פתוחה — נחשבים רק מסמכים
 * שהועלו מאז הבקשה. אושר (והקובץ עוד קיים) › בבדיקה › האחרון שלא אושר › חסר. מסמך שבוטל — לא נחשב.
 */
export function docItems(b: DocBusinessKind | null | undefined, docs: CompanyDocRow[], requests: DocRequestRow[]): DocItem[] {
  const open = requests.filter((r) => r.status === 'open')
  const base = requiredKinds(b)
  const kinds: CompanyDocKind[] = [...base, ...OPTIONAL_KINDS.filter((k) => !base.includes(k))]
  for (const r of open) if (!kinds.includes(r.kind)) kinds.push(r.kind)
  return kinds.map((kind) => {
    const req = open.find((r) => r.kind === kind) ?? null
    const since = req ? at(req.requested_at) : 0
    const mine = docs.filter((d) => d.kind === kind && d.status !== 'withdrawn' && at(d.created_at) >= since)
    const approved = newest(mine.filter((d) => d.status === 'approved' && !d.file_removed_at))
    const pending = newest(mine.filter((d) => d.status === 'pending' && !d.file_removed_at))
    const rejected = newest(mine.filter((d) => d.status === 'rejected'))
    const state: ItemState = approved ? 'approved' : pending ? 'pending' : rejected ? 'rejected' : 'missing'
    const doc = approved ?? pending ?? rejected
    return {
      kind, label: kindLabel(kind, b), hint: kindHint(kind, b),
      required: base.includes(kind) || !!req,
      state,
      request: req ? { id: req.id, note: req.note, requested_at: req.requested_at } : null,
      doc: doc ? toDocView(doc) : null,
    }
  })
}

export interface Readiness {
  /** אפשר לאשר את החברה: כל מה שחובה אושר. */
  ready: boolean
  /** מה עוד לא אושר מהחובה (השמות). */
  missing: string[]
  approved: number
  required: number
}
export function readiness(items: DocItem[]): Readiness {
  const req = items.filter((i) => i.required)
  const missing = req.filter((i) => i.state !== 'approved')
  return { ready: missing.length === 0, missing: missing.map((i) => i.label), approved: req.length - missing.length, required: req.length }
}

/** מעלים, בודקים ומבקשים — רק לפני ההחלטה: בקשה שבבדיקה, או שלא אושרה (ואפשר להגיש מחדש). */
export const docsOpen = (status: string | null | undefined): boolean => status === 'pending_approval' || status === 'rejected'

/** אילו סוגים הבעלים יכולים להעלות עכשיו: מה שמופיע ברשימה (חובה, רשות, ומה שצוות bloc ביקש). */
export function uploadableKinds(b: DocBusinessKind | null | undefined, requests: DocRequestRow[]): CompanyDocKind[] {
  return docItems(b, [], requests).map((i) => i.kind)
}

// ── הקובץ ──────────────────────────────────────────────────────────────────────

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const PATH = /^([0-9a-f-]{36})\/[0-9a-f]{32}\.(pdf|jpg|png|webp)$/

/** הנתיב לקובץ חדש: <חברה>/<32 hex>.<סיומת>. rand — 32 תווי hex (השרת: randomBytes). */
export function companyDocPathFor(companyId: string, contentType: string, rand: string): string | null {
  const ext = (COMPANY_DOC_FILE_TYPES as Record<string, string>)[contentType]
  if (!ext || !UUID.test(companyId) || !/^[0-9a-f]{32}$/.test(rand)) return null
  return `${companyId.toLowerCase()}/${rand}.${ext}`
}

/** נתיב שהשרת נתן לחברה הזו (ולא נתיב שנבנה ביד / של חברה אחרת). */
export function isCompanyDocPathOf(path: unknown, companyId: string): path is string {
  if (typeof path !== 'string') return false
  const m = PATH.exec(path)
  return !!m && m[1] === companyId.toLowerCase()
}

/** "PDF, 1.2MB" / "תמונה, 340KB" */
export function fileLine(contentType: string, size: number): string {
  const what = contentType === 'application/pdf' ? 'PDF' : 'תמונה'
  const kb = Math.max(1, Math.round(size / 1024))
  return kb >= 1024 ? `${what}, ${(kb / 1024).toFixed(1)}MB` : `${what}, ${kb}KB`
}
