'use client'
// חברות ניהול (bloc REG-2): התור של הבקשות (הוותיקה קודם), הכרטיס של כל חברה עם מה שצריך כדי להחליט, וההחלטה
// עצמה — דרך bloc, על המצב שעל המסך, עם סיבה לחברה בדחייה ובהשעיה. אחרי החלטה — הודעה במילים, והרשימה נטענת
// מחדש. viewer רואה את התור ואת הכרטיסים ולא מחליט; פרטי הקשר, ה-ח.פ. וקוד ההזמנה מוסתרים לו בשרת (א3-1).
// bloc COMPANY-1 (D5): בראש המסך — הבקשות של חברות לנהל בניין שאין בו ועד (LinkRequestsPanel).
// bloc MGMT-TRUST (שלב 11, החלטות 1231, 1235, 1236): חברה נפתחת רק בהזמנה — "הזמנות ופניות" (CompanyInvitesPanel) בראש המסך;
// אישור עם רשימת הבדיקה; חברה פעילה בלי אימות בתוקף — "לא מאומתות", ו"אימות" בכרטיס (CompanyVerifyModal).
// bloc ENTRY-2 (שלב 11, החלטות 1282, 1287): בכרטיס של בקשה — המסמכים, והאישור נפתח רק כשכל מה שחובה אושר; סופר-אדמין יכול לאשר
// בחריגה (החלון שואל "בטוח?", סיבה, וקוד במייל).
import { useCallback, useEffect, useState } from "react";
import { Briefcase, RefreshCw } from "@/components/icons";
import { Blank, Pulse } from "@/components/ui/kit";
import { Seg, SearchField, Updated, type SegItem } from "@/components/ui/kitClient";
import { RowsSkeleton } from "@/components/ui/Skeleton";
import CompanyCard from "@/components/ui/CompanyCard";
import CompanyDecisionModal, { type DecisionDone } from "@/components/ui/CompanyDecisionModal";
import LinkRequestsPanel from "@/components/ui/LinkRequestsPanel";
import CompanyInvitesPanel from "@/components/ui/CompanyInvitesPanel";
import CompanyVerifyModal from "@/components/ui/CompanyVerifyModal";
import { verifyDoneText } from "@/components/ui/CompanyVerification";
import { verifyStatus } from "@/lib/companyTrust";
import { Banner } from "@/components/ui/panelKit";
import { StopTaskFailedNotice, stopTaskNote } from "@/components/ui/LiveSubscriptionDialog";
import { STATUS_LABEL, deliveredAll, doneText, matchCompany, sortCompanies, type Company, type CompanyAction, type CompanyStatus } from "@/lib/companies";

type Filter = "all" | CompanyStatus | "unverified";

/** פעילה, ו-294 רץ (השדות קיימים), והאימות לא בתוקף. */
const unverified = (c: Company) => c.status === "active" && "verified_at" in c && verifyStatus(c) !== "verified";

