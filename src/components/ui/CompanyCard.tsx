"use client";
// כרטיס של חברת ניהול בפאנל (bloc REG-2): מה צוות bloc צריך כדי להחליט — מספר העסק וסוגו, טלפון, מייל, כתובת
// המשרד, היקף התיק, הערים, התיאור, הבעלים והבניין שלו, מתי נשלחה ואם עודכנה אחרי כן, הסיבה של ההחלטה האחרונה,
// ומה קרה עם הבקשה עד עכשיו (היסטוריה, נטענת כשהכרטיס נפתח). ההחלטות — רק מה שאפשר מהמצב הנוכחי, ורק למי
// שרשאי (canDecide); החלון עצמו — CompanyDecisionModal. המסלול והענקתו (125) — כמו קודם.
// bloc MGMT-TRUST (1235): חברה פעילה — התג "מאומתת ע״י bloc" (או "האימות פג" / "לא אומתה"), שורת האימות בעובדות, וכפתור
// "אימות" (CompanyVerifyModal) למי שמחליט.
// bloc ENTRY-2 (שלב 11; החלטות 1282, 1287): בקשה שבבדיקה או שלא אושרה — המסמכים (CompanyDocumentsBox), ו"אישור החברה" סגור עד שכל מה
// שחובה אושר (bloc עוצר גם הוא: DOCS_MISSING). סופר-אדמין רואה גם "אישור חריג בלי כל המסמכים" (שואל "בטוח?" ושולח קוד למייל).
// panel 66: שורה (לא כרטיס): עיגול עם האות הראשונה, השם, התגיות והבעלים; נפתחת למשטח רך עם העובדות, המסמכים, המסלול, ההיסטוריה
// והפעולות בגלולות. האייקונים בקו אפור; בלי עיגולים סגולים.
import { useCallback, useEffect, useState } from "react";
import { ChevronDown, Gift, History, AlertTriangle } from "@/components/icons";
import { Avatar } from "./kit";
import { Banner, Tag, ghostBtn, solidBtn } from "./panelKit";
import StaffNotes from "./StaffNotes";
import { ContactSquare } from "./contactGlyphs";
import { companyLifecycle, companySummary, COMPANY_LIFECYCLE_LABEL } from "@/lib/entitlementView";
import { GRANTABLE_MGMT_PLAN_IDS, MGMT_PLAN_OPTIONS } from "@/lib/plans";
import { stepUpFetch, actionErrorText } from "@/lib/stepUpClient";
import {
  STATUS_LABEL, PORTFOLIO_LABEL, actionsFor, buttonLabel, editedAfterSend, fullWhen, taxText, waitingText, whenText,
  type Company, type CompanyAction, type CompanyStatus, type HistoryItem,
} from "@/lib/companies";
import { isMasked, MASKED_NOTE } from "@/lib/mask";
import { VERIFIED_LABEL, verifyLine, verifyStatus } from "@/lib/companyTrust";
import CompanyDocumentsBox from "./CompanyDocumentsBox";
import type { Readiness } from "@/lib/companyDocuments";

const STATUS_TONE: Record<CompanyStatus, "wait" | "ok" | "danger" | "muted"> = {
  pending_approval: "wait", active: "ok", rejected: "danger", suspended: "muted",
};
// פעילה — "מאז" (אישור או ביטול השעיה: מהשורה לא ידוע איזה מהם; ההיסטוריה בכרטיס אומרת).
const DECIDED_VERB: Partial<Record<CompanyStatus, string>> = { active: "פעילה מאז", rejected: "נדחתה", suspended: "הושעתה" };
/** panel 66: הגוון של המסלול כנקודה בתגית האפורה. */
const ST_OF: Record<string, string> = { green: "ok", blue: "info", yellow: "wait", red: "danger", muted: "" };

