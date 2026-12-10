// src/lib/companyTrust.ts
//
// bloc MGMT-TRUST (שלב 11; ההחלטות של הבעלים 09/12 19:08; bloc החלטות 1231, 1235, 1236) — חברת ניהול נפתחת ב-bloc רק בהזמנה
// של צוות bloc, ומאומתת ברשימת בדיקה לפני שהיא פעילה:
//   • ארבע בדיקות חובה (ח.פ. ברשם, בעלים / מורשה חתימה, טלפון עסקי, התנאים ושמירת פרטי הדיירים) ושתיים רשות (ביטוח, ממליצים).
//     האימות בתוקף שנה; bloc שומר את מה שנבדק (management_company_verifications, 294) ומציג לוועד "מאומתת ע״י bloc".
//   • פניות: ועד שמבקש להזמין את החברה שלו, וחברה שהשאירה פרטים בלי קוד. הזמנה: קוד INV חד-פעמי, 14 יום, נשלח בוואטסאפ / במייל.
// המילים של הבדיקות — אותן מילים כמו ב-bloc (lib/companyVerification): הוועד רואה בדיוק מה צוות bloc סימן.
import { ilNational } from "./adsCta";
import { ilDate } from "./committee";

export const REQUIRED_CHECKS = ["registry", "signatory", "phone", "terms"] as const;
export const OPTIONAL_CHECKS = ["insurance", "references"] as const;
export type RequiredCheck = typeof REQUIRED_CHECKS[number];
export type VerificationCheck = RequiredCheck | typeof OPTIONAL_CHECKS[number];
export type Checks = Record<VerificationCheck, boolean>;

export const CHECK_LABEL: Record<VerificationCheck, string> = {
  registry:   "ח.פ. פעיל ברשם החברות, והשם תואם",
  signatory:  "מי שפתח את החשבון הוא בעלים או מורשה חתימה",
  phone:      "הטלפון העסקי אומת בשיחה",
  terms:      "הבעלים אישר/ה את תנאי העסקים ואת השמירה על פרטי הדיירים",
  insurance:  "ביטוח אחריות מקצועית בתוקף",
  references: "שני ממליצים: ועדים של בניינים שהחברה מנהלת",
};

/** איך בודקים — שורה קטנה מתחת לכל סימון. */
export const CHECK_HOW: Record<VerificationCheck, string> = {
  registry:   "חיפוש לפי המספר ברשם החברות של רשות התאגידים. את השם שמופיע ברשם כותבים בשדה למטה.",
  signatory:  "תמצית רישום או פרוטוקול מורשי חתימה, ושיחה עם מי שפתח את החשבון.",
  phone:      "שיחה למספר העסקי שבבקשה, לא למספר הנייד של מי שנרשם.",
  terms:      "בשיחה: התנאים, ושפרטי הדיירים משמשים רק לניהול הבניין.",
  insurance:  "אישור קיום ביטוח. לא חובה.",
  references: "שיחה עם שני ועדים. לא חובה.",
};

export const VERIFY_DAYS = 365;
export const VERIFY_NOTE_MAX = 1000;
export const REGISTRY_NAME_MAX = 200;
export const VERIFIED_LABEL = "מאומתת ע״י bloc";

export const emptyChecks = (): Checks => ({ registry: false, signatory: false, phone: false, terms: false, insurance: false, references: false });

export function missingRequired(c: Checks): RequiredCheck[] {
  return REQUIRED_CHECKS.filter((k) => c[k] !== true);
}

/** הגוף של האימות לבקשה (אישור / אימות): כל הבדיקות כ-true / false, שם מהרשם ותיעוד — ריקים כ-null. */
export function verificationPayload(c: Checks, registryName: string, note: string): { checks: Checks; registry_name: string | null; note: string | null } {
  const checks = Object.fromEntries([...REQUIRED_CHECKS, ...OPTIONAL_CHECKS].map((k) => [k, c[k] === true])) as Checks;
  const name = registryName.trim();
  const n = note.trim();
  return { checks, registry_name: name ? name : null, note: n ? n : null };
}

export type VerifyStatus = "verified" | "expired" | "none";

/** בתוקף — יש מתי ועד מתי, והיום לפני הסוף. אומתה ופג — expired. מעולם לא — none. */
export function verifyStatus(c: { verified_at?: string | null; verification_due_at?: string | null } | null | undefined, now: Date = new Date()): VerifyStatus {
  if (!c?.verified_at) return "none";
  const due = Date.parse(c.verification_due_at ?? "");
  if (!Number.isFinite(due)) return "none";
  return due > now.getTime() ? "verified" : "expired";
}

/** השורה בכרטיס החברה (בלי נקודה בסוף — עומדת לבד). */
export function verifyLine(c: { verified_at?: string | null; verification_due_at?: string | null }, now: Date = new Date()): string {
  const s = verifyStatus(c, now);
  if (s === "verified") return `${VERIFIED_LABEL} עד ${ilDate(c.verification_due_at)}`;
  if (s === "expired") return `האימות פג ב-${ilDate(c.verification_due_at)}, צריך לאמת שוב`;
  return "עוד לא אומתה ברשימת הבדיקה";
}

/** מה קרה עם האימות שבתשובת האישור (bloc מאשר, ואז רושם את האימות; כשל באימות לא מבטל את האישור). */
export function approveVerifyNote(data: Record<string, unknown> | null | undefined): { ok: boolean; text: string } | null {
  const v = data?.verification as Record<string, unknown> | undefined;
  if (!v || typeof v !== "object") return null;
  if (v.ok === true) return { ok: true, text: typeof v.due_at === "string" ? `האימות נשמר, בתוקף עד ${ilDate(v.due_at)}.` : "האימות נשמר." };
  return { ok: false, text: "האימות לא נשמר ב-bloc. פתחו את הכרטיס של החברה וסמנו \"אימות\" שוב." };
}

