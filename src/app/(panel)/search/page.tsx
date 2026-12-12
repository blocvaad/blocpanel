"use client";
// החיפוש הגלובלי (bloc PANEL-OPS-1, ביקורת הפאנל #1): אדם (שם / מייל / טלפון), בניין (שם / כתובת / קוד), חברה, ספק ותקלה.
// הקלדה — חיפוש אחרי הפסקה קצרה (300ms), ותשובה ישנה לא דורסת חדשה. כשל — נאמר ("לא הצלחנו לחפש"), לא "לא נמצאו
// תוצאות"; חלק שנכשל — שורה שאומרת מה לא נבדק. התוצאות מקובצות לפי סוג.
import { useEffect, useRef, useState } from "react";
import { Search, Building2, Users, Wrench, Briefcase, BadgeCheck } from "@/components/icons";
import Link from "next/link";

type SearchType = "person" | "building" | "company" | "supplier" | "ticket";
interface Result { type: SearchType; id: string; title: string; sub: string; href: string; badge?: string | null }

const ICONS = { person: Users, building: Building2, company: Briefcase, supplier: BadgeCheck, ticket: Wrench };
const COLORS = { person: "var(--green)", building: "var(--blue)", company: "var(--yellow)", supplier: "var(--blue)", ticket: "var(--red)" };
const GROUP_TITLES: Record<SearchType, string> = { person: "אנשים", building: "בניינים", company: "חברות ניהול", supplier: "ספקים", ticket: "תקלות" };
const ORDER: SearchType[] = ["person", "building", "company", "supplier", "ticket"];

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [failed, setFailed] = useState<SearchType[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    const q = query.trim();
    const mine = ++seq.current;
    if (q.length < 2) { setResults([]); setFailed([]); setError(null); setLoading(false); return; }
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { credentials: "include", cache: "no-store" });
        const json = await res.json().catch(() => ({}));
        if (mine !== seq.current) return;
        if (!res.ok) { setError(typeof json.error === "string" ? json.error : "לא הצלחנו לחפש. נסו שוב."); setResults([]); setFailed([]); }
        else { setError(null); setResults(Array.isArray(json.results) ? json.results : []); setFailed(Array.isArray(json.failed) ? json.failed : []); }
      } catch {
        if (mine !== seq.current) return;
        setError("אין חיבור לשרת. בדקו את החיבור ונסו שוב."); setResults([]); setFailed([]);
      }
      if (mine === seq.current) setLoading(false);
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  const q = query.trim();
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }} dir="rtl">
      <div>
        <h1 style={{ fontSize: "22px", fontWeight: "700", color: "var(--text)", letterSpacing: "-.03em" }}>חיפוש</h1>
        <p style={{ fontSize: "14px", color: "var(--text-3)", marginTop: "3px" }}>אדם לפי שם, מייל או טלפון; בניין לפי שם, כתובת או קוד הצטרפות; חברת ניהול, ספק ותקלה.</p>
      </div>

      <div style={{ position: "relative" }}>
        <Search size={18} style={{ position: "absolute", right: "16px", top: "50%", transform: "translateY(-50%)", color: "var(--text-3)" }} />
        <input className="input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="שם, מייל, טלפון או קוד…" autoFocus
          aria-label="חיפוש" data-search-input="" style={{ paddingRight: "48px", fontSize: "16px", height: "52px" }} />
        {loading && (
          <div style={{ position: "absolute", left: "16px", top: "50%", transform: "translateY(-50%)", fontSize: "13px", color: "var(--text-3)" }}>מחפש…</div>
        )}
      </div>

      {error && <div className="card" role="alert" data-search-error="" style={{ padding: "16px", color: "var(--red)", fontSize: "14px" }}>{error}</div>}
      {!error && failed.length > 0 && (
        <div className="card" role="status" data-search-partial={failed.join(",")} style={{ padding: "12px 16px", fontSize: "14px", color: "var(--text-2)" }}>
          חלק מהחיפוש לא נטען ({failed.map((f) => GROUP_TITLES[f]).join(", ")}). התוצאות שלמטה לא כוללות אותו.
        </div>
      )}

      {!error && results.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: "14px" }} data-search-results={results.length}>
          {ORDER.filter((t) => results.some((r) => r.type === t)).map((t) => (
            <section key={t} aria-label={GROUP_TITLES[t]} data-search-group={t} style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <h2 style={{ fontSize: "13px", color: "var(--text-3)", fontWeight: 600 }}>{GROUP_TITLES[t]}</h2>
              {results.filter((r) => r.type === t).map((r) => {
                const Icon = ICONS[r.type];
                const color = COLORS[r.type];
                return (
                  <Link key={`${r.type}-${r.id}`} href={r.href} style={{ textDecoration: "none" }} data-search-result={r.type}>
                    <div className="card" style={{ padding: "14px 16px", display: "flex", alignItems: "center", gap: "14px", minHeight: "56px" }}>
                      <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: `color-mix(in srgb, ${color} 9%, transparent)`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                        <Icon size={17} color={color} />
                      </div>
                      {/* בטלפון (390px) השם והפרטים לא נחתכים: הסוג כבר בכותרת הקבוצה ובאייקון, והסטטוס עובר לשורת השם */}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                          <span style={{ fontSize: "15px", fontWeight: 600, color: "var(--text)", overflowWrap: "anywhere" }}>{r.title}</span>
                          {r.badge && <span className="badge badge-yellow" style={{ fontSize: "12px" }} data-search-badge="">{r.badge}</span>}
                        </div>
                        <div style={{ fontSize: "13px", color: "var(--text-3)", marginTop: "2px", overflowWrap: "anywhere", lineHeight: 1.5 }}>{r.sub}</div>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </section>
          ))}
        </div>
      )}

      {q.length >= 2 && !loading && !error && results.length === 0 && (
        <div className="card" data-search-empty="" style={{ padding: "40px", textAlign: "center", color: "var(--text-3)" }}>
          {failed.length ? "לא נמצא דבר במה שנבדק." : `לא נמצאו תוצאות עבור "${q}"`}
        </div>
      )}

      {q.length < 2 && (
        <div className="card" style={{ padding: "32px", textAlign: "center" }}>
          <Search size={32} style={{ color: "var(--text-3)", margin: "0 auto 12px" }} />
          <div style={{ fontSize: "14px", color: "var(--text-3)" }}>הקלידו לפחות 2 תווים</div>
        </div>
      )}
    </div>
  );
}
