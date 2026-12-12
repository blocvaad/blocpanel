"use client";
// panel 65 (הבעלים 11/12: "במקום קטגוריות מרובעים: אליפסה"): כל הקטגוריות שהתפקיד רואה, כגלולות עם האייקון בעיגול, לפי הקבוצות של
// התפריט. בטלפון כל קבוצה היא שורה שגוללים לצד (אין צורך לפתוח את התפריט), במחשב: נשברות לשורות.
// panel 66 (הבעלים 12/12 22:33: "בסקירה אני רוצה בעיצוב אישי, אבל כמו שהיה קודם, רק משודרג יותר"): לכל קטגוריה האייקון האישי שלה
// (אותו ציור כמו בתפריט, navIcons), במראה של הגלולות: סגול בעיגול לבנדר, בשלוש שכבות (globals.css, ‎.cat-ic). הגלולות עצמן כמו שהיו.
import Link from "next/link";
import { navFor } from "@/lib/nav";
import type { PanelRole } from "@/lib/permissions";
import { navIcon } from "./navIcons";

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
              const Icon = navIcon(it.href);
              return (
                <Link key={it.href} href={it.href} className="cat-pill" data-category={it.href}>
                  <span className="icon-circle cat-ic"><Icon size={26} /></span>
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
