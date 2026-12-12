"use client";
import { useState } from "react";
import { Search, ChevronLeft, ChevronRight } from "@/components/icons";
import type { PanelTicket } from "@/types";

const PAGE_SIZE = 20;

const SC: Record<string, { label: string; bg: string; color: string }> = {
  "פתוח":      { label:"פתוח",   bg:"var(--red-soft)", color:"var(--red)" },
  open:        { label:"פתוח",   bg:"var(--red-soft)", color:"var(--red)" },
  "בטיפול":    { label:"בטיפול", bg:"var(--brand-soft)", color:"var(--brand)" },
  in_progress: { label:"בטיפול", bg:"var(--brand-soft)", color:"var(--brand)" },
  "טופל":      { label:"טופל",   bg:"var(--green-soft)", color:"var(--green)" },
  resolved:    { label:"טופל",   bg:"var(--green-soft)", color:"var(--green)" },
  "סגור":      { label:"סגור",   bg:"var(--surface)", color:"var(--text-3)" },
  closed:      { label:"סגור",   bg:"var(--surface)", color:"var(--text-3)" },
};

const UC: Record<string, { label: string; color: string }> = {
  high:     { label:"גבוה",   color:"var(--orange)" },
  medium:   { label:"בינוני", color:"var(--yellow)" },
  low:      { label:"נמוך",   color:"var(--text-3)" },
  urgent:   { label:"דחוף",   color:"var(--red)" },
  critical: { label:"קריטי",  color:"var(--red)" },
};

const FILTERS = ["הכל", "פתוח", "בטיפול", "טופל", "סגור"];
const STATUS_MAP: Record<string, string> = { "פתוח":"open", "בטיפול":"in_progress", "טופל":"resolved", "סגור":"closed" };

