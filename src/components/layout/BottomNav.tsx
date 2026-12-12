"use client";
// panel 65 (הבעלים 11/12: "בכיוון של bloc"): הסרגל התחתון בטלפון: ארבעת המקומות הראשונים שהתפקיד רואה (סקירה, בניינים, חברות ניהול,
// בקרת כסף, ואם אין: חיפוש ותקלות), והחמישי "הכל" פותח את התפריט המלא. הפעיל, גלולה סגולה רכה סביב האייקון. במחשב, מוסתר (יש תפריט צד).
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { PanelAdmin } from "@/lib/auth";
import { activeHref, bottomNavFor } from "@/lib/nav";
import { ICONS } from "./Sidebar";
import { NAV_ICON } from "./navIcons";
import { LayoutDashboard, Menu } from "@/components/icons";

/** השם הקצר בסרגל (המקום צר): "סקירה כללית" → "סקירה". */
export function shortLabel(label: string): string {
  const SHORT: Record<string, string> = { "סקירה כללית": "סקירה", "חברות ניהול": "חברות", "בקרת כסף": "כסף" };
  return SHORT[label] ?? label;
}

export default function BottomNav({ admin, onAll, menuOpen }: { admin: PanelAdmin; onAll: () => void; menuOpen: boolean }) {
  const pathname = usePathname();
  const items = bottomNavFor(admin.role);
  const current = activeHref(pathname);
  const inBar = items.some((it) => it.href === current);
  return (
    <nav className="bottom-nav" aria-label="ניווט מהיר" data-bottom-nav="">
      {items.map((it) => {
        const Icon = NAV_ICON[it.href] ?? ICONS[it.icon] ?? LayoutDashboard;
        const active = it.href === current;
        return (
          <Link key={it.href} href={it.href} className={active ? "active" : undefined} aria-current={active ? "page" : undefined}>
            <span className="bn-icon"><Icon size={22} /></span>
            {shortLabel(it.label)}
          </Link>
        );
      })}
      <button type="button" onClick={onAll} className={menuOpen || (!inBar && current !== null) ? "active" : undefined} aria-expanded={menuOpen} data-bottom-all="">
        <span className="bn-icon"><Menu size={22} /></span>
        הכל
      </button>
    </nav>
  );
}
