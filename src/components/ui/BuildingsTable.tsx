"use client";
// רשימת הבניינים: השעיה / הפעלה (buildings.modify) והעברה לארכיון (סופר-אדמין). PANEL-PAY א2 (החלטות 367, 369): שתיהן
// רצות ב-bloc, עם קוד אישור — stepUpFetch פותח את חלון הקוד (עם שם הפעולה) ושולח שוב פעם אחת. הצלחה רק כשהתשובה אומרת
// שזה קרה (המצב החדש / archived) — אחרת "ייתכן שבוצע, רעננו", לא הודעת הצלחה.
import { useMemo, useState } from "react";
import Link from "next/link";
import { Building2, PauseCircle, PlayCircle, Archive, MoreHorizontal, Copy, Check } from "@/components/icons";
import { Seg, SearchField, Sheet, type SegItem } from "./kitClient";
import { Banner } from "./broadcastKit";
import SuspendBuildingModal from "./SuspendBuildingModal";
import type { PanelBuilding } from "@/types";
import { useRouter } from "next/navigation";
import DeleteBuildingModal from "./DeleteBuildingModal";
import LiveSubscriptionDialog, { StopTaskFailedNotice, parseLiveConflict, stopTaskNote, type LiveSubscriptionConflict } from "./LiveSubscriptionDialog";
import { stepUpFetch, actionErrorText } from "@/lib/stepUpClient";
import { STEP_UP_WHAT } from "@/lib/blocActionsUi";

const UNCLEAR_TEXT = "התשובה מהשרת לא ברורה — ייתכן שהפעולה בוצעה. רעננו את הדף ובדקו.";

// panel 66: במקום עמודים — 30 ועוד 30 ("להציג עוד"), שורה לכל בניין, ופעולות בחלון "עוד".
const PAGE_SIZE = 30;
const DAY = 86_400_000;

/** המצב של המסלול (מ-entitlementView) כנקודה בתגית. */
const ST_TONE: Record<string, string> = { green: "st ok", yellow: "st wait", red: "st danger", blue: "st info", muted: "st" };

export type BuildingFilter = "all" | "tickets" | "pending" | "suspended" | "new";
export type BuildingSort = "new" | "name" | "tickets" | "tenants";

