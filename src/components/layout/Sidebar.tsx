"use client";
// bloc COMPANY-1 (MG-S1252, החלטה 654): מונה ליד "חברות ניהול" — חברות שממתינות לאישור ובקשות לבניינים בלי ועד (/api/nav-counts,
// פעם בכניסה ובכל מעבר מסך). לא נטען — בלי מספר.
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { PanelAdmin } from "@/lib/auth";
import {
  LayoutDashboard, Building2, Users, CreditCard, Wrench,
  ScrollText, Settings, LogOut, BarChart3, X, Send, Search, Archive, TrendingDown, ShieldCheck, Radio, Briefcase, Wallet,
  BadgeCheck, ShieldAlert, UserCheck, Megaphone, Landmark, Flag, MessageCircle, LayoutTemplate, Activity, FileText, Sparkles, Star, Film, Receipt,
} from "lucide-react";
import { NAV_GROUPS, activeHref, badgeCount, type NavCounts } from "@/lib/nav";
import { can } from "@/lib/permissions";

const ICONS: Record<string, typeof LayoutDashboard> = {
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
      .then((j) => { if (alive && j) setCounts({ companies: typeof j.companies === "number" ? j.companies : null, links: typeof j.links === "number" ? j.links : null, feedback: typeof j.feedback === "number" ? j.feedback : null }); })
      .catch(() => { /* בלי מספר */ });
    return () => { alive = false; };
  }, [pathname]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  return (
    <aside style={{
      width: "280px",
      flexShrink: 0,
      background: "var(--surface)",
      borderLeft: "1px solid var(--border)",
      display: "flex",
      flexDirection: "column",
      height: "100dvh",
      transition: "transform .28s cubic-bezier(.16,1,.3,1)",
    }}
    className={!isOpen ? "sidebar closed" : "sidebar"}>

      {/* Header */}
      <div style={{ padding: "20px 18px 16px", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          {/* MOD-1 (MG-S1177): הלוגו של הפאנל (bloc panel) */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/panel-logo.svg" alt="" width={36} height={36} style={{ borderRadius: "9px", display: "block", flexShrink: 0 }} data-panel-logo="" />
          <div>
            <div style={{ fontSize: "16px", fontWeight: "700", color: "var(--text)", letterSpacing: "-.02em" }}>blocpanel</div>
            <div style={{ fontSize: "11px", color: "var(--text-3)", marginTop: "1px", fontFamily: "var(--mono)" }}>super admin</div>
          </div>
        </div>
        <button onClick={onClose} style={{
          background: "none", border: "none", color: "var(--text-3)",
          padding: "6px", cursor: "pointer", borderRadius: "6px",
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>
          <X size={18} />
        </button>
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, padding: "10px", overflowY: "auto" }}>
        {NAV_GROUPS.map((group) => {
          const items = group.items.filter((it) =>
            (!it.superadminOnly || admin.role === "superadmin") && (!it.permission || can(admin.role, it.permission)));
          if (!items.length) return null;
          return (
            <div key={group.title} style={{ marginBottom: "8px" }}>
              <div style={{ padding: "8px 10px 4px", fontSize: "11px", fontWeight: "600", color: "var(--text-3)", letterSpacing: ".08em" }}>
                {group.title}
              </div>
              {items.map(({ href, label, icon, badge }) => {
                const Icon = ICONS[icon] ?? LayoutDashboard;
                const active = href === activeNav;
                const n = badgeCount(badge, counts);
                return (
                  <Link key={href} href={href} style={{
                    display: "flex", alignItems: "center", gap: "13px",
                    padding: "10px 12px", borderRadius: "9px", marginBottom: "2px",
                    color: active ? "var(--text)" : "var(--text-3)",
                    background: active ? "var(--card)" : "transparent",
                    border: `1px solid ${active ? "var(--border-2)" : "transparent"}`,
                    fontWeight: active ? "600" : "400",
                    fontSize: "15px", transition: "all .15s",
                    textDecoration: "none",
                  }}>
                    <Icon size={18} strokeWidth={active ? 2.2 : 1.7} style={{ flexShrink: 0 }} />
                    {label}
                    {n !== null && n > 0 && (
                      <span data-nav-badge={href} aria-label={`${n} ממתינים`} style={{
                        marginInlineStart: "auto", minWidth: "22px", height: "22px", padding: "0 7px", borderRadius: "99px",
                        background: "#f59e0b", color: "#111", fontSize: "12.5px", fontWeight: 700,
                        display: "inline-flex", alignItems: "center", justifyContent: "center",
                      }}>{n}</span>
                    )}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>

      {/* User footer */}
      <div style={{ padding: "12px", borderTop: "1px solid var(--border)" }}>
        <div style={{
          padding: "12px 14px", borderRadius: "10px",
          background: "var(--card)", border: "1px solid var(--border)",
          marginBottom: "8px", display: "flex", alignItems: "center", gap: "12px",
        }}>
          <div style={{
            width: "36px", height: "36px", borderRadius: "50%",
            background: "#3b82f620", border: "1px solid #3b82f640",
            display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
          }}>
            <span style={{ fontSize: "15px", fontWeight: "700", color: "var(--blue)" }}>{admin.full_name.charAt(0)}</span>
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: "14px", fontWeight: "600", color: "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{admin.full_name}</div>
            <div style={{ fontSize: "12px", color: "var(--text-3)", fontFamily: "var(--mono)" }}>{admin.role}</div>
          </div>
        </div>
        <button onClick={handleLogout} style={{
          display: "flex", alignItems: "center", gap: "10px", width: "100%",
          padding: "11px 12px", borderRadius: "9px", border: "none",
          background: "transparent", color: "var(--text-3)",
          fontSize: "15px", cursor: "pointer", transition: "all .15s",
        }}
          onMouseEnter={e => { (e.currentTarget).style.color = "var(--red)"; (e.currentTarget).style.background = "#ef444412"; }}
          onMouseLeave={e => { (e.currentTarget).style.color = "var(--text-3)"; (e.currentTarget).style.background = "transparent"; }}>
          <LogOut size={17} strokeWidth={1.7} />
          התנתקות
        </button>
      </div>
    </aside>
  );
}
