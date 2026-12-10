// Explicit panel RBAC (audit P0.5). Authorization lives here, not scattered
// as inline `role === "viewer"` checks across routes. API handlers call
// `can(role, permission)` — the UI hiding a button is never the gate.

// bloc PANEL-OPS-1 (החלטה 917; הבעלים 02/12: "תפקיד 'תמיכה'"): support — מי שעונה ללקוחות: חיפוש, מצב המשתמש, הערות צוות
// והארכת ניסיון, ופרטי קשר מלאים (כל פתיחה של דף אדם נרשמת). בלי כסף, בלי חסימה, בלי אישור חברות / ספקים ובלי תפקידים.
export type PanelRole = "superadmin" | "admin" | "support" | "viewer";
export const PANEL_ROLES: readonly PanelRole[] = ["superadmin", "admin", "support", "viewer"];
/** השם של התפקיד במסכים. */
export const ROLE_LABELS: Record<PanelRole, string> = { superadmin: "סופר-אדמין", admin: "מנהל", support: "תמיכה", viewer: "צפייה" };
export const isPanelRole = (v: unknown): v is PanelRole => typeof v === "string" && (PANEL_ROLES as readonly string[]).includes(v);

export type Permission =
  | "broadcast.send"
  // הודעות שנשלחו לבניינים (bloc UI-R5a): הורדה עכשיו, עריכה, שינוי תוקף. מחיקה — סופר-אדמין בלבד
  // (נבדק ב-route וגם ב-bloc).
  | "broadcast.manage"
  | "buildings.read"
  | "buildings.modify"
  | "payments.read"
  | "payments.create"
  | "tenants.read"
  | "tenants.modify"
  | "management.approve"
  // bloc ENTRY-1 (הבעלים 10/12 14:55: "קישור לחיבור מהפאנל, וזה רק האדמין יכול לעשות, לא אף אחד אחר"): הזמנה חדשה של חברת ניהול —
  // סופר-אדמין בלבד (נבדק כאן וגם ב-bloc). הפניות וביטול הזמנה נשארים ב-management.approve.
  | "management.invite"
  // bloc ENTRY-2 (הבעלים 10/12 21:03: "אופציה לאשר חריגים שלא הביאו את כל האישורים... רק לאדמין... קוד למייל"): אישור של חברה בלי כל
  // המסמכים שחובה — סופר-אדמין בלבד (נבדק כאן וגם ב-bloc), עם "בטוח?", סיבה וקוד חד-פעמי במייל לכל חריגה.
  | "management.exception"
  | "suppliers.verify"
  // המשכיות ועד (bloc 133/134): פתיחת בקשה בשם דייר, ביטול, הארכת מועד. ביצוע
  // מיידי (לפני 72 השעות) — סופר-אדמין בלבד, נבדק ב-route וגם ב-bloc.
  | "committee.manage"
  | "admins.manage"
  | "security.manage"
  // פרסומות ממומנות (bloc ADS-1): צפייה בקמפיינים ובדוחות — כולם; ניהול (מפרסמים, חוזים, קמפיינים,
  // קריאייטיב, המתג ומכשירי הבדיקה) — מנהל וסופר-אדמין.
  | "ads.read"
  | "ads.manage"
  // הסטורי של bloc (STORIES-1, החלטות 439, 441): צפייה בדיווחים, במוסתרים ובפיילוט — כולם; הסתרה, החזרה ודחיית דיווח — מנהל
  // וסופר-אדמין; פתיחת בניין לפיילוט וסגירתו — סופר-אדמין בלבד (נבדק כאן וגם ב-bloc).
  | "stories.read"
  | "stories.manage"
  | "stories.pilot"
  // BILL-1a: משימות חיוב (עצירת הוראת קבע ידנית, החזרים) — סופר-אדמין בלבד. הפעולה עוברת ל-bloc החתום.
  | "billing.manage"
  // MOD-1 (bloc MG-S1179, החלטה 584): דיווחים על הודעות פרטיות — התוכן שהמדווח בחר, הקבצים שדווחו, "נבדק" ו"פתיחה מחדש". מנהל
  // וסופר-אדמין בלבד (viewer לא רואה גם את הרשימה: מי דיווח על מי). נבדק כאן וגם ב-bloc; כל פתיחה נרשמת.
  | "dm_reports.read"
  | "dm_reports.manage"
  // bloc SAFETY-1 (MG-S1241, החלטות 676–677): דיווחים על תוכן מהצ'אט, מהלוח ומהשוק — התור, פתיחת פריט (נרשמת), הסתרה / החזרה /
  // העברה לוועד. מנהל וסופר-אדמין בלבד (viewer לא רואה גם את התור: יש בו גם הודעות על מודעה, שהן שיחה של שניים). נבדק כאן וגם ב-bloc.
  | "content_reports.read"
  | "content_reports.manage"
  // bloc HOME-STUDIO-1 (החלטות 684–694): "מסך הבית" — כרטיסים של bloc במסך הבית של הדיירים והוועד. צפייה ברשימה, במפה ובספירות
  // (בלי מי) — כולם; יצירה, עריכה, פרסום, השהיה, "מה חדש ב-bloc" והמתג הכללי — מנהל וסופר-אדמין (נבדק כאן וגם ב-bloc).
  | "home_studio.read"
  | "home_studio.manage"
  // bloc OPS-1 (שלב 9, החלטות 752–755): מרכז התפעול — צפייה לכולם; תקלות ותרגולי שחזור — admin וסופר-אדמין.
  | "ops.read"
  | "ops.manage"
  // bloc LAUNCH-2 (שלב 11, החלטה 775): תיבת המשוב על bloc — קריאה לכולם (בלי מי שלח); סטטוס והערה — admin וסופר-אדמין.
  | "feedback.read"
  | "feedback.manage"
  // bloc LAUNCH-3a (שלב 11, החלטות 782, 786): "מסמכים" — הקבלות שהוועדים הנפיקו והחשבוניות שעסקים נתנו. הרשימה (בלי שמות, הדירה בלבד)
  // — כולם; פתיחה של מסמך מלא / קובץ — admin וסופר-אדמין (נבדק כאן וגם ב-bloc; כל פתיחה נרשמת).
  | "documents.read"
  | "documents.open"
  // bloc PANEL-OPS-1 (החלטות 917–924): חיפוש (כולם; פרטי קשר מוסתרים למי שאין לו contact.read), פרטי קשר מלאים (תמיכה ומעלה —
  // כל פתיחה של דף אדם נרשמת), מצב המשתמש והערות הצוות (תמיכה ומעלה), הארכת ניסיון (תמיכה ומנהל — עד 14 ימים פעם אחת;
  // סופר-אדמין — גם שוב; נבדק גם ב-bloc), יומן הפעולות וייצוא שלו (מנהל ומעלה), באנר המערכת (צפייה — כולם; פרסום וסיום —
  // מנהל ומעלה).
  | "search.read"
  | "contact.read"
  | "user_status.read"
  | "staff_notes.manage"
  | "trial.extend"
  | "audit.read"
  | "banner.read"
  | "banner.manage";

