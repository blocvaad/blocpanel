"use client";
// דף אדם (bloc UI-R5c-1): מי זה, באילו בניינים (כולם — לא רק הראשי), באיזה תפקיד, התשלומים שלו (לפי המזהה,
// לא לפי השם), מה נעשה איתו — והפעולות: אישור / דחייה, ועד, דירה וקומה, מעבר, הסרה, חסימה.
// הפעולות נשלחות ל-bloc (/api/members); אחרי הצלחה — הודעה במילים, והדף נטען מחדש.
// panel 66 (הבעלים 12/12: "מבנה חדש לגמרי"): הדופק הסגול הוא האדם (השם, מה הוא, כמה בניינים, כמה שילם וכמה פתוח); מתחת — פרטי
// הקשר כשורות, הבניינים כבלוקים על קווים עם הפעולות, התשלומים כשורות, ו"מה נעשה" כציר זמן. בלי כרטיסים.
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Building2, Mail, ShieldAlert, ShieldCheck, Ban, Home, ArrowLeftRight, UserMinus, UserPlus, Check, X, Crown, Calendar, CreditCard } from "@/components/icons";
import { ContactSquare } from "./contactGlyphs";
import { Banner, ghostBtn, solidBtn, Tag, postMember } from "./panelKit";
import { Pulse, Quiet, Row, Rows, Sec } from "./kit";
import { RejectModal, RemoveModal, RoleModal, ApartmentModal, TransferModal, BlockModal, UnblockModal, type Who, type Where } from "./memberModals";
import { ilDate, ilDateTime, ilTime } from "@/lib/committee";
import { roleLabel, MEMBERSHIP_STATUS, personaLabel, paymentTotals, BLOC_ACTION_LABEL, blocActor, blockTag, isLegacyBlock, type PersonDetail } from "@/lib/people";
import { blocStaffEmail, blocAuditBuilding } from "@/lib/blocAudit";
import { paymentStatusLabel } from "@/lib/paymentStatus";
import { AUDIT_LABELS } from "@/lib/auditLabels";

type Membership = PersonDetail["memberships"][number];
type Open =
  | { kind: "reject" | "remove" | "apartment" | "transfer" | "promote" | "demote"; m: Membership }
  | { kind: "block" | "unblock" }
  | null;

const ils = (n: number) => `₪${Math.round(n).toLocaleString("he-IL")}`;