/** שורת הזמן בכותרת: בקשה ממתינה — כמה זמן היא בתור; אחרת — מתי הוחלט (או נפתחה, לחברה מלפני REG-2). */
export function cardWhen(c: Company, now: Date = new Date()): string {
  if (c.status === "pending_approval") return waitingText(c.submitted_at ?? c.created_at, now) ?? "";
  const verb = DECIDED_VERB[c.status];
  if (c.decided_at && verb) return `${verb} ${whenText(c.decided_at, now)}`;
  return `נפתחה ${whenText(c.created_at, now) ?? ""}`.trim();
}

function Fact({ label, children, ltr, k }: { label: string; children: React.ReactNode; ltr?: boolean; k: string }) {
  return (
    <div data-fact={k} style={{ minWidth: 0 }}>
      <dt style={{ fontSize: "12.5px", color: "var(--text-3)" }}>{label}</dt>
      <dd style={{ fontSize: "14.5px", color: "var(--text)", marginTop: "2px", wordBreak: "break-word" }} dir={ltr ? "ltr" : undefined}>{children}</dd>
    </div>
  );
}

export function CompanyFacts({ c }: { c: Company }) {
  const tax = taxText(c.tax_id);
  const sent = c.submitted_at ?? c.created_at;
  const edited = editedAfterSend(c);
  const owner = c.owner;
  return (
    <dl style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "14px 18px" }}>
      <Fact k="tax" label="ח.פ. / ע.מ.">
        {isMasked(c.tax_id) ? <>
          <span dir="ltr" style={{ fontFamily: "var(--mono)" }}>{c.tax_id}</span>
          <span style={{ fontSize: "13px", color: "var(--text-3)", marginInlineStart: "8px" }}>{MASKED_NOTE}</span>
        </> : tax ? <>
          <span dir="ltr" style={{ fontFamily: "var(--mono)" }}>{tax.digits}</span>
          <span style={{ fontSize: "13px", color: tax.ok ? "var(--text-2)" : "var(--yellow)", marginInlineStart: "8px" }}>{tax.note}</span>
        </> : <span style={{ color: "var(--yellow)" }}>לא נמסר</span>}
      </Fact>
      <Fact k="phone" label="טלפון">
        {isMasked(c.phone) ? <span dir="ltr">{c.phone}</span>
          : c.phone ? <a href={`tel:${c.phone}`} style={{ color: "var(--text)", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "6px" }}><ContactSquare kind="call" size={28} /><bdi dir="ltr">{c.phone}</bdi></a> : "לא נמסר"}
      </Fact>
      <Fact k="email" label="מייל החברה">
        {isMasked(c.email) ? <span dir="ltr">{c.email}</span>
          : c.email ? <a href={`mailto:${c.email}`} dir="ltr" style={{ color: "var(--text)", textDecoration: "none" }}>{c.email}</a> : "לא נמסר"}
      </Fact>
      <Fact k="office" label="המשרד">{c.office_address?.trim() || "לא נמסר"}</Fact>
      <Fact k="portfolio" label="בניינים בתיק היום">{(c.portfolio_size && PORTFOLIO_LABEL[c.portfolio_size]) || "לא נמסר"}</Fact>
      <Fact k="owner" label="הבעלים">
        <span>{owner?.full_name?.trim() || "ללא שם"}</span>
        {owner?.email && <span style={{ display: "block", fontSize: "13px", color: "var(--text-2)" }}><bdi>{owner.email}</bdi></span>}
        <span style={{ display: "block", fontSize: "13px", color: "var(--text-2)" }}>
          {owner?.building_name ? `גר/ה ב${owner.building_name}` : "בלי בניין ב-bloc"}
        </span>
      </Fact>
      <Fact k="code" label="קוד החברה">
        {c.invite_code ? <span className="code">{c.invite_code}</span> : "—"}
      </Fact>
      <Fact k="sent" label="נשלחה">
        <span title={fullWhen(sent)}>{whenText(sent) ?? "—"}</span>
        {edited && <span style={{ display: "block", fontSize: "13px", color: "var(--yellow)" }} data-fact-edited="">עודכנה {whenText(c.details_updated_at)}</span>}
      </Fact>
      {c.decided_at && <Fact k="decided" label="ההחלטה האחרונה"><span title={fullWhen(c.decided_at)}>{whenText(c.decided_at)}</span></Fact>}
      {/* MGMT-TRUST: בלי 294 (השדות חסרים) — בלי השורה; אחרת — עד מתי, פג, או עוד לא */}
      {"verified_at" in c && c.status === "active" && <Fact k="verify" label="אימות ע״י bloc">{verifyLine(c)}</Fact>}
    </dl>
  );
}