// viewer: read-only everywhere. support: answers customers (no money, roles, blocks or approvals). admin: operational writes.
// superadmin: all.
const MATRIX: Record<PanelRole, Permission[]> = {
  viewer: [
    "buildings.read",
    "payments.read",
    "tenants.read",
    "ads.read",
    "stories.read",
    "home_studio.read",
    "ops.read",
    "feedback.read",
    "documents.read",
    "search.read",
    "banner.read",
  ],
  support: [
    "buildings.read",
    "payments.read",
    "tenants.read",
    "ops.read",
    "feedback.read",
    "search.read",
    "contact.read",
    "user_status.read",
    "staff_notes.manage",
    "trial.extend",
    "banner.read",
  ],
  admin: [
    "broadcast.send",
    "broadcast.manage",
    "buildings.read",
    "buildings.modify",
    "payments.read",
    "payments.create",
    "tenants.read",
    "tenants.modify",
    "management.approve",
    "suppliers.verify",
    "committee.manage",
    "ads.read",
    "ads.manage",
    "stories.read",
    "stories.manage",
    "dm_reports.read",
    "dm_reports.manage",
    "content_reports.read",
    "content_reports.manage",
    "home_studio.read",
    "home_studio.manage",
    "ops.read",
    "ops.manage",
    "feedback.read",
    "feedback.manage",
    "documents.read",
    "documents.open",
    "search.read",
    "contact.read",
    "user_status.read",
    "staff_notes.manage",
    "trial.extend",
    "audit.read",
    "banner.read",
    "banner.manage",
  ],
  superadmin: [
    "broadcast.send",
    "broadcast.manage",
    "buildings.read",
    "buildings.modify",
    "payments.read",
    "payments.create",
    "tenants.read",
    "tenants.modify",
    "management.approve",
    "management.invite",
    "management.exception",
    "suppliers.verify",
    "committee.manage",
    "admins.manage",
    "security.manage",
    "ads.read",
    "ads.manage",
    "stories.read",
    "stories.manage",
    "stories.pilot",
    "billing.manage",
    "dm_reports.read",
    "dm_reports.manage",
    "content_reports.read",
    "content_reports.manage",
    "home_studio.read",
    "home_studio.manage",
    "ops.read",
    "ops.manage",
    "feedback.read",
    "feedback.manage",
    "documents.read",
    "documents.open",
    "search.read",
    "contact.read",
    "user_status.read",
    "staff_notes.manage",
    "trial.extend",
    "audit.read",
    "banner.read",
    "banner.manage",
  ],
};

export function can(role: PanelRole | undefined | null, permission: Permission): boolean {
  if (!role) return false;
  return (MATRIX[role] ?? []).includes(permission);
}

/** Permissions granted to a role — handy for asserting the matrix in tests. */
export function permissionsFor(role: PanelRole): readonly Permission[] {
  return MATRIX[role] ?? [];
}
