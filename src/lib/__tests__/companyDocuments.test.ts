// src/lib/__tests__/companyDocuments.test.ts — bloc ENTRY-2 (החלטות 1281–1288): מה חובה לפי סוג העסק, השורות של המסמכים (אושר › בבדיקה › לא אושר
// › חסר; בקשה פתוחה סופרת רק מה שהועלה אחריה; קובץ שנמחק לא נחשב), מוכנות לאישור, מתי מעלים, הנתיב בדלי, והשמות.
// אותו קובץ ואותם ערכים כמו ב-bloc (tests/lib/companyDocuments.test.ts): הפאנל מחשב את אותה מוכנות לאישור כמו השרת.
import { describe, it, expect } from 'vitest'
import {
  COMPANY_DOC_KINDS, COMPANY_DOC_MAX_BYTES, COMPANY_DOC_PENDING_MAX, EXCEPTION_REASON_MIN, OPTIONAL_KINDS, companyDocPathFor, docItems, docsOpen,
  fileLine, isCompanyDocKind, isCompanyDocPathOf, kindHint, kindLabel, readiness, requiredKinds, toDocView, uploadableKinds,
  type CompanyDocRow, type DocRequestRow,
} from '@/lib/companyDocuments'

const C = 'c1000000-0000-4000-8000-000000000001'
let n = 0
const doc = (p: Partial<CompanyDocRow>): CompanyDocRow => ({
  id: `d${++n}`, kind: 'incorporation', status: 'pending', content_type: 'application/pdf', size_bytes: 120_000,
  review_note: null, reviewed_at: null, file_removed_at: null, created_at: '2026-12-10T10:00:00.000Z', ...p,
})
const req = (p: Partial<DocRequestRow>): DocRequestRow => ({ id: `r${++n}`, kind: 'signatory', note: null, status: 'open', requested_at: '2026-12-10T12:00:00.000Z', ...p })

describe('what is required', () => {
  it('a company, partnership, nonprofit, cooperative, corporation or unknown: registration + signatory; a dealer: osek; insurance optional', () => {
    for (const b of ['company', 'partnership', 'cooperative', 'nonprofit', 'corporation', null, undefined] as const) {
      expect(requiredKinds(b)).toEqual(['incorporation', 'signatory'])
    }
    expect(requiredKinds('dealer')).toEqual(['osek'])
    expect(OPTIONAL_KINDS).toEqual(['insurance'])
  })
  it('the kinds are the CHECK of 298, with no ID copy; the limits', () => {
    expect(COMPANY_DOC_KINDS).toEqual(['incorporation', 'osek', 'signatory', 'insurance', 'other'])
    expect(isCompanyDocKind('passport')).toBe(false)
    expect(isCompanyDocKind('id_card')).toBe(false)
    expect(isCompanyDocKind('osek')).toBe(true)
    expect(COMPANY_DOC_MAX_BYTES).toBe(10 * 1024 * 1024)
    expect(COMPANY_DOC_PENDING_MAX).toBe(10)
    expect(EXCEPTION_REASON_MIN).toBe(10)
  })
  it('names and hints by the kind of business (the owner 20:56: certificate or extract; the CPA / lawyer letter; the tax authority)', () => {
    expect(kindLabel('incorporation', 'company')).toBe('תעודת התאגדות או נסח חברה')
    expect(kindLabel('incorporation', 'nonprofit')).toBe('תעודת רישום של העמותה')
    expect(kindLabel('incorporation', 'partnership')).toBe('תעודת רישום של השותפות')
    expect(kindLabel('incorporation', 'cooperative')).toBe('תעודת רישום של האגודה')
    expect(kindLabel('incorporation', null)).toBe('תעודת התאגדות או נסח חברה')
    expect(kindLabel('osek')).toBe('תעודת עוסק מורשה')
    expect(kindLabel('signatory')).toBe('אישור זכויות חתימה')
    expect(kindLabel('insurance')).toBe('אישור ביטוח אחריות מקצועית')
    expect(kindHint('incorporation', 'company')).toContain('נסח חברה')
    expect(kindHint('signatory')).toContain('רו״ח')
    expect(kindHint('osek')).toContain('רשות המסים')
    expect(kindHint('insurance')).toContain('רשות, לא חובה')
    for (const k of COMPANY_DOC_KINDS) { expect(kindLabel(k, 'company')).not.toContain('—'); expect(kindHint(k, 'company')).not.toContain('—') }
  })
})

