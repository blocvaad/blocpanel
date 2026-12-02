// src/lib/search.ts — החיפוש הגלובלי של הפאנל (bloc PANEL-OPS-1, ביקורת הפאנל #1 ו-#11).
//
// עד עכשיו: שם בניין, שם דייר וכותרת תקלה בלבד, עם ilike על הקלט הגולמי (% ו-_ עבדו כתווים כלליים). בשיחת תמיכה "אני לא
// מוצא את החשבון שלי" הצוות לא מצא אדם לפי מייל או טלפון, חברה או ספק. עכשיו, בבקשה אחת ל-bloc (כל הקריאות באותו סבב):
//   אדם    — שם, מייל, טלפון (4 ספרות ומעלה) · בניין — שם, כתובת, קוד הצטרפות (התאמה מלאה, בלי הבדל אותיות)
//   חברה   — שם, מייל, טלפון, קוד הזמנה · ספק — שם העסק, מייל, טלפון · תקלה — כותרת
// הקלט מנוקה (cleanQuery: בלי תווים ששוברים את PostgREST ובלי תווי LIKE). מי שאין לו contact.read (צפייה) — מחפש לפי שמות
// בלבד (לא "של מי המייל / הטלפון הזה"), מייל וטלפון בתוצאות מוסתרים (lib/mask), וקוד ההזמנה של חברה לא מחפש אצלו.
// קריאה שנכשלה — נאמרת (failed), לא "לא נמצא".
import { cleanQuery } from "@/lib/people";
import { maskEmail, maskPhone } from "@/lib/mask";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Db = { from: (table: string) => any };

export type SearchType = "person" | "building" | "company" | "supplier" | "ticket";
export type SearchResult = { type: SearchType; id: string; title: string; sub: string; href: string; badge?: string | null };
export type SearchReply = { q: string; results: SearchResult[]; failed: SearchType[] };

export const SEARCH_LIMITS: Record<SearchType, number> = { person: 8, building: 5, company: 5, supplier: 5, ticket: 5 };
export const SEARCH_MIN = 2;

/** הקלט אחרי ניקוי, הספרות שבו (לטלפון) והאם הוא נראה כמו קוד (אותיות וספרות בלבד, 4–12). pure. */
export function searchTerms(raw: string | null | undefined): { q: string; digits: string; code: string | null } {
  const q = cleanQuery(raw);
  const digits = q.replace(/\D/g, "");
  const code = /^[A-Za-z0-9]{4,12}$/.test(q) ? q : null;
  return { q, digits, code };
}

/** ביטוי or ל-PostgREST: עמודות טקסט ב-ilike, טלפון בספרות (4+), קוד בהתאמה מלאה. pure. */
export function orExpr(t: { q: string; digits: string; code: string | null }, cols: { text: string[]; phone?: string; code?: string }): string {
  const parts = cols.text.map((c) => `${c}.ilike.%${t.q}%`);
  if (cols.phone && t.digits.length >= 4) parts.push(`${cols.phone}.ilike.%${t.digits}%`);
  if (cols.code && t.code) parts.push(`${cols.code}.ilike.${t.code}`);
  return parts.join(",");
}

const clip = (s: unknown) => String(s ?? "").trim();
const join = (...xs: Array<string | null | undefined>) => xs.map((x) => clip(x)).filter(Boolean).join(" · ");

export async function runSearch(db: Db, raw: string | null | undefined, opts: { contact: boolean }): Promise<SearchReply> {
  const t = searchTerms(raw);
  if (t.q.length < SEARCH_MIN) return { q: t.q, results: [], failed: [] };
  const mail = (v: unknown) => (opts.contact ? clip(v) || null : maskEmail(clip(v) || null));
  const phone = (v: unknown) => (opts.contact ? clip(v) || null : maskPhone(clip(v) || null));

  // פרטי קשר כמפתח חיפוש — רק למי שרואה אותם (contact.read)
  const byContact = (text: string, mailCol: string, phoneCol: string, code?: string) =>
    opts.contact ? { text: [text, mailCol], phone: phoneCol, ...(code ? { code } : {}) } : { text: [text] };
  const [people, buildings, companies, suppliers, tickets] = await Promise.all([
    db.from("profiles").select("id, full_name, email, phone, role, deleted_at")
      .or(orExpr(t, byContact("full_name", "email", "phone"))).limit(SEARCH_LIMITS.person),
    db.from("buildings").select("id, name, address, city, invite_code, is_archived")
      .or(orExpr(t, { text: ["name", "address"], code: "invite_code" })).limit(SEARCH_LIMITS.building),
    db.from("management_companies").select("id, name, email, phone, status")
      .or(orExpr(t, byContact("name", "email", "phone", "invite_code"))).limit(SEARCH_LIMITS.company),
    db.from("supplier_profiles").select("id, business_name, category, email, phone, verification_status")
      .or(orExpr(t, byContact("business_name", "email", "phone"))).limit(SEARCH_LIMITS.supplier),
    db.from("panel_tickets_view").select("id, title, building_name, status, building_id").ilike("title", `%${t.q}%`).limit(SEARCH_LIMITS.ticket),
  ]);

  const failed: SearchType[] = [];
  const results: SearchResult[] = [];
  if (people.error) failed.push("person");
  for (const p of (people.data ?? []) as any[]) {
    results.push({
      type: "person", id: p.id, title: clip(p.full_name) || "בלי שם", href: `/tenants/${p.id}`,
      sub: join(mail(p.email), phone(p.phone)) || "אין פרטי קשר", badge: p.deleted_at ? "נמחק" : null,
    });
  }
  if (buildings.error) failed.push("building");
  for (const b of (buildings.data ?? []) as any[]) {
    results.push({
      type: "building", id: b.id, title: clip(b.name) || "בניין ללא שם", href: `/buildings/${b.id}`,
      sub: join(b.address, b.city) || "אין כתובת", badge: b.is_archived ? "בארכיון" : null,
    });
  }
  if (companies.error) failed.push("company");
  for (const c of (companies.data ?? []) as any[]) {
    results.push({
      type: "company", id: c.id, title: clip(c.name) || "חברה ללא שם", href: `/management-companies?company=${c.id}`,
      sub: join(mail(c.email), phone(c.phone)) || "אין פרטי קשר", badge: c.status === "pending_approval" ? "ממתינה לאישור" : c.status === "suspended" ? "מושעית" : null,
    });
  }
  if (suppliers.error) failed.push("supplier");
  for (const s of (suppliers.data ?? []) as any[]) {
    results.push({
      type: "supplier", id: s.id, title: clip(s.business_name) || "ספק ללא שם", href: `/suppliers?supplier=${s.id}`,
      sub: join(s.category, mail(s.email), phone(s.phone)) || "אין פרטים", badge: s.verification_status === "pending" ? "ממתין לאימות" : null,
    });
  }
  if (tickets.error) failed.push("ticket");
  for (const k of (tickets.data ?? []) as any[]) {
    results.push({ type: "ticket", id: k.id, title: clip(k.title) || "תקלה", href: `/buildings/${k.building_id}`, sub: join(k.building_name, k.status) });
  }
  return { q: t.q, results, failed };
}