export default function TicketsTable({ initialData }: { initialData: PanelTicket[] }) {
  const [search, setSearch] = useState("");
  const [sf, setSf] = useState("הכל");
  const [page, setPage] = useState(1);

  const filtered = initialData.filter(t => {
    const ms = t.title.toLowerCase().includes(search.toLowerCase()) ||
      t.building_name.toLowerCase().includes(search.toLowerCase());
    const matchStatus = sf === "הכל" || t.status === sf || t.status === STATUS_MAP[sf];
    return ms && matchStatus;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  function handleSearch(v: string) { setSearch(v); setPage(1); }
  function handleFilter(f: string) { setSf(f); setPage(1); }

  const counts: Record<string, number> = {};
  for (const f of FILTERS) {
    counts[f] = f === "הכל" ? initialData.length
      : initialData.filter(t => t.status === f || t.status === STATUS_MAP[f]).length;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      <div style={{ position: "relative" }}>
        <Search size={16} style={{ position: "absolute", right: "14px", top: "50%", transform: "translateY(-50%)", color: "var(--text-3)" }} />
        <input className="input" value={search} onChange={e => handleSearch(e.target.value)}
          placeholder="חיפוש לפי כותרת או בניין..."
          style={{ paddingRight: "44px", fontSize: "15px", height: "48px" }} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "8px" }}>
        {FILTERS.filter(f => f !== "הכל").map(f => {
          const sc = SC[f] ?? { bg: "var(--surface)", color: "var(--text-3)" };
          const active = sf === f;
          return (
            <button key={f} onClick={() => handleFilter(active ? "הכל" : f)} style={{
              padding: "12px 8px", borderRadius: "var(--pill)", border: `1px solid ${active ? `color-mix(in srgb, ${sc.color} 38%, transparent)` : "var(--border)"}`,
              background: active ? sc.bg : "var(--card)", cursor: "pointer", textAlign: "center",
            }}>
              <div style={{ fontSize: "20px", fontWeight: "700", color: sc.color }}>{counts[f]}</div>
              <div style={{ fontSize: "12px", color: "var(--text-3)", marginTop: "3px" }}>{f}</div>
            </button>
          );
        })}
      </div>

      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
        {FILTERS.map(f => (
          <button key={f} onClick={() => handleFilter(f)} style={{
            padding: "8px 18px", borderRadius: "var(--pill)", border: "1px solid",
            borderColor: sf === f ? "var(--brand)" : "var(--border)",
            background: sf === f ? "var(--brand)" : "transparent",
            color: sf === f ? "#FFFFFF" : "var(--text-3)",
            fontSize: "14px", fontWeight: "500", cursor: "pointer",
          }}>{f}</button>
        ))}
      </div>

      {filtered.length > 0 && (
        <div style={{ fontSize: "13px", color: "var(--text-3)" }}>
          {filtered.length} תקלות · עמוד {safePage} מתוך {totalPages}
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        {paged.map(t => {
          const sc = SC[t.status] ?? SC.open;
          const uc = UC[t.priority] ?? { label: t.priority ?? "—", color: "var(--text-3)" };
          return (
            <div key={t.id} className="card" style={{ padding: "16px 18px" }}>
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "10px", marginBottom: "12px" }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: "15px", fontWeight: "600", color: "var(--text)", marginBottom: "4px" }}>{t.title}</div>
                  <div style={{ fontSize: "13px", color: "var(--text-3)" }}>{t.building_name}</div>
                </div>
                <span className="badge" style={{ background: sc.bg, color: sc.color, flexShrink: 0 }}>{sc.label}</span>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "8px", marginBottom: "10px" }}>
                <div style={{ background: "var(--surface)", borderRadius: "10px", padding: "8px 10px" }}>
                  <div style={{ fontSize: "10px", color: "var(--text-3)", marginBottom: "3px", textTransform: "uppercase", letterSpacing: ".05em" }}>מדווח</div>
                  <div style={{ fontSize: "13px", color: "var(--text-2)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.reporter_name ?? "—"}</div>
                </div>
                <div style={{ background: "var(--surface)", borderRadius: "10px", padding: "8px 10px" }}>
                  <div style={{ fontSize: "10px", color: "var(--text-3)", marginBottom: "3px", textTransform: "uppercase", letterSpacing: ".05em" }}>עדיפות</div>
                  <div style={{ fontSize: "13px", fontWeight: "600", color: uc.color }}>{uc.label}</div>
                </div>
                <div style={{ background: "var(--surface)", borderRadius: "10px", padding: "8px 10px" }}>
                  <div style={{ fontSize: "10px", color: "var(--text-3)", marginBottom: "3px", textTransform: "uppercase", letterSpacing: ".05em" }}>תאריך</div>
                  <div style={{ fontSize: "12px", color: "var(--text-3)", fontFamily: "var(--mono)" }}>{new Date(t.created_at).toLocaleDateString("he-IL")}</div>
                </div>
              </div>

              {t.description && (
                <div style={{ fontSize: "13px", color: "var(--text-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {t.description}
                </div>
              )}
            </div>
          );
        })}
        {paged.length === 0 && (
          <div className="card" style={{ padding: "40px", textAlign: "center", color: "var(--text-3)" }}>לא נמצאו תקלות</div>
        )}
      </div>

      {totalPages > 1 && (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
          <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={safePage === 1}
            style={{ width:"34px",height:"34px",borderRadius: "50%",border:"1px solid var(--border)",background:"transparent",color:"var(--text-3)",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",opacity:safePage===1?.4:1 }}>
            <ChevronRight size={16}/>
          </button>
          {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
            <button key={p} onClick={() => setPage(p)} style={{
              width:"34px",height:"34px",borderRadius: "50%",border:"1px solid",
              borderColor: p === safePage ? "var(--brand)" : "var(--border)",
              background: p === safePage ? "var(--brand)" : "transparent",
              color: p === safePage ? "#FFFFFF" : "var(--text-3)",
              fontSize:"13px",fontWeight:"600",cursor:"pointer",
            }}>{p}</button>
          ))}
          <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={safePage === totalPages}
            style={{ width:"34px",height:"34px",borderRadius: "50%",border:"1px solid var(--border)",background:"transparent",color:"var(--text-3)",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",opacity:safePage===totalPages?.4:1 }}>
            <ChevronLeft size={16}/>
          </button>
        </div>
      )}
    </div>
  );
}