export default function ManagementCompaniesPage() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [canGrant,  setCanGrant]  = useState(false);
  const [canDecide, setCanDecide] = useState(false);
  // bloc PANEL-OPS-1: הערות צוות (תמיכה ומעלה), וקישור מהחיפוש — ?company=<id> פותח את הכרטיס שלה
  const [canNotes,  setCanNotes]  = useState(false);
  const [focusId,   setFocusId]   = useState<string | null>(null);
  const [loading,   setLoading]   = useState(true);
  const [loadError, setLoadError] = useState("");
  const [filter,    setFilter]    = useState<Filter>("pending_approval");
  const [deciding,  setDeciding]  = useState<{ c: Company; action: CompanyAction; exception?: { missing: string[] } } | null>(null);
  const [verifying, setVerifying] = useState<Company | null>(null);
  const [done,      setDone]      = useState<{ text: string; warn: boolean } | null>(null);
  const [stopFailed, setStopFailed] = useState(false);
  const [stopNote,   setStopNote]   = useState<string | null>(null);
  const [q,          setQ]          = useState("");
  const [at,         setAt]         = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setLoadError("");
    try {
      const r = await fetch("/api/management-companies", { credentials: "include" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setLoadError(d.error ?? "טעינת חברות הניהול נכשלה."); return; }
      setCompanies(d.companies ?? []);
      setCanGrant(!!d.canGrant);
      setCanDecide(!!d.canDecide);
      setCanNotes(!!d.canNotes);
      setAt(Date.now());
    } catch {
      setLoadError("אין חיבור לשרת. בדקו את החיבור ונסו שוב.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("company");
    if (id && /^[0-9a-f-]{36}$/i.test(id)) { setFocusId(id.toLowerCase()); setFilter("all"); }
  }, []);

  const count = (s: CompanyStatus) => companies.filter((c) => c.status === s).length;
  const pendingCount = count("pending_approval");
  const unverifiedCount = companies.filter(unverified).length;
  const filtered = sortCompanies((filter === "all" ? companies : filter === "unverified" ? companies.filter(unverified) : companies.filter((c) => c.status === filter))
    .filter((c) => matchCompany(c, q)));

  const FILTERS: SegItem<Filter>[] = [
    { key: "pending_approval", label: "ממתינות", count: pendingCount, data: { "data-filter": "pending_approval" } },
    { key: "active",           label: "פעילות", count: count("active"), data: { "data-filter": "active" } },
    ...(unverifiedCount > 0 ? [{ key: "unverified" as const, label: "לא מאומתות", count: unverifiedCount, data: { "data-filter": "unverified" } }] : []),
    { key: "suspended",        label: "מושעות", count: count("suspended"), data: { "data-filter": "suspended" } },
    { key: "rejected",         label: "נדחו", count: count("rejected"), data: { "data-filter": "rejected" } },
    { key: "all",              label: "הכל", count: companies.length, data: { "data-filter": "all" } },
  ];
  const active = count("active");

  const onDone = (d: DecisionDone) => {
    setDeciding(null);
    setStopFailed(d.stop_task === "failed");
    setStopNote(stopTaskNote(d.stop_task));
    setDone({ text: [doneText(d.action, d), d.verify?.text].filter(Boolean).join(" "), warn: !deliveredAll(d) || d.verify?.ok === false });
    load();
  };

  return (
    <div className="stack" style={{ gap: "22px" }}>
      {/* panel 66: הדופק: מה מחכה (בקשות) או כמה פעילות; ארבעת המצבים כעובדות שמסננות את הרשימה */}
      <Pulse kicker="חברות ניהול"
        title={pendingCount > 0 ? (pendingCount === 1 ? "בקשה אחת ממתינה לאישור" : `${pendingCount} בקשות ממתינות לאישור`) : active === 1 ? "חברה פעילה אחת" : `${active} חברות פעילות`}
        sub={loading && companies.length === 0 ? "טוען…" : `${companies.length} חברות${unverifiedCount ? `, ${unverifiedCount} פעילות בלי אימות בתוקף` : ""}`}
        facts={[
          { value: pendingCount, label: "ממתינות", onClick: () => setFilter("pending_approval"), tone: pendingCount > 0 ? "alert" : undefined, data: { "data-status-card": "pending_approval" } },
          { value: active, label: "פעילות", onClick: () => setFilter("active"), data: { "data-status-card": "active" } },
          { value: count("suspended"), label: "מושעות", onClick: () => setFilter("suspended"), data: { "data-status-card": "suspended" } },
          { value: count("rejected"), label: "נדחו", onClick: () => setFilter("rejected"), data: { "data-status-card": "rejected" } },
        ]}
        actions={<>
          <button type="button" className="pulse-btn" onClick={load} disabled={loading} data-companies-refresh=""><RefreshCw size={17} /> רענון</button>
          <span style={{ alignSelf: "center", fontSize: "13px", color: "rgba(255,255,255,.82)" }}><Updated at={at} /></span>
        </>}
        data={{ "data-pending-count": pendingCount }} />

      {stopFailed && <StopTaskFailedNotice onClose={() => setStopFailed(false)} />}
      {done && <Banner tone={done.warn ? "warn" : "ok"}>{done.text}</Banner>}
      {done && stopNote && <Banner tone="info">{stopNote}</Banner>}
      {loadError && <Banner tone="error">{loadError}</Banner>}

      <section className="sec" aria-label="הרשימה">
        <div className="toolbar" style={{ marginBottom: "6px" }}>
          {companies.length > 4 && <SearchField value={q} onChange={setQ} placeholder="חיפוש בשם, בבעלים, בטלפון או במייל" label="חיפוש חברה" />}
          <Seg label="סינון החברות" items={FILTERS} value={filter} onChange={setFilter} />
        </div>
        {loading && companies.length === 0 ? (
          <RowsSkeleton rows={4} />
        ) : filtered.length === 0 ? (
          <Blank icon={<Briefcase size={34} />} data={{ "data-companies-empty": filter }}>
            {q ? "לא נמצאה חברה שמתאימה לחיפוש." : filter === "pending_approval" ? "אין בקשות שממתינות לאישור." : filter === "unverified" ? "כל החברות הפעילות מאומתות." : "אין חברות במצב הזה."}
          </Blank>
        ) : (
          <div className="rows" data-companies-list={filtered.length}>
            {filtered.map((c) => (
              <CompanyCard key={c.id} c={c} canGrant={canGrant} canDecide={canDecide} onAction={load} canNotes={canNotes} defaultOpen={focusId === c.id}
                onDecide={(company, action, exception) => { setDone(null); setStopFailed(false); setStopNote(null); setDeciding({ c: company, action, exception }); }}
                onVerify={(company) => { setDone(null); setStopFailed(false); setStopNote(null); setVerifying(company); }} />
            ))}
          </div>
        )}
      </section>

      <CompanyInvitesPanel />

      <LinkRequestsPanel />

      {verifying && (
        <CompanyVerifyModal company={verifying} onClose={() => setVerifying(null)}
          onDone={(d) => { setVerifying(null); setDone({ text: verifyDoneText(d), warn: false }); load(); }} />
      )}

      {deciding && (
        <CompanyDecisionModal company={deciding.c} action={deciding.action} exception={deciding.exception ?? null} onClose={() => setDeciding(null)} onDone={onDone}
          onStale={() => { setDeciding(null); load(); }} />
      )}
    </div>
  );
}