export function HistoryList({ items }: { items: HistoryItem[] }) {
  if (!items.length) return <p style={{ fontSize: "13.5px", color: "var(--text-3)" }}>אין עדיין רישום.</p>;
  return (
    <ol style={{ display: "flex", flexDirection: "column", gap: "10px", listStyle: "none", padding: 0, margin: 0 }} data-history="">
      {items.map((h) => (
        <li key={h.id} style={{ borderInlineStart: "2px solid var(--brand-line)", paddingInlineStart: "12px" }} data-history-item={h.id}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 10px", alignItems: "baseline" }}>
            <b style={{ fontSize: "14px", color: "var(--text)" }}>{h.label}</b>
            <span style={{ fontSize: "13px", color: "var(--text-2)" }}>{h.who}</span>
            {h.email && <bdi style={{ fontSize: "12.5px", color: "var(--text-2)" }}>{h.email}</bdi>}
            <span style={{ fontSize: "12.5px", color: "var(--text-3)" }} title={fullWhen(h.at)}>{whenText(h.at)}</span>
          </div>
          {h.reason && <p style={{ fontSize: "13.5px", color: "var(--text)", marginTop: "3px", whiteSpace: "pre-line" }}>הסיבה לחברה: {h.reason}</p>}
          {h.note && <p style={{ fontSize: "13px", color: "var(--text-3)", marginTop: "2px", whiteSpace: "pre-line" }}>תיעוד: {h.note}</p>}
        </li>
      ))}
    </ol>
  );
}