/** הסינון והמיון של הרשימה (טהור, נבדק): חיפוש בשם ובכתובת, ואז הסינון, ואז המיון. */
export function shapeBuildings(list: PanelBuilding[], q: string, filter: BuildingFilter, sort: BuildingSort, now: number): PanelBuilding[] {
  const t = q.trim().toLowerCase();
  const hit = list.filter((b) => !t || b.name.toLowerCase().includes(t) || (b.address ?? "").toLowerCase().includes(t) || (b.invite_code ?? "").toLowerCase().includes(t));
  const kept = hit.filter((b) =>
    filter === "tickets" ? b.open_tickets > 0
    : filter === "pending" ? b.pending_count > 0
    : filter === "suspended" ? !b.is_active
    : filter === "new" ? now - new Date(b.created_at).getTime() <= 30 * DAY
    : true);
  const by: Record<BuildingSort, (a: PanelBuilding, b: PanelBuilding) => number> = {
    new: (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    name: (a, b) => a.name.localeCompare(b.name, "he"),
    tickets: (a, b) => b.open_tickets - a.open_tickets || b.pending_count - a.pending_count,
    tenants: (a, b) => b.tenant_count - a.tenant_count,
  };
  return [...kept].sort(by[sort]);
}

/** מה שהכתובת מוסיפה על השם: "השקד 4, חיפה" אצל "השקד 4" → "חיפה"; כתובת אחרת — כולה; אין — null. */
export function placeOf(name: string, address: string | null): string | null {
  const a = (address ?? "").trim();
  if (!a || a === name.trim()) return null;
  if (a.startsWith(name.trim())) { const rest = a.slice(name.trim().length).replace(/^[\s,]+/, ""); return rest || null; }
  return a;
}

/** המספרים של כל סינון (לגלולות). */
export function buildingCounts(list: PanelBuilding[], now: number): Record<BuildingFilter, number> {
  return {
    all: list.length,
    tickets: list.filter((b) => b.open_tickets > 0).length,
    pending: list.filter((b) => b.pending_count > 0).length,
    suspended: list.filter((b) => !b.is_active).length,
    new: list.filter((b) => now - new Date(b.created_at).getTime() <= 30 * DAY).length,
  };
}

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
  const [shown, setShown] = useState(PAGE_SIZE);
  const [filter, setFilter] = useState<BuildingFilter>("all");
  const [sort, setSort] = useState<BuildingSort>("new");
  const [menu, setMenu] = useState<PanelBuilding | null>(null);
  const [copied, setCopied] = useState(false);
  const [now] = useState(() => Date.now());
  const [loading, setLoading] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PanelBuilding | null>(null);
  const [suspendTarget, setSuspendTarget] = useState<PanelBuilding | null>(null);
  // BILL-1b: 409 LIVE_SUBSCRIPTION → דיאלוג; אישור → אותה בקשה עם confirm_live_subscription:true.
  const [liveDlg, setLiveDlg] = useState<{ kind: "suspend" | "archive"; target: PanelBuilding; reason?: string; conflict: LiveSubscriptionConflict; busy: boolean; error: string | null } | null>(null);
  const [stopFailed, setStopFailed] = useState(false);
  const router = useRouter();

  const filtered = useMemo(() => shapeBuildings(buildings, search, filter, sort, now), [buildings, search, filter, sort, now]);
  const counts = useMemo(() => buildingCounts(buildings, now), [buildings, now]);
  const paged = filtered.slice(0, shown);

  function handleSearch(v: string) { setSearch(v); setShown(PAGE_SIZE); }
  const segs: SegItem<BuildingFilter>[] = [
    { key: "all", label: "הכל", count: counts.all },
    { key: "tickets", label: "עם תקלות", count: counts.tickets },
    { key: "pending", label: "ממתינים", count: counts.pending },
    { key: "new", label: "חדשים", count: counts.new },
    ...(counts.suspended ? [{ key: "suspended" as const, label: "מושעים", count: counts.suspended }] : []),
  ];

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
          <div data-buildings-notice={notice.ok ? "ok" : "error"}>
            <Banner tone={notice.ok ? "ok" : "error"} action={<button type="button" onClick={() => setNotice(null)} className="sec-link" style={{ padding: 0 }}>סגירה</button>}>{notice.text}</Banner>
          </div>
        )}

        <div className="toolbar">
          <SearchField value={search} onChange={handleSearch} placeholder="חיפוש בשם, בכתובת או בקוד" label="חיפוש בניין" data={{ "data-buildings-search": "" }} />
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <Seg label="סינון הבניינים" items={segs} value={filter} onChange={(f) => { setFilter(f); setShown(PAGE_SIZE); }} />
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", fontSize: "13.5px", color: "var(--text-2)" }}>
            <span data-buildings-count={filtered.length}>{filtered.length === 1 ? "בניין אחד" : `${filtered.length} בניינים`}</span>
            <label style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              מיון:
              <select value={sort} onChange={(e) => setSort(e.target.value as BuildingSort)} data-buildings-sort=""
                style={{ height: "36px", borderRadius: "var(--pill)", border: "1px solid var(--border-2)", background: "var(--card)", padding: "0 12px", fontFamily: "inherit", fontSize: "13.5px", fontWeight: 600, color: "var(--text)" }}>
                <option value="new">החדשים קודם</option>
                <option value="name">לפי השם</option>
                <option value="tickets">הכי הרבה תקלות</option>
                <option value="tenants">הכי הרבה דיירים</option>
              </select>
            </label>
          </div>
        </div>

        <div className="rows" data-buildings-list={paged.length}>
          {paged.map(b => {
            const ent = entitlements[b.id];
            return (
              <div key={b.id} className="row" style={{ padding: 0 }} data-building-row={b.id}>
                <Link href={`/buildings/${b.id}`} style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: "14px", padding: "14px 6px", color: "inherit", textDecoration: "none" }}>
                  <span className="row-lead" aria-hidden style={{ position: "relative" }}>
                    <Building2 size={23} />
                    <span className={b.is_active ? "dot ok" : "dot"} style={{ position: "absolute", bottom: "-1px", insetInlineStart: "-2px", width: "9px", height: "9px", border: "2px solid var(--bg)", boxSizing: "content-box" }} />
                  </span>
                  <span className="row-main">
                    <span className="row-title">{b.name}</span>
                    {placeOf(b.name, b.address) && <span className="row-meta" style={{ color: "var(--text-3)" }}>{placeOf(b.name, b.address)}</span>}
                    <span className="row-meta">
                      {b.tenant_count === 1 ? "דייר אחד" : `${b.tenant_count} דיירים`}
                      {", "}
                      <span style={b.open_tickets > 0 ? { color: "var(--red)", fontWeight: 700 } : undefined}>{b.open_tickets === 1 ? "תקלה פתוחה" : `${b.open_tickets} תקלות פתוחות`}</span>
                      {b.pending_count > 0 && <>{", "}<span style={{ fontWeight: 700, color: "var(--text)" }}>{b.pending_count} ממתינים</span></>}
                    </span>
                    <span className="row-tags">
                      {!b.is_active && <span className="st wait" data-building-suspended="">מושעה</span>}
                      {ent && <span className={ST_TONE[ent.tone] ?? "st"}>{ent.label}</span>}
                    </span>
                  </span>
                </Link>
                {(canModify || canArchive || b.invite_code) && (
                  <button type="button" onClick={() => { setMenu(b); setCopied(false); }} disabled={loading === b.id} aria-label={`פעולות על ${b.name}`} data-building-more=""
                    style={{ width: "44px", height: "44px", marginInlineEnd: "2px", borderRadius: "50%", border: "none", background: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0, opacity: loading === b.id ? 0.5 : 1 }}>
                    <MoreHorizontal size={22} />
                  </button>
                )}
              </div>
            );
          })}
          {paged.length === 0 && (
            <div className="quiet" data-buildings-empty="">{search || filter !== "all" ? "לא נמצאו בניינים שמתאימים." : "אין בניינים עדיין."}</div>
          )}
        </div>

        {filtered.length > paged.length && (
          <button type="button" onClick={() => setShown((n) => n + PAGE_SIZE)} data-buildings-more=""
            style={{ alignSelf: "center", height: "44px", padding: "0 20px", borderRadius: "var(--pill)", border: "1px solid var(--border-2)", background: "var(--card)", fontFamily: "inherit", fontSize: "14.5px", fontWeight: 700, cursor: "pointer" }}>
            להציג עוד {Math.min(PAGE_SIZE, filtered.length - paged.length)} (מתוך {filtered.length})
          </button>
        )}

        {menu && (
          <Sheet title={menu.name} onClose={() => setMenu(null)} data={{ "data-building-menu": menu.id }}>
            <div className="rows flush">
              <Link href={`/buildings/${menu.id}`} className="row" style={{ minHeight: "56px" }}>
                <span className="row-lead"><Building2 size={22} /></span><span className="row-main"><span className="row-title">פתיחת הבניין</span></span>
              </Link>
              {menu.invite_code && (
                <button type="button" className="row" style={{ minHeight: "56px" }} data-building-copy=""
                  onClick={() => { navigator.clipboard?.writeText(menu.invite_code ?? "").then(() => setCopied(true), () => undefined); }}>
                  <span className="row-lead">{copied ? <Check size={22} /> : <Copy size={22} />}</span>
                  <span className="row-main"><span className="row-title">{copied ? "הקוד הועתק" : "העתקת קוד ההצטרפות"}</span>
                    <span className="row-meta" style={{ fontFamily: "var(--mono)", direction: "ltr", textAlign: "right" }}>{menu.invite_code}</span></span>
                </button>
              )}
              {canModify && (
                <button type="button" className="row" style={{ minHeight: "56px" }} onClick={() => { setSuspendTarget(menu); setMenu(null); }}
                  data-building-toggle={menu.is_active ? "suspend" : "activate"} aria-label={menu.is_active ? `השעיית ${menu.name}` : `הפעלת ${menu.name}`}>
                  <span className="row-lead">{menu.is_active ? <PauseCircle size={22} /> : <PlayCircle size={22} />}</span>
                  <span className="row-main"><span className="row-title">{menu.is_active ? "השעיית הבניין" : "הפעלת הבניין"}</span>
                    <span className="row-meta">{menu.is_active ? "הדיירים לא ייכנסו לאפליקציה עד שתפעילו מחדש" : "הדיירים יוכלו להיכנס שוב"}</span></span>
                </button>
              )}
              {canArchive && (
                <button type="button" className="row" style={{ minHeight: "56px", color: "var(--red)" }} onClick={() => { setDeleteTarget(menu); setMenu(null); }}
                  data-building-archive="" aria-label={`העברת ${menu.name} לארכיון`}>
                  <span className="row-lead"><Archive size={22} /></span>
                  <span className="row-main"><span className="row-title" style={{ color: "var(--red)" }}>העברה לארכיון</span>
                    <span className="row-meta">הבניין יוצא מהרשימה ונשמר בארכיון</span></span>
                </button>
              )}
            </div>
          </Sheet>
        )}
      </div>
    </>
  );
}
