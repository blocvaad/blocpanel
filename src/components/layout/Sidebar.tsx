"use client";
// bloc COMPANY-1 (MG-S1252, החלטה 654): מונה ליד "חברות ניהול" — חברות שממתינות לאישור ובקשות לבניינים בלי ועד (/api/nav-counts,
// פעם בכניסה ובכל מעבר מסך). לא נטען — בלי מספר.
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { PanelAdmin } from "@/lib/auth";
// panel 66: לכל קטגוריה האייקון האישי שלה בסגנון של bloc (navIcons). ICONS (לפי השם ב-nav.ts) נשאר רק כגיבוי, מאותו סט:
// אין יותר סט שני של אייקונים בדפדפן (הסט הדו-גוני של panel 65 יצא).
import {
  LayoutDashboard, Building2, Users, CreditCard, Wrench,
  ScrollText, Settings, BarChart3, Send, Search, Archive, TrendingDown, ShieldCheck, Radio, Briefcase, Wallet,
  BadgeCheck, ShieldAlert, UserCheck, Megaphone, Landmark, Flag, MessageCircle, LayoutTemplate, Activity, FileText, Sparkles, Star, Film, Receipt,
  X,
} from "@/components/icons";
import { activeHref, badgeCount, navFor, type NavCounts } from "@/lib/nav";
import { ROLE_LABELS } from "@/lib/permissions";
import LogoutButton from "./LogoutButton";
import { NAV_ICON } from "./navIcons";

export const ICONS: Record<string, typeof LayoutDashboard> = {
  LayoutDashboard, Building2, Users, CreditCard, Wrench, ScrollText, Settings, BarChart3, Send, Search,
  Archive, TrendingDown, ShieldCheck, Radio, Briefcase, Wallet, Receipt, BadgeCheck, ShieldAlert, UserCheck, Megaphone, Landmark, Flag, MessageCircle, Film,
  LayoutTemplate, Activity, FileText, Sparkles, Star,
};

interface Props { admin: PanelAdmin; isOpen: boolean; onClose: () => void; }

export default function Sidebar({ admin, isOpen, onClose }: Props) {
  const pathname = usePathname();
  const activeNav = activeHref(pathname);
  const [counts, setCounts] = useState<NavCounts | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/nav-counts", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { if (alive && j) setCounts({ companies: typeof j.companies === "number" ? j.companies : null, links: typeof j.links === "number" ? j.links : null, feedback: typeof j.feedback === "number" ? j.feedback : null, leads: typeof j.leads === "number" ? j.leads : null }); })
      .catch(() => { /* בלי מספר */ });
    return () => { alive = false; };
  }, [pathname]);

  // panel 66: גם בלי רשת (הבקשה נכשלת) — עוברים למסך הכניסה, לא נתקעים בפנים.
  async function handleLogout() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch { /* בלי רשת: העוגייה תפוג בשרת; מסך הכניסה בכל מקרה */ }
    window.location.href = "/login";
  }

  // panel 65: התפריט מאפס: לבן, הלוגו (ה-P) למעלה, כל קטגוריה גלולה עם האייקון בעיגול; הפעילה בסגול רך והאייקון שלה סגול מלא.
  return (
    <aside style={{
      width: "var(--sidebar-w)",
      flexShrink: 0,
      background: "var(--bg)",
      borderLeft: "1px solid var(--border)",
      display: "flex",
      flexDirection: "column",
      height: "100dvh",
      transition: "transform .28s cubic-bezier(.16,1,.3,1)",
    }}
    className={!isOpen ? "sidebar closed" : "sidebar"}>

      {/* Header */}
      <div style={{ padding: "20px 18px 14px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
        <Link href="/overview" style={{ display: "flex", alignItems: "center", gap: "12px", textDecoration: "none", minWidth: 0 }}>
          {/* MOD-1 (MG-S1177), panel 65: הלוגו של הפאנל, ה-P הסגול (אותו קובץ של האפליקציה המותקנת) */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon-panel-192.png" alt="" width={44} height={44} style={{ borderRadius: "50%", display: "block", flexShrink: 0, border: "1px solid var(--border)" }} data-panel-logo="" />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: "17px", fontWeight: 800, color: "var(--text)", letterSpacing: "-.01em" }}>פאנל הניהול</div>
            <div style={{ fontSize: "12.5px", color: "var(--text-3)", marginTop: "1px" }}>{ROLE_LABELS[admin.role] ?? admin.role}</div>
          </div>
        </Link>
        <button type="button" onClick={onClose} aria-label="סגירת התפריט" className="mobile-close" style={{
          display: "none", width: "40px", height: "40px", borderRadius: "50%", border: "none",
          background: "var(--surface)", color: "var(--text-2)", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0,
        }}>
          <X size={18} />
        </button>
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, padding: "4px 12px 12px", overflowY: "auto" }} aria-label="הקטגוריות של הפאנל">
        {navFor(admin.role).map((group) => (
          <div key={group.title} style={{ marginBottom: "6px" }}>
            <div className="nav-group-title">{group.title}</div>
            {group.items.map(({ href, label, icon, badge }) => {
              // panel 66: האייקון של bloc לכל קטגוריה (navIcons); ICONS נשאר לגלולות של הסקירה
              const Icon = NAV_ICON[href] ?? ICONS[icon] ?? LayoutDashboard;
              const active = href === activeNav;
              const n = badgeCount(badge, counts);
              return (
                <Link key={href} href={href} className={active ? "nav-pill active" : "nav-pill"} aria-current={active ? "page" : undefined}>
                  <span className="nav-dot"><Icon size={19} /></span>
                  <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</span>
                  {n !== null && n > 0 && (
                    <span data-nav-badge={href} aria-label={`${n} ממתינים`} style={{
                      minWidth: "24px", height: "24px", padding: "0 8px", borderRadius: "99px",
                      background: "var(--brand)", color: "#FFFFFF", fontSize: "12.5px", fontWeight: 800,
                      display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                    }}>{n}</span>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* User footer */}
      <div style={{ padding: "12px 14px 16px", borderTop: "1px solid var(--border)" }}>
        <div style={{
          padding: "8px 8px 8px 14px", borderRadius: "var(--pill)",
          background: "var(--surface)",
          marginBottom: "10px", display: "flex", alignItems: "center", gap: "12px",
        }}>
          <div style={{
            width: "40px", height: "40px", borderRadius: "50%",
            background: "var(--brand)", color: "#FFFFFF",
            display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
          }}>
            <span style={{ fontSize: "16px", fontWeight: 800 }}>{admin.full_name.charAt(0)}</span>
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: "14.5px", fontWeight: 700, color: "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{admin.full_name}</div>
            <div style={{ fontSize: "12.5px", color: "var(--text-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} dir="ltr">{admin.email}</div>
          </div>
        </div>
        {/* bloc LAUNCH-UX (1229): כפתור ההתנתקות של bloc — כמו בהגדרות (לבן, מסגרת אדומה, האייקון והמילה באדום) */}
        <LogoutButton onClick={handleLogout} />
      </div>
    </aside>
  );
}