// ── פניות והזמנות ────────────────────────────────────────────────────────────

export type LeadSource = "committee" | "company";
export type LeadStatus = "new" | "contacted" | "invited" | "closed";
export const LEAD_STATUS_LABEL: Record<LeadStatus, string> = { new: "חדשה", contacted: "יצרנו קשר", invited: "הוזמנה", closed: "נסגרה" };

/** פנייה כפי ש-GET /api/management-companies/invites מחזיר. viewer — טלפון ומייל מוסתרים (contact.read). */
export type Lead = {
  id: string; source: LeadSource; status: LeadStatus; created_at: string
  building: { id: string; name: string | null } | null
  company_name: string; contact_name: string | null; contact_phone: string | null; contact_email: string | null; note: string | null
  status_note: string | null; status_by: string | null; status_at: string | null
};

export type Invite = {
  id: string; company_name: string; contact_name: string | null; contact_phone: string | null; contact_email: string | null; note: string | null
  lead_id: string | null; created_by_email: string | null; created_at: string; expires_at: string
  used_at: string | null; company_id: string | null; revoked_at: string | null
};

export type InviteState = "open" | "used" | "expired" | "revoked";
export const INVITE_STATE_LABEL: Record<InviteState, string> = { open: "פתוחה", used: "נוצלה", expired: "פג תוקף", revoked: "בוטלה" };

export function inviteState(i: Pick<Invite, "used_at" | "revoked_at" | "expires_at">, now: Date = new Date()): InviteState {
  if (i.used_at) return "used";
  if (i.revoked_at) return "revoked";
  const exp = Date.parse(i.expires_at);
  return Number.isFinite(exp) && exp > now.getTime() ? "open" : "expired";
}

/** מאיפה הפנייה: ועד של בניין, או החברה עצמה (מסך החברה, בלי קוד). */
export function leadSourceText(l: Pick<Lead, "source" | "building">): string {
  if (l.source === "company") return "החברה השאירה פרטים";
  const name = l.building?.name?.trim();
  return name ? `הוועד של ${name}` : "ועד של בניין";
}

/** פניות פתוחות קודם (חדשה, אחר כך יצרנו קשר), הוותיקה למעלה; אחריהן מה שטופל, החדש למעלה. */
export function sortLeads<T extends Pick<Lead, "status" | "created_at" | "status_at">>(list: readonly T[]): T[] {
  const rank: Record<string, number> = { new: 0, contacted: 1, invited: 2, closed: 3 };
  const open = (s: string) => s === "new" || s === "contacted";
  return [...list].sort((a, b) => {
    const r = (rank[a.status] ?? 9) - (rank[b.status] ?? 9);
    if (open(a.status) && open(b.status)) return r || Date.parse(a.created_at) - Date.parse(b.created_at);
    if (open(a.status) !== open(b.status)) return open(a.status) ? -1 : 1;
    return (Date.parse(b.status_at ?? b.created_at) || 0) - (Date.parse(a.status_at ?? a.created_at) || 0);
  });
}

/** bloc ENTRY-1 (הבעלים 10/12): ברירת המחדל של קישור הזמנה — 7 ימים (היה 14), כמו ב-bloc (lib/companyInviteCode). */
export const INVITE_DAYS = 7;
export const INVITE_MAX_DAYS = 60;

/** ההודעה שנשלחת לחברה (וואטסאפ / מייל): מי מזמין, הקישור, הקוד, עד מתי, ומה נבדק אחרי ההרשמה. */
export function inviteMessage(p: { companyName: string; contactName?: string | null; code: string; url: string; expiresAt: string }): string {
  const hello = p.contactName?.trim() ? `שלום ${p.contactName.trim()},` : "שלום,";
  return [
    hello,
    `כאן צוות bloc. הזמנו את ${p.companyName.trim() || "החברה"} לפתוח חשבון חברת ניהול ב-bloc.`,
    `הקישור להרשמה: ${p.url}`,
    `קוד ההזמנה: ${p.code}`,
    `הקוד אישי, לשימוש אחד, ובתוקף עד ${ilDate(p.expiresAt)}.`,
    "אחרי ההרשמה נבדוק את פרטי החברה (ח.פ. ברשם, מורשה חתימה וטלפון עסקי), ונחזור אליכם.",
  ].join("\n");
}

/** וואטסאפ: למספר הישראלי שנמסר (נייד או קווי); בלי מספר תקין — wa.me בלי נמען (בוחרים איש קשר בטלפון). */
export function whatsappHref(phone: string | null | undefined, text: string): string {
  const n = phone ? ilNational(phone) : null;
  // וואטסאפ — רק לנייד או לקווי (לא כוכבית ולא 1-700)
  const to = n && /^([57][0-9]{8}|[23489][0-9]{7})$/.test(n) ? `972${n}` : "";
  return `https://wa.me/${to}?text=${encodeURIComponent(text)}`;
}

export function mailtoHref(email: string | null | undefined, subject: string, body: string): string {
  const to = email?.trim() ? encodeURIComponent(email.trim()) : "";
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export const INVITE_MAIL_SUBJECT = "הזמנה לפתוח חברת ניהול ב-bloc";

/** מה לומר אחרי פעולה על פנייה. */
export function leadDoneText(status: LeadStatus): string {
  if (status === "contacted") return "הפנייה סומנה: יצרנו קשר.";
  if (status === "closed") return "הפנייה נסגרה.";
  return "הפנייה חזרה לחדשות.";
}
