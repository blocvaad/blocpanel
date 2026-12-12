"use client";
// רשימת הבניינים: השעיה / הפעלה (buildings.modify) והעברה לארכיון (סופר-אדמין). PANEL-PAY א2 (החלטות 367, 369): שתיהן
// רצות ב-bloc, עם קוד אישור — stepUpFetch פותח את חלון הקוד (עם שם הפעולה) ושולח שוב פעם אחת. הצלחה רק כשהתשובה אומרת
// שזה קרה (המצב החדש / archived) — אחרת "ייתכן שבוצע, רעננו", לא הודעת הצלחה.
import { useState } from "react";
import { Search, Users, Wrench, PauseCircle, PlayCircle, Archive, ChevronLeft, ChevronRight } from "@/components/icons";
import SuspendBuildingModal from "./SuspendBuildingModal";
import type { PanelBuilding } from "@/types";
import { useRouter } from "next/navigation";
import DeleteBuildingModal from "./DeleteBuildingModal";
import LiveSubscriptionDialog, { StopTaskFailedNotice, parseLiveConflict, stopTaskNote, type LiveSubscriptionConflict } from "./LiveSubscriptionDialog";
import { stepUpFetch, actionErrorText } from "@/lib/stepUpClient";
import { STEP_UP_WHAT } from "@/lib/blocActionsUi";

const UNCLEAR_TEXT = "התשובה מהשרת לא ברורה — ייתכן שהפעולה בוצעה. רעננו את הדף ובדקו.";

const PAGE_SIZE = 20;

const TONE: Record<string, string> = { green: "badge-green", yellow: "badge-yellow", red: "badge-red", blue: "badge-blue", muted: "badge-muted" };