describe('the lines', () => {
  it('nothing uploaded: the required kinds missing, insurance optional and missing; not ready', () => {
    const items = docItems('company', [], [])
    expect(items.map((i) => [i.kind, i.required, i.state])).toEqual([
      ['incorporation', true, 'missing'], ['signatory', true, 'missing'], ['insurance', false, 'missing'],
    ])
    expect(readiness(items)).toEqual({ ready: false, missing: ['תעודת התאגדות או נסח חברה', 'אישור זכויות חתימה'], approved: 0, required: 2 })
  })
  it('approved beats pending beats rejected; withdrawn does not count; ready when every required one is approved', () => {
    const items = docItems('company', [
      doc({ kind: 'incorporation', status: 'rejected', review_note: 'לא קריא', reviewed_at: '2026-12-10T11:00:00.000Z', created_at: '2026-12-10T09:00:00.000Z' }),
      doc({ kind: 'incorporation', status: 'approved', reviewed_at: '2026-12-10T11:30:00.000Z', created_at: '2026-12-10T10:00:00.000Z' }),
      doc({ kind: 'signatory', status: 'withdrawn', created_at: '2026-12-10T10:00:00.000Z' }),
      doc({ kind: 'signatory', status: 'pending', created_at: '2026-12-10T10:30:00.000Z' }),
    ], [])
    expect(items.map((i) => i.state)).toEqual(['approved', 'pending', 'missing'])
    expect(items[1].doc?.status).toBe('pending')
    expect(readiness(items).ready).toBe(false)
    const done = docItems('company', [doc({ kind: 'incorporation', status: 'approved' }), doc({ kind: 'signatory', status: 'approved' })], [])
    expect(readiness(done)).toEqual({ ready: true, missing: [], approved: 2, required: 2 })
    // a second upload of a kind that was approved meanwhile: the approved one counts, and the company can be approved
    const both = docItems('company', [
      doc({ kind: 'incorporation', status: 'approved', reviewed_at: '2026-12-10T11:30:00.000Z', created_at: '2026-12-10T10:00:00.000Z' }),
      doc({ kind: 'incorporation', status: 'pending', created_at: '2026-12-10T11:00:00.000Z' }),
      doc({ kind: 'signatory', status: 'approved', reviewed_at: '2026-12-10T11:30:00.000Z' }),
    ], [])
    expect(both.map((i) => i.state)).toEqual(['approved', 'approved', 'missing'])
    expect(both[0].doc?.status).toBe('approved')
    expect(readiness(both).ready).toBe(true)
  })
  it('the latest rejection decides when nothing else is there, with its reason', () => {
    const items = docItems('dealer', [
      doc({ kind: 'osek', status: 'rejected', review_note: 'ישן', created_at: '2026-12-01T10:00:00.000Z', reviewed_at: '2026-12-02T10:00:00.000Z' }),
      doc({ kind: 'osek', status: 'rejected', review_note: 'לא קריא', created_at: '2026-12-09T10:00:00.000Z', reviewed_at: '2026-12-09T12:00:00.000Z' }),
    ], [])
    expect(items[0]).toMatchObject({ kind: 'osek', label: 'תעודת עוסק מורשה', state: 'rejected', required: true })
    expect(items[0].doc?.review_note).toBe('לא קריא')
  })
  it('an approved document whose file was removed does not count (the panel cannot see it)', () => {
    const items = docItems('company', [doc({ kind: 'incorporation', status: 'approved', file_removed_at: '2026-12-10T00:00:00.000Z' })], [])
    expect(items[0].state).toBe('missing')
  })
  it('an open request: required, counts only what was uploaded after it; the request on the line; other kinds are added', () => {
    const r = req({ kind: 'incorporation', note: 'עותק ברור יותר', requested_at: '2026-12-10T12:00:00.000Z' })
    const o = req({ kind: 'other', note: 'ייפוי כוח', requested_at: '2026-12-10T12:00:00.000Z' })
    const before = doc({ kind: 'incorporation', status: 'approved', created_at: '2026-12-10T10:00:00.000Z' })
    let items = docItems('company', [before], [r, o])
    expect(items.map((i) => i.kind)).toEqual(['incorporation', 'signatory', 'insurance', 'other'])
    expect(items[0]).toMatchObject({ state: 'missing', required: true, request: { id: r.id, note: 'עותק ברור יותר' } })
    expect(items[3]).toMatchObject({ kind: 'other', required: true, state: 'missing', label: 'מסמך שצוות bloc ביקש' })
    const after = doc({ kind: 'incorporation', status: 'approved', created_at: '2026-12-10T12:00:00.000Z' })
    items = docItems('company', [before, after], [r])
    expect(items[0].state).toBe('approved')
    expect(items[0].doc?.id).toBe(after.id)
  })
  it('a requested optional kind becomes required; done / canceled requests change nothing', () => {
    expect(docItems('company', [], [req({ kind: 'insurance' })])[2]).toMatchObject({ kind: 'insurance', required: true })
    expect(docItems('company', [], [req({ kind: 'insurance', status: 'canceled' })])[2]).toMatchObject({ kind: 'insurance', required: false })
    expect(docItems('company', [], [req({ kind: 'other', status: 'done', note: 'x' })]).map((i) => i.kind)).toEqual(['incorporation', 'signatory', 'insurance'])
  })
  it('the view of a document: no path, file true until removed', () => {
    const v = toDocView(doc({ id: 'x', status: 'approved', reviewed_at: 'r' }))
    expect(v).toEqual({ id: 'x', kind: 'incorporation', status: 'approved', content_type: 'application/pdf', size_bytes: 120_000, review_note: null, reviewed_at: 'r', created_at: '2026-12-10T10:00:00.000Z', file: true })
    expect(toDocView(doc({ file_removed_at: 'y' })).file).toBe(false)
    expect('path' in v).toBe(false)
  })
})