export default function PersonView({ detail, canAct, buildings, buildingsFailed = false }: { detail: PersonDetail; canAct: boolean; buildings: Where[]; buildingsFailed?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState<Open>(null);
  const [done, setDone] = useState("");
  const [approving, setApproving] = useState<string | null>(null);
  const [error, setError] = useState("");

  const p = detail.person;
  const name = (p.full_name ?? "").trim() || "ללא שם";
  const who: Who = { id: p.id, name };
  const where = (m: Membership): Where => ({ id: m.building_id, name: m.building?.name?.trim() || "בניין" });
  const live = detail.memberships.filter((m) => m.status === "active" || m.status === "pending");
  const past = detail.memberships.filter((m) => m.status === "removed");
  const heads = live.filter((m) => m.status === "active" && m.role === "admin" && m.building?.founder_id === p.id).map((m) => where(m).name);
  const persona = personaLabel(p.role);
  const blk = detail.openBlock;
  // השיטה הישנה: הסטטוס בפרופיל (ול-172 יש לו גם שורה, legacy). הביטול מחזיר אותו כממתין לאישור.
  const legacyStatus = p.approval_status === "blocked" && !p.deleted_at;
  const legacyRow = isLegacyBlock(blk);
  const blocked = !!blk || legacyStatus;
  const tag = blockTag({ block: blk, legacyStatus });
  const deleted = !!p.deleted_at;
  const totals = paymentTotals(detail.payments);

  const finish = (text: string) => { setOpen(null); setError(""); setDone(text); router.refresh(); };

  const approve = async (m: Membership) => {
    setApproving(m.id); setError(""); setDone("");
    const r = await postMember({ action: "approve", building_id: m.building_id, user_id: p.id });
    setApproving(null);
    if (!r.ok) { setError(r.error); return; }
    finish(`ההצטרפות ל${where(m).name} אושרה. נשלחו התראה ומייל.`);
  };

  const activity = [
    ...detail.panelLog.map((l) => ({
      id: `p-${l.id}`, at: l.created_at,
      label: AUDIT_LABELS[l.action]?.label ?? "פעולה בפאנל",
      who: "צוות bloc", email: l.admin_email,
    })),
    ...detail.blocLog.map((l) => {
      const actor = blocActor(l.details);
      // PANEL-PAY א2 (bloc 370): בשורה הפנימית הבניין ב-target_building_id ואיש הצוות ב-panel_actor (ישנות: panel_admin).
      const bid = blocAuditBuilding(l);
      return {
        id: `b-${l.id}`, at: l.created_at,
        label: `${BLOC_ACTION_LABEL[l.action] ?? "פעולה ב-bloc"}${bid && detail.buildingNames[bid] ? ` (${detail.buildingNames[bid]})` : ""}`,
        who: actor ? "צוות bloc" : "באפליקציה",
        email: actor ? blocStaffEmail(l.details) : null,
      };
    }),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 40);

  return (
    <div dir="rtl" className="stack" style={{ gap: "22px", maxWidth: "860px" }}>
      <Link href="/tenants" className="sec-link" style={{ alignSelf: "flex-start", minHeight: "40px", color: "var(--text-2)" }}>
        <ArrowRight size={18} /> חזרה לדיירים
      </Link>

      {/* ── מי זה ── */}
      <Pulse kicker={persona ?? (live.some((m) => m.role === "admin") ? "ועד הבית" : "דייר")} title={name}
        sub={`נרשם/ה ב-${ilDate(p.created_at)}${heads.length ? `. ראש הוועד ב${heads.join(", ")}` : ""}`}
        visual={<span className="pulse-avatar" aria-hidden>{name.charAt(0)}</span>}
        data={{ "data-person": p.id }}
        facts={[
          { label: live.length === 1 ? "בניין" : "בניינים", value: live.length.toLocaleString("he-IL") },
          { label: "שולם", value: ils(totals.paid), data: { "data-person-paid": "" } },
          { label: "פתוח לתשלום", value: ils(totals.debt), tone: totals.debt > 0 ? "alert" : undefined, data: { "data-person-debt": "" } },
        ]}
        actions={(deleted || tag || p.totp_enabled) ? (
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            {deleted && <span className="pulse-chip">החשבון נמחק</span>}
            {tag && <span className="pulse-chip alert"><Ban size={16} /> {tag}</span>}
            {p.totp_enabled && <span className="pulse-chip"><ShieldCheck size={16} /> אימות דו-שלבי פעיל</span>}
          </div>
        ) : undefined} />

      {blk && !legacyRow && (
        <Banner tone="error">
          <b>החשבון חסום.</b> נחסם ב-<bdi dir="ltr">{ilDate(blk.blocked_at)}</bdi> בשעה <bdi dir="ltr">{ilTime(blk.blocked_at)}</bdi>, על ידי <bdi dir="ltr">{blk.blocked_by}</bdi>. הסיבה: {blk.reason}
        </Banner>
      )}
      {(legacyRow || (legacyStatus && !blk)) && (
        <Banner tone="warn">
          <b>החשבון חסום.</b> הוא נחסם בשיטה הישנה (לפני העדכון), שלא שמרה מתי, על ידי מי ולמה.
          {legacyStatus ? " ביטול החסימה יחזיר אותו כממתין לאישור בבניין הראשי." : ""}
        </Banner>
      )}
      {detail.blocksUnavailable && (
        <Banner tone="info">חסימת חשבון תהיה זמינה אחרי שה-SQL של החבילה (172) ירוץ ב-bloc.</Banner>
      )}
      {done && <Banner tone="ok">{done}</Banner>}
      {error && <Banner tone="error">{error}</Banner>}
      {detail.failed.length > 0 && (
        <Banner tone="warn">חלק מהנתונים לא נטענו: {detail.failed.join(", ")}. מה שמוצג נכון, אבל ייתכן שחסר.</Banner>
      )}

      {/* ── פרטי קשר ── */}
      <Sec title="פרטי קשר">
        <Rows>
          {p.phone && (
            <a href={canAct ? `tel:${p.phone}` : undefined} className="row" style={{ minHeight: "58px" }}>
              <span className="row-lead"><ContactSquare kind="call" size={30} /></span>
              <span className="row-main"><span className="row-title"><bdi dir="ltr">{p.phone}</bdi></span><span className="row-meta">טלפון</span></span>
            </a>
          )}
          {p.email && (
            <a href={canAct ? `mailto:${p.email}` : undefined} className="row" style={{ minHeight: "58px" }}>
              <span className="row-lead"><Mail size={28} /></span>
              <span className="row-main"><span className="row-title"><bdi dir="ltr">{p.email}</bdi></span><span className="row-meta">מייל</span></span>
            </a>
          )}
          <Row lead={<Calendar size={28} />} title={ilDate(p.created_at)} meta="נרשם/ה ל-bloc" style={{ minHeight: "58px" }} />
        </Rows>
        {canAct && !deleted && (
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "14px" }}>
            {blocked ? (
              <button type="button" onClick={() => setOpen({ kind: "unblock" })} style={ghostBtn} data-person-unblock="">
                <ShieldCheck size={18} /> ביטול החסימה
              </button>
            ) : !detail.blocksUnavailable && (
              <button type="button" onClick={() => setOpen({ kind: "block" })} style={{ ...ghostBtn, color: "var(--red)", borderColor: "var(--red-line)" }} data-person-block="">
                <ShieldAlert size={18} /> חסימת החשבון
              </button>
            )}
          </div>
        )}
      </Sec>

      {/* ── בניינים ── */}
      <Sec title="בניינים" count={live.length || null} hint={live.length ? undefined : "לא חבר/ה באף בניין כרגע."}>
        {live.length > 0 && (
          <ul className="items">
            {live.map((m) => {
              const w = where(m);
              const st = MEMBERSHIP_STATUS[m.status] ?? MEMBERSHIP_STATUS.pending;
              const head = m.role === "admin" && m.building?.founder_id === p.id;
              const primary = p.building_id === m.building_id;
              return (
                <li key={m.id} className="item" data-membership={m.building_id}>
                  <div className="item-head">
                    <div style={{ display: "flex", gap: "12px", minWidth: 0 }}>
                      <Building2 size={30} />
                      <div style={{ minWidth: 0 }}>
                        <Link href={`/buildings/${m.building_id}`} className="item-name">{w.name}</Link>
                        <div className="item-sub" style={{ display: "flex", gap: "6px", alignItems: "center", flexWrap: "wrap", color: "var(--text-2)" }}>
                          {head && <Crown size={16} aria-hidden />}
                          <span>
                            {roleLabel({ role: m.role, userId: p.id, founderId: m.building?.founder_id ?? null, deputy: m.deputy })}
                            {m.apartment ? `, דירה ${m.apartment}` : ""}{m.floor ? `, קומה ${m.floor}` : ""}
                          </span>
                        </div>
                        <div className="item-sub">
                          {m.status === "pending" ? `ביקש/ה להצטרף ב-${ilDate(m.created_at)}` : `חבר/ה מ-${ilDate(m.created_at)}`}{primary ? ". הבניין הראשי" : ""}
                          {m.building?.is_archived ? ". הבניין בארכיון" : m.building?.is_active === false ? ". הבניין מושעה" : ""}
                        </div>
                      </div>
                    </div>
                    <Tag tone={st.tone === "ok" ? "ok" : st.tone === "wait" ? "wait" : "muted"}>{st.label}</Tag>
                  </div>

                  {canAct && !deleted && (
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                      {m.status === "pending" ? (
                        <>
                          <button type="button" onClick={() => approve(m)} disabled={approving === m.id} style={{ ...solidBtn("var(--brand-grad)"), minHeight: "44px" }} data-membership-approve="">
                            <Check size={18} /> {approving === m.id ? "מאשרים…" : "אישור"}
                          </button>
                          <button type="button" onClick={() => setOpen({ kind: "reject", m })} style={ghostBtn} data-membership-reject=""><X size={18} /> דחייה</button>
                        </>
                      ) : (
                        <>
                          {!persona && (m.role === "admin"
                            ? !head && <button type="button" onClick={() => setOpen({ kind: "demote", m })} style={ghostBtn} data-membership-demote=""><UserMinus size={18} /> הסרה מהוועד</button>
                            : <button type="button" onClick={() => setOpen({ kind: "promote", m })} style={ghostBtn} data-membership-promote=""><UserPlus size={18} /> מינוי לוועד</button>)}
                          <button type="button" onClick={() => setOpen({ kind: "apartment", m })} style={ghostBtn} data-membership-apartment=""><Home size={18} /> דירה וקומה</button>
                          <button type="button" onClick={() => setOpen({ kind: "transfer", m })} style={ghostBtn} data-membership-transfer=""><ArrowLeftRight size={18} /> מעבר לבניין אחר</button>
                          <button type="button" onClick={() => setOpen({ kind: "remove", m })} style={{ ...ghostBtn, color: "var(--red)", borderColor: "var(--red-line)" }} data-membership-remove=""><UserMinus size={18} /> הסרה מהבניין</button>
                        </>
                      )}
                    </div>
                  )}
                  {canAct && head && (
                    <p style={{ fontSize: "13.5px", color: "var(--text-2)" }}>
                      ראש הוועד מוחלף ב<Link href={`/committee?building=${m.building_id}`} style={{ color: "var(--brand)", fontWeight: 700 }}>מסך המשכיות ועד</Link>.
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {past.length > 0 && (
          <p style={{ fontSize: "14px", color: "var(--text-2)", lineHeight: 1.8, marginTop: "10px" }}>
            <b style={{ color: "var(--text)" }}>בניינים קודמים: </b>
            {past.map((m, i) => (
              <span key={m.id}>{i > 0 && ", "}{where(m).name} (עד {ilDate(m.removed_at ?? null)})</span>
            ))}
          </p>
        )}
      </Sec>

      {/* ── תשלומים ── */}
      <Sec title="תשלומים" count={detail.payments.length || null} hint={detail.payments.length ? "בכל הבניינים, לפי החשבון (לא לפי השם)." : "אין תשלומים בחשבון הזה."}>
        {detail.payments.length > 0 && (
          <>
            <div className="ledger c2" style={{ marginBottom: "6px" }}>
              <div className="lg"><span className="lg-label">שולם</span><span className="lg-num">{ils(totals.paid)}</span><span className="lg-sub">{totals.paidCount} תשלומים</span></div>
              <div className="lg"><span className="lg-label">פתוח לתשלום</span><span className={totals.debt > 0 ? "lg-num red" : "lg-num"}>{ils(totals.debt)}</span><span className="lg-sub">{totals.debtCount} חיובים</span></div>
            </div>
            {detail.paymentsTruncated && <Banner tone="warn">יש יותר תשלומים ממה שנטען, ולכן הסכומים חלקיים.</Banner>}
            <Rows>
              {detail.payments.slice(0, 50).map((x) => (
                <Row key={x.id} lead={<CreditCard size={26} />} title={(x.title ?? "").trim() || "תשלום"}
                  meta={`${x.building_id ? detail.buildingNames[x.building_id] ?? "בניין" : "בניין"}, ${ilDate(x.paid_at ?? x.created_at)}`}
                  value={ils(Number(x.amount) || 0)}
                  tags={<Tag tone={x.status === "paid" ? "ok" : x.status === "pending" || x.status === "pending_approval" ? "wait" : "muted"}>{paymentStatusLabel(x.status)}</Tag>} />
              ))}
            </Rows>
          </>
        )}
      </Sec>

      {/* ── מה נעשה ── */}
      <Sec title="מה נעשה" hint={activity.length ? undefined : "אין פעולות רשומות."}>
        {activity.length > 0 && (
          <ol className="timeline">
            {activity.map((a) => (
              <li key={a.id}>
                <span style={{ color: "var(--text)", fontWeight: 700 }}>{a.label}</span>
                <span style={{ color: "var(--text-2)" }}>
                  <bdi>{a.who}</bdi>{a.email ? <> (<bdi dir="ltr">{a.email}</bdi>)</> : null}, <bdi dir="ltr">{ilDateTime(a.at)}</bdi>
                </span>
              </li>
            ))}
          </ol>
        )}
      </Sec>

      {/* ── חלונות ── */}
      {open?.kind === "reject" && <RejectModal who={who} where={where(open.m)} onClose={() => setOpen(null)} onDone={() => finish(`הבקשה להצטרף ל${where(open.m).name} נדחתה.`)} />}
      {open?.kind === "remove" && (
        <RemoveModal who={who} where={where(open.m)} head={open.m.role === "admin" && open.m.building?.founder_id === p.id}
          onClose={() => setOpen(null)} onDone={() => finish(`${name} הוסר/ה מ${where(open.m).name}.`)} />
      )}
      {(open?.kind === "promote" || open?.kind === "demote") && (
        <RoleModal who={who} where={where(open.m)} to={open.kind === "promote" ? "admin" : "tenant"} onClose={() => setOpen(null)}
          onDone={(d) => finish(open.kind === "promote"
            ? (d.head ? `${name} מונה/תה לראש הוועד ב${where(open.m).name}.` : `${name} מונה/תה לוועד ב${where(open.m).name}.`)
            : `${name} הוסר/ה מהוועד ב${where(open.m).name}.`)} />
      )}
      {open?.kind === "apartment" && (
        <ApartmentModal who={who} where={where(open.m)} apartment={open.m.apartment} floor={open.m.floor} onClose={() => setOpen(null)}
          onDone={() => finish("הדירה והקומה נשמרו.")} />
      )}
      {open?.kind === "transfer" && (
        <TransferModal who={who} from={where(open.m)} buildings={buildings} failed={buildingsFailed} onClose={() => setOpen(null)}
          onDone={(d) => finish(d.approved ? `${name} הועבר/ה לבניין החדש, וההצטרפות אושרה.` : `${name} הועבר/ה לבניין החדש. הוועד שם צריך לאשר.`)} />
      )}
      {open?.kind === "block" && <BlockModal who={who} heads={heads} onClose={() => setOpen(null)} onDone={(d) => finish(d.banned === false
        ? "החשבון נחסם ב-bloc, אבל חסימת הכניסה לא הצליחה. נסו שוב (ביטול וחסימה מחדש)."
        : "החשבון נחסם. הכניסה ל-bloc חסומה בכל הבניינים.")} />}
      {open?.kind === "unblock" && <UnblockModal who={who} legacy={legacyStatus} onClose={() => setOpen(null)} onDone={(d) => finish(d.legacy
        ? "החסימה בוטלה. החשבון חזר כממתין לאישור בבניין הראשי."
        : "החסימה בוטלה. אפשר להיכנס שוב.")} />}
    </div>
  );
}