export default function BuildingsTable({ initialData, entitlements = {}, canModify = false, canArchive = false }: {
  initialData: PanelBuilding[];
  entitlements?: Record<string, { label: string; tone: string }>;
  /** השעיה / הפעלה (buildings.modify). */
  canModify?: boolean;
  /** העברה לארכיון — סופר-אדמין. */
  canArchive?: boolean;
}) {
  const [buildings, setBuildings] = useState(initialData);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PanelBuilding | null>(null);
  const [suspendTarget, setSuspendTarget] = useState<PanelBuilding | null>(null);
  // BILL-1b: 409 LIVE_SUBSCRIPTION → דיאלוג; אישור → אותה בקשה עם confirm_live_subscription:true.
  const [liveDlg, setLiveDlg] = useState<{ kind: "suspend" | "archive"; target: PanelBuilding; reason?: string; conflict: LiveSubscriptionConflict; busy: boolean; error: string | null } | null>(null);
  const [stopFailed, setStopFailed] = useState(false);
  const router = useRouter();

  const filtered = buildings.filter(b =>
    b.name.toLowerCase().includes(search.toLowerCase()) ||
    (b.address ?? "").toLowerCase().includes(search.toLowerCase())
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  function handleSearch(v: string) { setSearch(v); setPage(1); }

  // קודם: הבקשה נדחתה (400) והמסך לא אמר כלום; גם המחיקה לא בדקה תשובה.
  async function confirmToggle(confirmLive = false) {
    const target = confirmLive ? liveDlg?.target : suspendTarget;
    if (!target) return;
    setLoading(target.id);
    setSuspendTarget(null);
    setNotice(null);
    setStopFailed(false);
    try {
      const res = await stepUpFetch(`/api/buildings/${target.id}`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !target.is_active, ...(confirmLive ? { confirm_live_subscription: true } : {}) }),
      }, { what: target.is_active ? STEP_UP_WHAT.suspend(target.name) : STEP_UP_WHAT.activate(target.name) });
      const j = await res.json().catch(() => ({}));
      const live = confirmLive ? null : parseLiveConflict(res.status, j);
      if (live) { setLiveDlg({ kind: "suspend", target, conflict: live, busy: false, error: null }); setLoading(null); return; }
      if (res.ok && j.data?.is_active === !target.is_active) {
        setLiveDlg(null);
        setBuildings(prev => prev.map(x => x.id === target.id ? { ...x, is_active: !target.is_active } : x));
        setStopFailed(j.stop_task === "failed");
        setNotice({ ok: true, text: (target.is_active ? `"${target.name}" הושעה. הדיירים לא יכולים להיכנס לאפליקציה עד שתפעילו אותו מחדש.` : `"${target.name}" פעיל שוב.`) + (stopTaskNote(j.stop_task) ? ` ${stopTaskNote(j.stop_task)}` : "") });
        router.refresh(); // המספרים בראש הדף
      } else {
        const text = res.ok ? UNCLEAR_TEXT : actionErrorText(j, target.is_active ? "ההשעיה נכשלה. נסו שוב." : "ההפעלה נכשלה. נסו שוב.");
        if (confirmLive) setLiveDlg(d => d && { ...d, busy: false, error: text });
        else setNotice({ ok: false, text });
      }
    } catch {
      if (confirmLive) setLiveDlg(d => d && { ...d, busy: false, error: "אין חיבור לשרת. נסו שוב." });
      else setNotice({ ok: false, text: "אין חיבור לשרת. נסו שוב." });
    }
    setLoading(null);
  }

  async function confirmDelete(reason: string, confirmLive = false) {
    const target = confirmLive ? liveDlg?.target : deleteTarget;
    if (!target) return;
    setLoading(target.id);
    setDeleteTarget(null);
    setNotice(null);
    setStopFailed(false);
    try {
      const res = await stepUpFetch(`/api/buildings/${target.id}`, {
        method: "DELETE", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason, ...(confirmLive ? { confirm_live_subscription: true } : {}) }),
      }, { what: STEP_UP_WHAT.archive(target.name) });
      const j = await res.json().catch(() => ({}));
      const live = confirmLive ? null : parseLiveConflict(res.status, j);
      if (live) { setLiveDlg({ kind: "archive", target, reason, conflict: live, busy: false, error: null }); setLoading(null); return; }
      if (res.ok && j.archived === true) {
        setLiveDlg(null);
        setBuildings(prev => prev.filter(x => x.id !== target.id));
        setStopFailed(j.stop_task === "failed");
        setNotice({ ok: true, text: `"${target.name}" הועבר לארכיון.${stopTaskNote(j.stop_task) ? ` ${stopTaskNote(j.stop_task)}` : ""}` });
        router.refresh();
      } else {
        const text = res.ok ? UNCLEAR_TEXT : actionErrorText(j, "ההעברה לארכיון נכשלה. נסו שוב.");
        if (confirmLive) setLiveDlg(d => d && { ...d, busy: false, error: text });
        else setNotice({ ok: false, text });
      }
    } catch {
      if (confirmLive) setLiveDlg(d => d && { ...d, busy: false, error: "אין חיבור לשרת. נסו שוב." });
      else setNotice({ ok: false, text: "אין חיבור לשרת. נסו שוב." });
    }
    setLoading(null);
  }

  function confirmLiveDialog() {
    if (!liveDlg || liveDlg.busy) return;
    const d = liveDlg;
    setLiveDlg({ ...d, busy: true, error: null });
    if (d.kind === "suspend") void confirmToggle(true); else void confirmDelete(d.reason ?? "", true);
  }

  return (
    <>
      {suspendTarget && (
        <SuspendBuildingModal
          buildingName={suspendTarget.name}
          isActive={suspendTarget.is_active}
          onConfirm={() => void confirmToggle()}
          onCancel={() => setSuspendTarget(null)}
        />
      )}
      {deleteTarget && (
        <DeleteBuildingModal
          buildingName={deleteTarget.name}
          onConfirm={(reason) => confirmDelete(reason)}
          onCancel={() => setDeleteTarget(null)}
        />
      )}

      {liveDlg && (
        <LiveSubscriptionDialog owner="building" conflict={liveDlg.conflict} busy={liveDlg.busy} error={liveDlg.error}
          onConfirm={confirmLiveDialog} onCancel={() => setLiveDlg(null)} />
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
        {stopFailed && <StopTaskFailedNotice onClose={() => setStopFailed(false)} />}
        {notice && (
          <div role={notice.ok ? "status" : "alert"} data-buildings-notice={notice.ok ? "ok" : "error"}
            style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 14px", borderRadius: "16px", fontSize: "14px", lineHeight: 1.6,
              background: notice.ok ? "var(--green-soft)" : "var(--red-soft)", border: `1px solid ${notice.ok ? "var(--green-line)" : "var(--red-line)"}`, color: "var(--text)" }}>
            <span style={{ flex: 1 }}>{notice.text}</span>
            <button type="button" onClick={() => setNotice(null)} aria-label="סגירה" style={{ background: "none", border: "none", color: "var(--text-2)", minWidth: "44px", minHeight: "44px" }}>סגירה</button>
          </div>
        )}
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div style={{ position: "relative", flex: 1 }}>
            <Search size={16} style={{ position: "absolute", right: "14px", top: "50%", transform: "translateY(-50%)", color: "var(--text-3)" }} />
            <input className="input" value={search} onChange={e => handleSearch(e.target.value)}
              placeholder="חיפוש..." style={{ paddingRight: "44px", fontSize: "15px", height: "48px" }} />
          </div>
          {filtered.length > 0 && (
            <span style={{ fontSize: "13px", color: "var(--text-3)", whiteSpace: "nowrap" }}>
              {filtered.length} בניינים
            </span>
          )}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {paged.map(b => (
            <div key={b.id} className="card" style={{ padding: "18px", cursor: "pointer", transition: "border-color .15s" }}
              onClick={() => router.push(`/buildings/${b.id}`)}
              onMouseEnter={e => (e.currentTarget as HTMLElement).style.borderColor = "var(--border-2)"}
              onMouseLeave={e => (e.currentTarget as HTMLElement).style.borderColor = "var(--border)"}>

              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "14px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <div style={{ width: "10px", height: "10px", borderRadius: "50%", background: b.is_active ? "var(--green)" : "var(--text-3)", flexShrink: 0 }} />
                  <span style={{ fontSize: "17px", fontWeight: "700", color: "var(--text)" }}>{b.name}</span>
                  {!b.is_active && <span className="badge badge-orange" data-building-suspended="">מושעה</span>}
                  {entitlements[b.id] && (
                    <span className={`badge ${TONE[entitlements[b.id].tone] ?? "badge-muted"}`} style={{ fontSize: "11px" }}>
                      {entitlements[b.id].label}
                    </span>
                  )}
                </div>
                <ChevronLeft size={18} style={{ color: "var(--text-3)" }} />
              </div>

              {b.address && (
                <div style={{ fontSize: "13px", color: "var(--text-3)", marginBottom: "14px" }}>{b.address}</div>
              )}

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "8px", marginBottom: "14px" }}>
                <div style={{ background: "var(--surface)", borderRadius: "10px", padding: "10px 12px" }}>
                  <div style={{ fontSize: "10px", color: "var(--text-3)", marginBottom: "4px", textTransform: "uppercase", letterSpacing: ".05em" }}>דיירים</div>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <Users size={13} style={{ color: "var(--blue)" }} />
                    <span style={{ fontSize: "18px", fontWeight: "700", color: "var(--text)" }}>{b.tenant_count}</span>
                  </div>
                </div>
                <div style={{ background: "var(--surface)", borderRadius: "10px", padding: "10px 12px" }}>
                  <div style={{ fontSize: "10px", color: "var(--text-3)", marginBottom: "4px", textTransform: "uppercase", letterSpacing: ".05em" }}>תקלות</div>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <Wrench size={13} style={{ color: b.open_tickets > 0 ? "var(--red)" : "var(--text-3)" }} />
                    <span style={{ fontSize: "18px", fontWeight: "700", color: b.open_tickets > 0 ? "var(--red)" : "var(--text)" }}>{b.open_tickets}</span>
                  </div>
                </div>
                <div style={{ background: "var(--surface)", borderRadius: "10px", padding: "10px 12px" }}>
                  <div style={{ fontSize: "10px", color: "var(--text-3)", marginBottom: "4px", textTransform: "uppercase", letterSpacing: ".05em" }}>ממתינים</div>
                  <span style={{ fontSize: "18px", fontWeight: "700", color: b.pending_count > 0 ? "var(--yellow)" : "var(--text)" }}>{b.pending_count}</span>
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <code style={{ fontSize: "13px", color: "var(--blue)", background: "var(--brand-soft)", padding: "4px 10px", borderRadius: "10px", fontFamily: "var(--mono)" }}>
                  {b.invite_code ?? "—"}
                </code>
                <div style={{ display: "flex", gap: "6px" }} onClick={e => e.stopPropagation()}>
                  {canModify && (
                    <button onClick={e => { e.stopPropagation(); setSuspendTarget(b); }} disabled={loading === b.id} title={b.is_active ? "השעיה" : "הפעלה"} aria-label={b.is_active ? `השעיית ${b.name}` : `הפעלת ${b.name}`}
                      data-building-toggle={b.is_active ? "suspend" : "activate"}
                      style={{ width:"44px",height:"44px",borderRadius: "50%",border:`1px solid ${b.is_active ? "var(--orange-line)" : "var(--green-line)"}`,background:b.is_active?"var(--orange-soft)":"var(--green-soft)",color:b.is_active?"var(--orange)":"var(--green)",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",opacity:loading===b.id?.5:1 }}>
                      {b.is_active ? <PauseCircle size={18}/> : <PlayCircle size={18}/>}
                    </button>
                  )}
                  {canArchive && (
                    <button onClick={e => { e.stopPropagation(); setDeleteTarget(b); }} disabled={loading === b.id} title="העברה לארכיון" aria-label={`העברת ${b.name} לארכיון`}
                      data-building-archive=""
                      style={{ width:"44px",height:"44px",borderRadius: "50%",border:"1px solid var(--border)",background:"transparent",color:"var(--text-2)",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",opacity:loading===b.id?.5:1 }}>
                      <Archive size={16}/>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
          {paged.length === 0 && (
            <div className="card" style={{ padding: "40px", textAlign: "center", color: "var(--text-3)" }}>לא נמצאו בניינים</div>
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
    </>
  );
}
