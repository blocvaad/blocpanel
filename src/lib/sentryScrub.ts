// src/lib/sentryScrub.ts — בלי מידע אישי ב-Sentry (bloc PANEL-OPS-1; ביקורת הפאנל: "Sentry בלי PII").
//
// עד עכשיו הדפדפן שלח ל-Sentry עם sendDefaultPii: true (כתובת IP, עוגיות, כותרות), הקלטת מסך (replay) של מסכים עם טלפונים
// ומיילים של דיירים, וכל כתובת כולל ?q= של החיפוש (מייל / טלפון שהצוות חיפש) וקישורי הזמנה. עכשיו כל אירוע עובר כאן לפני
// שהוא יוצא: משתמש — רק מזהה; בלי עוגיות, כותרות רגישות וגוף בקשה; בכתובות — בלי ערכי פרמטרים ובלי הקישור של הזמנה;
// בטקסט — מייל, טלפון ורצף ארוך שנראה כמו מפתח / קישור מוחלפים. pure — נבדק ביחידה.
/* eslint-disable @typescript-eslint/no-explicit-any */
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PHONE = /(?<!\d)(?:\+?972[\s-]?|0)\d(?:[\s-]?\d){7,8}(?!\d)/g;
const TOKEN = /[A-Za-z0-9_-]{32,}/g;
const SENSITIVE_HEADERS = /^(cookie|authorization|x-forwarded-for|x-real-ip|x-panel-.*|set-cookie)$/i;

export function scrubText(s: string): string {
  return s.replace(EMAIL, "[email]").replace(TOKEN, "[token]").replace(PHONE, "[phone]");
}

/** כתובת: בלי ערכי פרמטרים (רק השמות) ובלי הקישור של הזמנה. pure. */
export function scrubUrl(u: string): string {
  const [base, query] = u.split("?", 2);
  const path = base.replace(/\/invite\/[^/?#]+/g, "/invite/[token]");
  if (query === undefined) return scrubText(path);
  const keys = query.split("#")[0].split("&").map((kv) => kv.split("=")[0]).filter(Boolean);
  return `${scrubText(path)}${keys.length ? `?${keys.map((k) => `${k}=[x]`).join("&")}` : ""}`;
}

function scrubHeaders(h: unknown): Record<string, string> | undefined {
  if (!h || typeof h !== "object") return undefined;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(h as Record<string, unknown>)) {
    if (SENSITIVE_HEADERS.test(k)) continue;
    if (typeof v === "string") out[k] = /referer|referrer/i.test(k) ? scrubUrl(v) : scrubText(v);
  }
  return out;
}

export function scrubBreadcrumb<B extends object>(b: B): B {
  const out: any = { ...(b as any) };
  if (typeof out.message === "string") out.message = scrubText(out.message);
  if (out.data && typeof out.data === "object") {
    const d: any = { ...out.data };
    for (const k of ["url", "to", "from"]) if (typeof d[k] === "string") d[k] = scrubUrl(d[k]);
    delete d.body;
    out.data = d;
  }
  return out;
}

/** אירוע (שגיאה / טרנזקציה) לפני שליחה. pure. */
export function scrubEvent<E extends object>(event: E): E {
  const e: any = { ...(event as any) };
  if (e.user) e.user = e.user.id ? { id: String(e.user.id) } : undefined;
  if (e.request) {
    const r: any = { ...e.request };
    delete r.cookies; delete r.data; delete r.query_string; delete r.env;
    if (typeof r.url === "string") r.url = scrubUrl(r.url);
    r.headers = scrubHeaders(r.headers);
    e.request = r;
  }
  if (typeof e.message === "string") e.message = scrubText(e.message);
  if (typeof e.transaction === "string") e.transaction = scrubUrl(e.transaction);
  if (e.exception?.values) {
    e.exception = { ...e.exception, values: e.exception.values.map((v: any) => ({ ...v, ...(typeof v.value === "string" ? { value: scrubText(v.value) } : {}) })) };
  }
  if (Array.isArray(e.breadcrumbs)) e.breadcrumbs = e.breadcrumbs.map((b: any) => scrubBreadcrumb(b));
  return e;
}
