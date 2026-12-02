// src/lib/invites.ts — הזמנת איש צוות בקישור חד-פעמי (bloc PANEL-OPS-1, החלטה 918; ביקורת הפאנל #9, #18). שרת בלבד.
//
// עד עכשיו סופר-אדמין יצר מנהל עם סיסמה שהוא בחר (סיסמה ששניים יודעים), בלי קוד אישור, והשגיאה הגולמית של המסד חזרה למסך.
// עכשיו: סופר-אדמין מזמין (שם, מייל, תפקיד — מנהל / תמיכה / צפייה), עם קוד אישור; נוצר קישור של 72 שעות שנשלח במייל
// ומוצג פעם אחת להעתקה. במסד נשמרת רק טביעת SHA-256 של הקישור (panel_admin_invites, SQL 276). מי שפותח את הקישור בוחר
// סיסמה (12+ תווים) ונכנס כרגיל עם קוד במייל. הזמנה חדשה לאותו מייל מבטלת את הקודמת; קישור משמש פעם אחת.
import { createHash, randomBytes } from "crypto";

export const INVITE_TTL_HOURS = 72;
export const INVITE_TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;
export type InviteRole = "admin" | "support" | "viewer";
export type InviteRow = {
  id: string; email: string; full_name: string; role: InviteRole; expires_at: string; created_by_email: string; created_at: string;
  accepted_at: string | null; revoked_at: string | null;
};
export type InviteState = "open" | "expired" | "accepted" | "revoked";

/** קישור חדש: 32 בתים אקראיים (43 תווי base64url) והטביעה שנשמרת. */
export function newInviteToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: inviteHash(token) };
}

export const inviteHash = (token: string) => createHash("sha256").update(`blocpanel/invite/v1|${token}`).digest("hex");

export function inviteState(r: Pick<InviteRow, "expires_at" | "accepted_at" | "revoked_at">, now: Date = new Date()): InviteState {
  if (r.accepted_at) return "accepted";
  if (r.revoked_at) return "revoked";
  return Date.parse(r.expires_at) > now.getTime() ? "open" : "expired";
}

export const INVITE_STATE_LABEL: Record<InviteState, string> = { open: "ממתינה", expired: "פג תוקף", accepted: "התקבלה", revoked: "בוטלה" };

/** הכתובת של הפאנל לקישור: הדומיין של הייצור ב-Vercel, ואם אין — הכתובת שהבקשה הגיעה אליה. */
export function panelOrigin(reqUrl: string, env: Record<string, string | undefined> = process.env): string {
  const prod = (env.VERCEL_PROJECT_PRODUCTION_URL ?? "").trim();
  if (prod) return `https://${prod.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;
  return new URL(reqUrl).origin;
}

export const inviteLink = (origin: string, token: string) => `${origin}/invite/${token}`;
export const inviteExpiry = (now: Date = new Date()) => new Date(now.getTime() + INVITE_TTL_HOURS * 3_600_000).toISOString();
