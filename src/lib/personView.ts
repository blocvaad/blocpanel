// src/lib/personView.ts — "מי צפה בפרטי דייר" (bloc PANEL-OPS-1, החלטה 923; ביקורת הפאנל #5). שרת בלבד.
//
// עד עכשיו פתיחה של דף אדם עם פרטי קשר מלאים לא נרשמה בכלל (מסמכים ודיווחים כן) — אין עקבות למי שצפה בטלפון ובמייל של
// דייר, מול חוק הגנת הפרטיות ובתחקיר אחרי דליפה. עכשיו: PERSON_VIEWED ביומן הפאנל לכל מי שרואה פרטים מלאים
// (contact.read), פעם אחת לחצי שעה לכל איש צוות ואדם (רענון הדף לא מציף את היומן). קריאה שנכשלה — רושמים בכל זאת.
import { auditLog, type PanelAdmin } from "@/lib/auth";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Db = { from: (table: string) => any };
export const PERSON_VIEW_WINDOW_MS = 30 * 60_000;

/** true — נשלחה שורה חדשה ליומן (כשל ברישום מדווח בתוך auditLog: Sentry והפעמון); false — כבר נרשם בחצי השעה האחרונה. */
export async function logPersonView(
  db: Db, admin: PanelAdmin, personId: string, ip?: string, now: Date = new Date(),
  log: typeof auditLog = auditLog,
): Promise<boolean> {
  const since = new Date(now.getTime() - PERSON_VIEW_WINDOW_MS).toISOString();
  const { data, error } = await db.from("panel_audit_logs").select("id")
    .eq("admin_id", admin.id).eq("action", "PERSON_VIEWED").eq("entity_id", personId).gte("created_at", since).limit(1);
  if (!error && Array.isArray(data) && data.length > 0) return false;
  await log(admin, "PERSON_VIEWED", "person", personId, { contact: true }, ip);
  return true;
}
