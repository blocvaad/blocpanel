// src/components/layout/navIcons.ts, panel 66 (הבעלים 12/12 21:43: "ותתאים כל אחד לנושא שלו בעיצוב אישי"): לכל קטגוריה אייקון משלה,
// בסגנון של bloc, ואף שתיים לא חולקות ציור (עד עכשיו משוב וביקורות היו אותו כוכב, סטורי ודיווחים אותו דגל, פרסומות ובאנר אותו רמקול).
// התפריט, הסרגל התחתון והכותרת של המסך. הגלולות של הסקירה ממשיכות עם ICONS של Sidebar, כמו שהבעלים ביקש ("אל תגע").
import * as I from "@/components/icons";
import type { IconType } from "@/components/icons";

export const NAV_ICON: Record<string, IconType> = {
  "/overview": I.LayoutDashboard, "/live": I.Radio, "/analytics": I.BarChart3, "/feedback": I.Feedback,
  "/buildings": I.Building2, "/new-buildings": I.BuildingNew, "/tenants": I.Users, "/management-companies": I.Briefcase,
  "/suppliers": I.BadgeCheck, "/committee": I.UserCheck, "/tickets": I.Wrench,
  "/money": I.ShieldShekel, "/payments": I.CreditCard, "/collection": I.Landmark, "/debt": I.TrendingDown,
  "/documents": I.FileText, "/billing": I.Wallet, "/billing/payers": I.Receipt,
  "/broadcast": I.PaperPlane, "/ads": I.Megaphone, "/home-studio": I.LayoutTemplate, "/home-movies": I.Film,
  "/stories": I.Story, "/dm-reports": I.ChatLock, "/content-reports": I.Flag, "/review-reports": I.StarReview,
  "/ops": I.Activity, "/search": I.SearchDuo, "/system-banner": I.Banner, "/security": I.ShieldCheck,
  "/logs": I.ScrollText, "/archive": I.Archive, "/settings": I.Settings,
};

/** האייקון של קטגוריה לפי הכתובת שלה. */
export function navIcon(href: string | null | undefined): IconType {
  return (href && Object.prototype.hasOwnProperty.call(NAV_ICON, href) ? NAV_ICON[href] : undefined) ?? I.LayoutDashboard;
}

/** אייקון לפי שם (lib/notifications מחזירה שמות, כדי להישאר בלי React). */
export function iconByName(name: string): IconType {
  const all = I as unknown as Record<string, IconType>;
  return (Object.prototype.hasOwnProperty.call(all, name) && typeof all[name] === "function" ? all[name] : undefined) ?? I.Bell;
}
