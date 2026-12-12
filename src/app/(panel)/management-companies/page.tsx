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
import { Building2, Check, X, AlertTriangle, Clock, RefreshCw } from "@/components/icons";
import CompanyCard from "@/components/ui/CompanyCard";
import CompanyDecisionModal, { type DecisionDone } from "@/components/ui/CompanyDecisionModal";
import LinkRequestsPanel from "@/components/ui/LinkRequestsPanel";
import CompanyInvitesPanel from "@/components/ui/CompanyInvitesPanel";
import CompanyVerifyModal from "@/components/ui/CompanyVerifyModal";
import { verifyDoneText } from "@/components/ui/CompanyVerification";
import { verifyStatus } from "@/lib/companyTrust";
import { Banner } from "@/components/ui/panelKit";
import { StopTaskFailedNotice, stopTaskNote } from "@/components/ui/LiveSubscriptionDialog";
import { STATUS_LABEL, deliveredAll, doneText, sortCompanies, type Company, type CompanyAction, type CompanyStatus } from "@/lib/companies";

type Filter = "all" | CompanyStatus | "unverified";

/** פעילה, ו-294 רץ (השדות קיימים), והאימות לא בתוקף. */
const unverified = (c: Company) => c.status === "active" && "verified_at" in c && verifyStatus(c) !== "verified";

const STATUS_CARD: { key: CompanyStatus; color: string; Icon: typeof Clock }[] = [
  { key: "pending_approval", color: "var(--yellow)", Icon: Clock },
  { key: "active",           color: "var(--green)", Icon: Check },
  { key: "rejected",         color: "var(--red)", Icon: X },
  { key: "suspended",        color: "var(--text-3)", Icon: AlertTriangle },
];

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
  const filtered = sortCompanies(filter === "all" ? companies : filter === "unverified" ? companies.filter(unverified) : companies.filter((c) => c.status === filter));

  const FILTERS: { key: Filter; label: string }[] = [
    { key: "pending_approval", label: `ממתינות (${pendingCount})` },
    { key: "active",           label: "פעילות" },
    ...(unverifiedCount > 0 ? [{ key: "unverified" as const, label: `לא מאומתות (${unverifiedCount})` }] : []),
    { key: "suspended",        label: "מושעות" },
    { key: "rejected",         label: "נדחו" },
    { key: "all",              label: "הכל" },
  ];

  const onDone = (d: DecisionDone) => {
    setDeciding(null);
    setStopFailed(d.stop_task === "failed");
    setStopNote(stopTaskNote(d.stop_task));
    setDone({ text: [doneText(d.action, d), d.verify?.text].filter(Boolean).join(" "), warn: !deliveredAll(d) || d.verify?.ok === false });
    load();
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "16px", flexWrap: "wrap" }}>
        <div>
          <h1 style={{ fontSize: "22px", fontWeight: "700", color: "var(--text)", letterSpacing: "-.03em" }}>חברות ניהול</h1>
          <p style={{ fontSize: "13.5px", color: "var(--text-3)", marginTop: "3px", display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <span>{companies.length} חברות</span>
            {pendingCount > 0 && <span style={{ color: "var(--yellow)", fontWeight: 600 }} data-pending-count="">{pendingCount} ממתינות לאישור</span>}
          </p>
        </div>
        <button onClick={load} style={{ display: "flex", alignItems: "center", gap: "6px", minHeight: "44px", padding: "0 14px", borderRadius: "var(--pill)", border: "1px solid var(--border)", background: "var(--card)", color: "var(--text-2)", fontSize: "13.5px", cursor: "pointer" }}>
          <RefreshCw size={14} strokeWidth={1.7} /> רענון
        </button>
      </div>

      {stopFailed && <StopTaskFailedNotice onClose={() => setStopFailed(false)} />}
      {done && <Banner tone={done.warn ? "warn" : "ok"}>{done.text}</Banner>}
      {done && stopNote && <Banner tone="info">{stopNote}</Banner>}
      {loadError && <Banner tone="error">{loadError}</Banner>}

      <CompanyInvitesPanel />

      <LinkRequestsPanel />

      {/* Summary cards */}
      <div className="stat-grid">
        {STATUS_CARD.map(({ key, color, Icon }) => (
          <button key={key} type="button" onClick={() => setFilter(key)} className="card" data-status-card={key}
            style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: "6px", textAlign: "right", cursor: "pointer", borderColor: filter === key ? color : undefined }}>
            <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <Icon size={14} color={color} strokeWidth={2} />
              <span style={{ fontSize: "12.5px", fontWeight: 600, color: "var(--text-3)" }}>{STATUS_LABEL[key]}</span>
            </span>
            <span style={{ fontSize: "26px", fontWeight: 800, color, lineHeight: 1 }}>{count(key)}</span>
          </button>
        ))}
      </div>

      {/* Filter tabs */}
      <div className="chips" style={{ gap: "6px" }}>
        {FILTERS.map((f) => (
          <button key={f.key} onClick={() => setFilter(f.key)} className={`chip${filter === f.key ? " active" : ""}`} style={{ minHeight: "44px" }} data-filter={f.key}>
            {f.label}
          </button>
        ))}
      </div>

      {/* Company list */}
      {loading && companies.length === 0 ? (
        <div style={{ textAlign: "center", padding: "60px", color: "var(--text-3)", fontSize: "14px" }}>טוען...</div>
      ) : filtered.length === 0 ? (
        <div className="card" style={{ padding: "48px 20px", textAlign: "center" }}>
          <Building2 size={32} color="var(--text-3)" strokeWidth={1.3} style={{ margin: "0 auto 12px" }} />
          <p style={{ fontSize: "14px", color: "var(--text-3)" }}>{filter === "pending_approval" ? "אין בקשות שממתינות לאישור." : filter === "unverified" ? "כל החברות הפעילות מאומתות." : "אין חברות להצגה."}</p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {filtered.map((c) => (
            <CompanyCard key={c.id} c={c} canGrant={canGrant} canDecide={canDecide} onAction={load} canNotes={canNotes} defaultOpen={focusId === c.id}
              onDecide={(company, action, exception) => { setDone(null); setStopFailed(false); setStopNote(null); setDeciding({ c: company, action, exception }); }}
              onVerify={(company) => { setDone(null); setStopFailed(false); setStopNote(null); setVerifying(company); }} />
          ))}
        </div>
      )}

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
