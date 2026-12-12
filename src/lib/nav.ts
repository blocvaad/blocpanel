// src/lib/nav.ts — ניווט הפאנל, מקובץ לפי תחום (במקום 16 פריטים שטוחים).
import { can, type PanelRole, type Permission } from "./permissions";

export type NavItem = { href: string; label: string; icon: string; permission?: Permission; superadminOnly?: boolean; badge?: NavBadge };
/** bloc COMPANY-1 (החלטה 654): מונה ליד הפריט — מה שממתין לצוות (/api/nav-counts). LAUNCH-2 (775): משוב חדש. */
export type NavBadge = "companies" | "feedback";
export type NavCounts = { companies: number | null; links: number | null; feedback?: number | null; leads?: number | null };

/**
 * המספר שליד הפריט. חברות: חברות שממתינות לאישור + בקשות לבניינים בלי ועד + פניות חדשות להזמנה (bloc MGMT-TRUST)
 * (לא נטען — כולם null — null, לא 0). משוב: כמה משובים חדשים (לא נטען — null).
 */
export function badgeCount(badge: NavBadge | undefined, counts: NavCounts | null): number | null {
  if (!badge || !counts) return null;
  if (badge === "feedback") return typeof counts.feedback === "number" ? counts.feedback : null;
  const leads = typeof counts.leads === "number" ? counts.leads : null;
  if (counts.companies === null && counts.links === null && leads === null) return null;
  return (counts.companies ?? 0) + (counts.links ?? 0) + (leads ?? 0);
}
export type NavGroup = { title: string; items: NavItem[] };

export const NAV_GROUPS: NavGroup[] = [
  { title: "סקירה", items: [
    { href: "/overview",  label: "סקירה כללית", icon: "LayoutDashboard" },
    { href: "/live",      label: "חי",           icon: "Radio" },
    { href: "/analytics", label: "אנליטיקה",     icon: "BarChart3" },
    // bloc LAUNCH-2 (775): המשוב על bloc מהאפליקציה — עם מונה של החדשים
    { href: "/feedback",  label: "משוב",          icon: "Star", permission: "feedback.read", badge: "feedback" },
  ]},
  { title: "בניינים ואנשים", items: [
    { href: "/buildings",            label: "בניינים",      icon: "Building2", permission: "buildings.read" },
    // bloc LAUNCH-2 (774, 776): אין פיילוט סגור — כל בניין מ-30 הימים האחרונים, ההתקדמות שלו, והניסיון שנגמר בקרוב
    { href: "/new-buildings",        label: "בניינים חדשים", icon: "Sparkles", permission: "buildings.read" },
    { href: "/tenants",              label: "דיירים וועד",  icon: "Users",     permission: "tenants.read" },
    { href: "/management-companies", label: "חברות ניהול", icon: "Briefcase", badge: "companies" },
    { href: "/suppliers",            label: "ספקים ואימות", icon: "BadgeCheck" },
    { href: "/committee",            label: "המשכיות ועד",  icon: "UserCheck",   permission: "buildings.read" },
    { href: "/tickets",              label: "תקלות",        icon: "Wrench" },
  ]},
  { title: "כסף", items: [
    { href: "/money",    label: "בקרת כסף",     icon: "ShieldAlert", permission: "payments.read" },
    { href: "/payments", label: "תשלומי דיירים", icon: "CreditCard",  permission: "payments.read" },
    { href: "/collection", label: "ספקי סליקה",  icon: "Landmark",    permission: "payments.read" },
    { href: "/debt",     label: "חובות",         icon: "TrendingDown", permission: "payments.read" },
    // bloc LAUNCH-3a (שלב 11, החלטות 782, 786): הקבלות שהוועדים הנפיקו והחשבוניות שעסקים נתנו — לבירור תלונה
    { href: "/documents", label: "מסמכים",       icon: "FileText",    permission: "documents.read" },
    { href: "/billing",  label: "מנויים ל-bloc", icon: "Wallet",      superadminOnly: true },
    // bloc PAY-HYP-2b (1113–1114): מי שילם ל-bloc ב-Hyp, כמה נוצל, כמה מגיע — ורישום החזר שנעשה בפורטל של Hyp
    { href: "/billing/payers", label: "משלמים והחזרים", icon: "Receipt", superadminOnly: true },
  ]},
  { title: "תקשורת", items: [
    { href: "/broadcast", label: "הודעות לבניינים", icon: "Send", permission: "broadcast.send" },
    { href: "/ads",       label: "פרסומות",          icon: "Megaphone", permission: "ads.read" },
    // bloc HOME-STUDIO-1: כרטיסים של bloc במסך הבית של הדיירים והוועד
    { href: "/home-studio", label: "מסך הבית",       icon: "LayoutTemplate", permission: "home_studio.read" },
    // bloc HOME-12 (החלטה 947): "סרט הערב" — הסרט של כל יום בבית, עם הטריילר הרשמי ביוטיוב
    { href: "/home-movies", label: "סרט הערב",       icon: "Film", permission: "home_studio.read" },
    { href: "/stories",   label: "סטורי - מיתון",    icon: "Flag",      permission: "stories.read" },
    { href: "/dm-reports", label: "דיווחים על הודעות פרטיות", icon: "MessageCircle", permission: "dm_reports.read" },
    { href: "/content-reports", label: "דיווחים על תוכן", icon: "Flag", permission: "content_reports.read" },
    // bloc SUPPLIER-3 (903–904): בקשות של ספקים לבדוק ביקורת שנכתבה עליהם
    { href: "/review-reports", label: "ביקורות על ספקים", icon: "Star", permission: "content_reports.read" },
  ]},
  { title: "מערכת", items: [
    // bloc OPS-1 (שלב 9, החלטה 752): מרכז התפעול — משימות, גיבוי ושחזור, תורים, תקלות וספרי הפעלה
    { href: "/ops",      label: "תפעול",      icon: "Activity", permission: "ops.read" },
    // bloc PANEL-OPS-1 (ביקורת הפאנל #19): הרשאה מפורשת לכל פריט. החיפוש — לכולם (פרטי קשר מוסתרים למי שאין לו
    // contact.read); היומן — מנהל ומעלה (audit.read); הארכיב — מי שרואה בניינים. באנר המערכת — צפייה לכולם, פרסום למנהל ומעלה.
    { href: "/search",   label: "חיפוש",      icon: "Search", permission: "search.read" },
    { href: "/system-banner", label: "באנר מערכת", icon: "Megaphone", permission: "banner.read" },
    { href: "/security", label: "אבטחה",      icon: "ShieldCheck" },
    { href: "/logs",     label: "לוג פעולות", icon: "ScrollText", permission: "audit.read" },
    { href: "/archive",  label: "ארכיב",      icon: "Archive", permission: "buildings.read" },
    { href: "/settings", label: "הגדרות",     icon: "Settings" },
  ]},
];