function BillingBox({ c, canGrant, onAction }: { c: Company; canGrant: boolean; onAction: () => void }) {
  const [loading, setLoading] = useState<string | null>(null);
  // bloc ENTRY-1: ברירת המחדל — המסלול הראשון שאפשר להעניק (bloc ניהול); Team כבר לא מוענק, ו-bloc היה מסרב לו
  const [grantPlan, setGrantPlan] = useState<string>(GRANTABLE_MGMT_PLAN_IDS[0]);
  const [grantReason, setGrantReason] = useState("");
  const [grantMsg, setGrantMsg] = useState<string | null>(null);
  if (!c.billing) return null;
  const lc = companyLifecycle(c.billing);
  const lcCfg = COMPANY_LIFECYCLE_LABEL[lc];

  const doGrant = async (action: "grant" | "end_grant") => {
    setLoading(action); setGrantMsg(null);
    // PANEL-PAY א1: פעולת כסף — דרך bloc, עם קוד אישור (stepUpFetch פותח את החלון אם צריך ושולח שוב פעם אחת).
    let res: Response;
    try {
      res = await stepUpFetch("/api/management-companies/billing", {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(action === "grant" ? { id: c.id, action, plan: grantPlan, reason: grantReason } : { id: c.id, action }),
      });
    } catch {
      setLoading(null); setGrantMsg("אין חיבור לשרת. נסו שוב."); return;
    }
    const j = await res.json().catch(() => ({}));
    setLoading(null);
    if (!res.ok) { setGrantMsg(actionErrorText(j, "הפעולה נכשלה. נסו שוב.")); return; }
    setGrantReason("");
    onAction();
  };

  return (
    <div style={{ background: "var(--card)", borderRadius: "18px", padding: "14px 16px", display: "flex", flexDirection: "column", gap: "8px" }} data-company-billing="">
      <div style={{ fontSize: "14px", fontWeight: 800, color: "var(--text)" }}>מסלול וחיוב</div>
      <div style={{ fontSize: "13.5px", color: "var(--text-2)", lineHeight: 1.7 }}>
        <div>{lcCfg.label}: {companySummary(c.billing)}</div>
        <div>בניינים בתיק: {c.billing.active_buildings}{c.billing.pending_buildings ? `, ועוד ${c.billing.pending_buildings} בקשות ממתינות` : ""}</div>
        <div>מנוי PayPlus: {c.billing.live_subscription_status ? `${c.billing.live_subscription_status}, ₪${Number(c.billing.live_amount ?? 0).toLocaleString("he-IL")}` : "אין"}</div>
      </div>
      {canGrant && c.status === "active" && (
        lc === "comp" ? (
          <button onClick={() => doGrant("end_grant")} disabled={!!loading} style={{ ...ghostBtn, alignSelf: "flex-start" }}>
            {loading === "end_grant" ? "מסיים..." : "סיום המסלול המוענק (הבניינים עוברים לחסד)"}
          </button>
        ) : !c.billing.live_subscription_status ? (
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center" }}>
            <Gift size={18} />
            <select value={grantPlan} onChange={(e) => setGrantPlan(e.target.value)}
              className="input" style={{ height: "44px", width: "auto", fontSize: "14px" }}>
              {/* PRICING-2b: בלי מסלול קודם שכבר לא נמכר (bloc מסרב להעניק אותו) */}
              {MGMT_PLAN_OPTIONS.filter((p) => p.value !== "mgmt_free" && !p.legacy).map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
            <input value={grantReason} onChange={(e) => setGrantReason(e.target.value)} placeholder="סיבה (פיילוט, שותפות...)"
              className="input" style={{ flex: 1, minWidth: "140px", height: "44px", fontSize: "14px" }} />
            <button onClick={() => doGrant("grant")} disabled={!!loading || grantReason.trim().length < 3}
              style={{ ...solidBtn("var(--brand)"), minHeight: "44px", fontSize: "13.5px", opacity: grantReason.trim().length < 3 ? 0.5 : 1 }}>
              {loading === "grant" ? "מעניק..." : "הענקת מסלול ללא תשלום"}
            </button>
          </div>
        ) : null
      )}
      {grantMsg && <div style={{ fontSize: "13px", color: "var(--red)" }}>{grantMsg}</div>}
    </div>
  );
}

/** התג בכותרת — לחברה פעילה בלבד (בקשה ממתינה מאומתת באישור עצמו). בלי 294 — בלי תג. */
export function verifyTag(c: Company, now: Date = new Date()): { tone: "ok" | "wait" | "muted"; text: string } | null {
  if (c.status !== "active" || !("verified_at" in c)) return null;
  const v = verifyStatus(c, now);
  return v === "verified" ? { tone: "ok", text: VERIFIED_LABEL } : v === "expired" ? { tone: "wait", text: "האימות פג" } : { tone: "muted", text: "לא אומתה" };
}

/** ENTRY-2: מתחת לכפתורים, כשהאישור סגור — למה, ולסופר-אדמין (כשבאמת חסר משהו) "אישור חריג בלי כל המסמכים". */
export function DocsLock({ docs, onException }: { docs: (Readiness & { canException: boolean }) | null; onException: (missing: string[]) => void }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }} data-company-docs-lock="">
      <p style={{ fontSize: "13px", color: "var(--text-2)" }}>אפשר לאשר אחרי שהמסמכים שחובה יאושרו.</p>
      {docs?.canException && !docs.ready && (
        <button type="button" onClick={() => onException(docs.missing)} data-company-exception=""
          style={{ ...ghostBtn, minHeight: "44px", alignSelf: "flex-start", color: "#b45309", borderColor: "var(--yellow-line)" }}>
          אישור חריג בלי כל המסמכים
        </button>
      )}
    </div>
  );
}

/** ENTRY-2: המסמכים — רק לבקשה שבבדיקה או שלא אושרה (אחרי ההחלטה הם היסטוריה). */
export const docsGate = (c: Pick<Company, "status">): boolean => c.status === "pending_approval" || c.status === "rejected";

