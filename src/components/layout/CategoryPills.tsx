"use client";
// panel 65 (הבעלים 11/12: "במקום קטגוריות מרובעים: אליפסה"): כל הקטגוריות שהתפקיד רואה, כגלולות עם האייקון בעיגול, לפי הקבוצות של
// התפריט. בטלפון כל קבוצה היא שורה שגוללים לצד (אין צורך לפתוח את התפריט), במחשב: נשברות לשורות.
import Link from "next/link";
import { navFor } from "@/lib/nav";
import type { PanelRole } from "@/lib/permissions";
import { ICONS } from "./Sidebar";
import { LayoutDashboard } from "@/components/icons";

export default function CategoryPills({ role, skip = [] }: { role: PanelRole; skip?: string[] }) {
  const groups = navFor(role)
    .map((g) => ({ ...g, items: g.items.filter((it) => !skip.includes(it.href)) }))
    .filter((g) => g.items.length > 0);
  return (
    <div data-category-pills="">
      {groups.map((g) => (
        <section key={g.title} className="cat-section" aria-label={g.title}>
          <h3 className="cat-title">{g.title}</h3>
          <div className="cat-pills">
            {g.items.map((it) => {
              const Icon = ICONS[it.icon] ?? LayoutDashboard;
              return (
                <Link key={it.href} href={it.href} className="cat-pill" data-category={it.href}>
                  <span className="icon-circle"><Icon size={20} /></span>
                  {it.label}
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