/** כותרת לסרגל העליון — הפריט עם ה-prefix הארוך ביותר שמתאים לנתיב. */
/** הפריט הפעיל בתפריט: הכתובת הארוכה ביותר שמתאימה (בדיוק, או כתחילית של נתיב) — "/billing/payers" לא מדליק גם את "/billing". */
export function activeHref(pathname: string): string | null {
  let best: string | null = null;
  for (const g of NAV_GROUPS) for (const it of g.items) {
    const hit = pathname === it.href || pathname.startsWith(it.href + "/");
    if (hit && (!best || it.href.length > best.length)) best = it.href;
  }
  return best;
}

export function pageTitle(pathname: string): string {
  let best: { href: string; label: string } | null = null;
  for (const g of NAV_GROUPS) for (const it of g.items) {
    const hit = pathname === it.href || pathname.startsWith(it.href + "/");
    if (hit && (!best || it.href.length > best.href.length)) best = it;
  }
  return best?.label ?? "פאנל";
}

/** panel 65: הקטגוריות שהתפקיד רואה (אותו סינון כמו בתפריט): לתפריט, לסרגל התחתון ולגלולות בסקירה. קבוצה ריקה יורדת. */
export function navFor(role: PanelRole): NavGroup[] {
  return NAV_GROUPS
    .map((g) => ({ title: g.title, items: g.items.filter((it) => (!it.superadminOnly || role === "superadmin") && (!it.permission || can(role, it.permission))) }))
    .filter((g) => g.items.length > 0);
}

/** panel 65: הפריט של הנתיב (בשביל האייקון של הכותרת): אותה התאמה כמו activeHref. */
export function navItemOf(pathname: string): NavItem | null {
  const href = activeHref(pathname);
  for (const g of NAV_GROUPS) for (const it of g.items) if (it.href === href) return it;
  return null;
}

/** panel 65: ארבעת המקומות בסרגל התחתון בטלפון (כמו ב-bloc): לפי הסדר, רק מה שהתפקיד רואה; החמישי הוא "הכל" (התפריט המלא). */
export const BOTTOM_NAV_PREFERRED = ["/overview", "/buildings", "/management-companies", "/money", "/search", "/tickets"] as const;
export function bottomNavFor(role: PanelRole): NavItem[] {
  const all = navFor(role).flatMap((g) => g.items);
  return BOTTOM_NAV_PREFERRED.map((h) => all.find((it) => it.href === h)).filter((it): it is NavItem => !!it).slice(0, 4);
}
