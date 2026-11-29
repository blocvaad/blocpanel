// Explicit panel RBAC (audit P0.5). Authorization lives here, not scattered
// as inline `role === "viewer"` checks across routes. API handlers call
// `can(role, permission)` — the UI hiding a button is never the gate.

export type PanelRole = "superadmin" | "admin" | "viewer";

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
  | "documents.open";

// viewer: read-only everywhere. admin: operational writes. superadmin: all.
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