export default function CompanyCard({ c, canGrant, canDecide, onAction, onDecide, onVerify, defaultOpen = false, canNotes = false }: {
  c: Company; canGrant: boolean; canDecide: boolean
  onAction: () => void
  /** exception — ENTRY-2: אישור חריג (מה חסר מהמסמכים). */
  onDecide: (c: Company, action: CompanyAction, exception?: { missing: string[] }) => void
  /** MGMT-TRUST: אימות של חברה פעילה (רק למי שמחליט). */
  onVerify?: (c: Company) => void
  defaultOpen?: boolean
  /** bloc PANEL-OPS-1 (החלטה 922): הערות צוות על החברה — תמיכה ומעלה */
  canNotes?: boolean
}) {
  const [expanded, setExpanded] = useState(defaultOpen);
  const [history, setHistory] = useState<HistoryItem[] | null>(null);
  const [historyError, setHistoryError] = useState(false);
  const lcCfg = c.billing ? COMPANY_LIFECYCLE_LABEL[companyLifecycle(c.billing)] : null;
  const actions = canDecide ? actionsFor(c.status) : [];
  const vTag = verifyTag(c);
  const canVerify = canDecide && !!onVerify && !!vTag;
  const edited = c.status === "pending_approval" && editedAfterSend(c);
  const reason = (c.status === "rejected" || (c.status === "suspended" && c.decided_at)) ? c.reject_reason?.trim() || null : null;
  // ENTRY-2: מה מצב המסמכים (מ-CompanyDocumentsBox). null — עוד לא נטען / נכשל: האישור סגור (bloc עוצר ממילא).
  const gated = canDecide && docsGate(c);
  const [docs, setDocs] = useState<(Readiness & { canException: boolean }) | null>(null);
  const onReadiness = useCallback((r: (Readiness & { canException: boolean }) | null) => setDocs(r), []);
  const approveLocked = gated && !docs?.ready;

  // ההיסטוריה — כשהכרטיס נפתח, פעם אחת (ושוב אחרי החלטה: הכרטיס נטען מחדש עם decided_at חדש).
  useEffect(() => {
    if (!expanded) return;
    let off = false;
    setHistoryError(false);
    fetch(`/api/management-companies?history=${encodeURIComponent(c.id)}`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j) => { if (!off) setHistory(Array.isArray(j.history) ? j.history : []); })
      .catch(() => { if (!off) setHistoryError(true); });
    return () => { off = true; };
  }, [expanded, c.id, c.decided_at, c.details_updated_at, c.status]);

  return (
    <div style={{ borderBottom: "1px solid var(--hair)" }} data-company={c.id} data-company-status={c.status}>
      <button type="button" onClick={() => setExpanded((e) => !e)} aria-expanded={expanded} data-company-toggle="" className="row" style={{ borderBottom: "none", alignItems: "flex-start" }}>
        <Avatar name={c.name} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <span className="row-title" style={{ whiteSpace: "normal" }}>{c.name}</span>
            <Tag tone={STATUS_TONE[c.status] ?? "muted"}>{STATUS_LABEL[c.status] ?? c.status}</Tag>
            {edited && <Tag tone="info">עודכנה אחרי השליחה</Tag>}
            {vTag && <span data-verify-tag={verifyStatus(c)}><Tag tone={vTag.tone}>{vTag.text}</Tag></span>}
            {c.billing && lcCfg && <span className={`st ${ST_OF[lcCfg.tone] ?? ""}`.trim()}>{companySummary(c.billing)}</span>}
          </span>
          <span className="row-meta">
            {c.owner?.full_name?.trim() || "ללא שם"}
            <span style={{ color: c.status === "pending_approval" ? "#B45309" : "var(--text-3)", fontWeight: c.status === "pending_approval" ? 700 : 400 }} data-company-when="">
              {" "}{cardWhen(c)}
            </span>
          </span>
        </span>
        <ChevronDown size={18} className="row-chev" style={{ marginTop: "10px", transform: expanded ? "rotate(180deg)" : undefined, transition: "transform .2s" }} />
      </button>

      {expanded && (
        <div style={{ margin: "0 0 14px", padding: "16px", borderRadius: "22px", background: "var(--wash)", display: "flex", flexDirection: "column", gap: "16px" }} data-company-body="">
          {edited && <Banner tone="warn">הבעלים עדכן את הבקשה אחרי שנשלחה ({whenText(c.details_updated_at)}). עברו על הפרטים לפני שמחליטים.</Banner>}
          <CompanyFacts c={c} />
          {canNotes && <StaffNotes entity="company" id={c.id} collapsible />}

          {(c.coverage_areas ?? []).length > 0 && (
            <div data-company-areas="">
              <div style={{ fontSize: "12.5px", color: "var(--text-3)", marginBottom: "6px" }}>ערים ({(c.coverage_areas ?? []).length})</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                {(c.coverage_areas ?? []).map((a) => (
                  <span key={a} className="st plain" style={{ background: "var(--card)" }}>{a}</span>
                ))}
              </div>
            </div>
          )}

          {c.description?.trim() && (
            <div>
              <div style={{ fontSize: "12.5px", color: "var(--text-3)", marginBottom: "4px" }}>על החברה</div>
              <p style={{ fontSize: "14px", color: "var(--text-2)", lineHeight: 1.7, whiteSpace: "pre-line" }}>{c.description}</p>
            </div>
          )}

          {reason && (
            <div style={{ display: "flex", gap: "10px", padding: "12px 14px", borderRadius: "18px", background: "var(--card)" }} data-company-reason="">
              <AlertTriangle size={19} style={{ flexShrink: 0, marginTop: "1px" }} />
              <div>
                <div style={{ fontSize: "12.5px", color: "var(--text-3)" }}>הסיבה שנמסרה לחברה</div>
                <p style={{ fontSize: "14px", color: "var(--text)", whiteSpace: "pre-line", marginTop: "2px" }}>{reason}</p>
              </div>
            </div>
          )}

          {gated && <CompanyDocumentsBox key={`${c.id}:${c.status}:${c.details_updated_at ?? ""}`} companyId={c.id} onReadiness={onReadiness} />}

          <BillingBox c={c} canGrant={canGrant} onAction={onAction} />

          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "7px", fontSize: "14px", fontWeight: 800, color: "var(--text)", marginBottom: "10px" }}>
              <History size={18} /> מה קרה עם הבקשה
            </div>
            {historyError ? <p style={{ fontSize: "13.5px", color: "var(--text-3)" }}>טעינת ההיסטוריה נכשלה.</p>
              : history === null ? <p style={{ fontSize: "13.5px", color: "var(--text-3)" }}>טוען…</p>
              : <HistoryList items={history} />}
          </div>

          {(actions.length > 0 || canVerify) && (
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", paddingTop: "14px", borderTop: "1px solid var(--hair)" }} data-company-actions="">
              {canVerify && (
                <button type="button" onClick={() => onVerify!(c)} data-company-verify={verifyStatus(c)}
                  style={{ ...(verifyStatus(c) === "verified" ? { ...ghostBtn, minHeight: "48px" } : solidBtn("var(--blue)")), flex: 1 }}>
                  {verifyStatus(c) === "none" ? "אימות החברה" : "אימות מחדש"}
                </button>
              )}
              {actions.map((a) => {
                const positive = a === "approve" || a === "reactivate";
                const locked = a === "approve" && approveLocked;
                return (
                  <button key={a} type="button" onClick={() => onDecide(c, a)} data-company-action={a} disabled={locked} aria-disabled={locked}
                    title={locked ? "אפשר לאשר אחרי שהמסמכים שחובה יאושרו" : undefined}
                    style={positive ? { ...solidBtn("var(--blue)"), flex: 1, opacity: locked ? 0.45 : 1 } : { ...ghostBtn, flex: 1, minHeight: "48px", color: "var(--red)", borderColor: "var(--red-line)" }}>
                    {buttonLabel(a, c.status)}
                  </button>
                );
              })}
            </div>
          )}
          {actions.includes("approve") && approveLocked && <DocsLock docs={docs} onException={(missing) => onDecide(c, "approve", { missing })} />}
        </div>
      )}
    </div>
  );
}