describe('when, what and where', () => {
  it('uploads only before the decision: pending or rejected', () => {
    expect(docsOpen('pending_approval')).toBe(true)
    expect(docsOpen('rejected')).toBe(true)
    expect(docsOpen('active')).toBe(false)
    expect(docsOpen('suspended')).toBe(false)
    expect(docsOpen(null)).toBe(false)
  })
  it('uploadable: required, optional and requested; other only when requested', () => {
    expect(uploadableKinds('company', [])).toEqual(['incorporation', 'signatory', 'insurance'])
    expect(uploadableKinds('dealer', [])).toEqual(['osek', 'insurance'])
    expect(uploadableKinds('dealer', [req({ kind: 'other', note: 'x' })])).toEqual(['osek', 'insurance', 'other'])
  })
  it('the path: <company>/<32 hex>.<ext> from the type; only that company', () => {
    const rand = 'a'.repeat(32)
    expect(companyDocPathFor(C, 'application/pdf', rand)).toBe(`${C}/${rand}.pdf`)
    expect(companyDocPathFor(C, 'image/jpeg', rand)).toBe(`${C}/${rand}.jpg`)
    expect(companyDocPathFor(C, 'text/html', rand)).toBeNull()
    expect(companyDocPathFor('x', 'application/pdf', rand)).toBeNull()
    expect(companyDocPathFor(C, 'application/pdf', 'zz')).toBeNull()
    expect(isCompanyDocPathOf(`${C}/${rand}.pdf`, C)).toBe(true)
    expect(isCompanyDocPathOf(`${C}/${rand}.pdf`, 'c1000000-0000-4000-8000-000000000002')).toBe(false)
    expect(isCompanyDocPathOf(`${C}/../x/${rand}.pdf`, C)).toBe(false)
    expect(isCompanyDocPathOf(`${C}/${rand}.pdf.html`, C)).toBe(false)
    expect(isCompanyDocPathOf(42, C)).toBe(false)
  })
  it('the file line', () => {
    expect(fileLine('application/pdf', 1_258_291)).toBe('PDF, 1.2MB')
    expect(fileLine('image/jpeg', 348_160)).toBe('תמונה, 340KB')
    expect(fileLine('image/png', 10)).toBe('תמונה, 1KB')
  })
})
