// src/components/ui/MoneyBoard.tsx — "בקרת כסף" (מוצג; הטעינה — בעמוד).
// PAY-0: נפרד מהעמוד כדי שיהיה מרונדר בבדיקה עם הצורה המדויקת שה-API מחזיר (design-language §8: נכשל ≠ ריק ≠ טוען).
// panel 66 (הבעלים 12/12: "מבנה חדש לגמרי"): במקום 11 ריבועים שרובם "0" וחמש רשימות ריקות:
//   1. הדופק: הכל תקין, או כמה דברים לבדוק, וטבעת של הבדיקות שעברו.
//   2. "לבדוק עכשיו": רק מה שיש בו משהו (או שלא נקרא), שורה עם המספר ולאן הולכים לטפל.
//   3. הרשימות עצמן: רק מה שיש בה משהו; רשימה שהקריאה שלה נכשלה — שורה אדומה (אף פעם לא "אין").
//   4. "כל הבדיקות": שורה לכל בדיקה, נפתחת להסבר; רשימה ריקה אומרת את זה בתוך הבדיקה שלה, בשקט.
import { RefreshCw } from "@/components/icons";
import { iconByName } from "@/components/layout/navIcons";
import { MONEY_TILE_ICON, MONEY_TILE_LINK, reviewLine, type MoneyTile, type Severity } from "@/lib/money";
import { Pulse, Quiet, Ring, Row, Rows, Sec, ago, ils } from "./kit";
import { Disclosure, Updated } from "./kitClient";

export type MoneyData = {
  tiles: MoneyTile[];
  /** null — הקריאה נכשלה. */
  reviews: { id: string; payment_id: string | null; building_id: string | null; building_name: string | null; reason: string; amount: unknown; provider: unknown;
             owed?: unknown; detail?: unknown; kind?: unknown; untrusted?: boolean; at: string }[] | null;
  /** כמה יש בסך הכול (הרשימה עד 50). */
  reviewTotal?: number | null;
  /** PAY-0: null — הקריאה נכשלה (לא "אין"). */
  billingRejected?: { id: string; subscription_id: string | null; reason: string | null; label: string; amount: number | null; at: string }[] | null;
  billingRejectedTotal?: number | null;
  staleReports: { id: string; building_id: string; building_name: string | null; amount: number; title: string; created_at: string }[];
  /** LEDGER-1b: רק על רשומה חיה; null — הקריאה נכשלה (לא "אין"). */
  disputes: { id: string; building_id: string; building_name: string | null; supplier_name: string | null; amount: number; dispute_reason: string | null; disputed_at: string | null }[] | null;
  batches: { batch: string; company_name: string | null; rows: number; amount: number; at: string }[];
};

/** panel 66 (הבעלים 12/12 21:43: "ותתאים כל אחד לנושא שלו"): אייקון לכל בדיקה לפי הנושא שלה (המיפוי ב-lib/money); החומרה — במספר ובתגית. */
const tileIcon = (key: string) => iconByName(MONEY_TILE_ICON[key] ?? "ShieldShekel");
const SEV_TAG: Record<Severity, string | null> = { critical: "קריטי", warning: null, info: null };

/** panel 66: לאן הולכים לטפל בכל בדיקה (המיפוי ב-lib/money, ליד הבדיקות עצמן). */
export const TILE_LINK = MONEY_TILE_LINK;

/** הכותרת של הדופק: הכל תקין / כמה לבדוק / מה לא נקרא. */
export function moneyHeadline(tiles: MoneyTile[]): { title: string; sub: string; ok: number; open: number; failed: number } {
  const ok = tiles.filter((t) => t.count === 0).length;
  const open = tiles.filter((t) => (t.count ?? 0) > 0).length;
  const failed = tiles.filter((t) => t.count === null).length;
  const title = open > 1 ? `${open} דברים לבדוק בכסף` : open === 1 ? "דבר אחד לבדוק בכסף" : failed ? "חלק מהבדיקות לא נקראו" : "הכל תקין בכסף";
  const sub = `${ok} מתוך ${tiles.length} בדיקות תקינות${failed ? `, ${failed} לא נקראו` : ""}`;
  return { title, sub, ok, open, failed };
}

export default function MoneyBoard({ data, onRefresh, loading = false, updatedAt = null }: {
  data: MoneyData; onRefresh?: () => void; loading?: boolean; updatedAt?: number | null;
}) {
  const reviewCount = data.reviewTotal ?? data.reviews?.length ?? 0;
  const rejectedCount = data.billingRejectedTotal ?? data.billingRejected?.length ?? 0;
  const head = moneyHeadline(data.tiles);
  const attention = data.tiles.filter((t) => t.count === null || t.count > 0);
  // "אין" נאמר רק על רשימה שנקראה ויצאה ריקה (נכשלה: אף פעם לא "אין")
  const listEmpty: Record<string, boolean> = {
    webhook_review: Array.isArray(data.reviews) && data.reviews.length === 0,
    billing_rejected: Array.isArray(data.billingRejected) && data.billingRejected.length === 0,
    disputes: Array.isArray(data.disputes) && data.disputes.length === 0,
    stale_reports: data.staleReports.length === 0,
  };
  return (
    <div className="stack" data-money-board="">
      <Pulse kicker="מה שהמערכת לא סוגרת לבד" title={head.title} sub={head.sub}
        visual={<Ring value={head.ok} total={data.tiles.length}>{head.ok}/{data.tiles.length}</Ring>}
        data={{ "data-money-open": head.open, "data-money-failed-reads": head.failed }}
        actions={onRefresh ? (
          <>
            <button type="button" className="pulse-btn" onClick={onRefresh} disabled={loading} data-money-refresh="">
              <RefreshCw size={17} /> {loading ? "מרענן…" : "רענון"}
            </button>
            <span style={{ alignSelf: "center", fontSize: "13px", color: "rgba(255,255,255,.82)" }}><Updated at={updatedAt} /></span>
          </>
        ) : undefined} />

      {attention.length > 0 && (
        <Sec title="לבדוק עכשיו" count={attention.length} data={{ "data-money-attention": attention.length }}>
          <Rows>
            {attention.map((t) => {
              const Icon = tileIcon(t.key);
              return (
                <Row key={t.key} href={TILE_LINK[t.key]} lead={<Icon size={26} />} title={t.title} meta={t.hint}
                  tags={t.count !== null && SEV_TAG[t.severity] ? <span className="st danger">{SEV_TAG[t.severity]}</span> : undefined}
                  value={t.count === null ? "—" : t.count} valueTone={t.count === null ? "muted" : t.severity === "critical" ? "red" : undefined}
                  data={{ "data-money-tile": t.key }} />
              );
            })}
          </Rows>
        </Sec>
      )}

      {data.reviews === null ? (
        <Rows><Quiet bad data={{ "data-money-failed": "reviews" }}>תשלומים מקוונים לבדיקה — הקריאה נכשלה. נסו לרענן.</Quiet></Rows>
      ) : data.reviews.length > 0 && (
        <Sec id="m-reviews" title="תשלומים מקוונים לבדיקה" count={reviewCount} data={{ "data-money-list": "reviews" }}>
          <Rows>
            {data.reviews.map((r) => (
              <Row key={r.id} href={r.building_id ? `/buildings/${r.building_id}` : undefined}
                title={r.building_name ?? "בניין לא ידוע"} value={ils(r.amount)} time={ago(r.at)}
                meta={`${reviewLine(r)}${r.provider ? `, ${String(r.provider)}` : ""}${r.untrusted ? ". לא אומת מול הספק (בלי אסימון)" : ""}`} />
            ))}
          </Rows>
        </Sec>
      )}

      {data.billingRejected === null ? (
        <Rows><Quiet bad data={{ "data-money-failed": "billing" }}>חיובי מנוי שנדחו — הקריאה נכשלה. נסו לרענן.</Quiet></Rows>
      ) : (data.billingRejected ?? []).length > 0 && (
        <Sec id="m-billing" title="חיובי מנוי ל-bloc שנדחו" count={rejectedCount} data={{ "data-money-list": "billing" }}>
          <Rows>
            {(data.billingRejected ?? []).map((e) => (
              <Row key={e.id} href="/billing" title={e.label} value={e.amount != null ? ils(e.amount) : "—"} time={ago(e.at)}
                meta={e.subscription_id ? `מנוי ${e.subscription_id.slice(0, 8)}` : "בלי מנוי מזוהה"} />
            ))}
          </Rows>
        </Sec>
      )}

      {data.disputes === null ? (
        <Rows><Quiet bad data={{ "data-money-failed": "disputes" }}>מחלוקות ספקים — הקריאה נכשלה. נסו לרענן.</Quiet></Rows>
      ) : data.disputes.length > 0 && (
        <Sec id="m-disputes" title="מחלוקות ספקים" count={data.disputes.length} data={{ "data-money-list": "disputes" }}>
          <Rows>
            {data.disputes.map((d) => (
              <Row key={d.id} href={`/buildings/${d.building_id}`} title={d.supplier_name ?? "ספק"} value={ils(d.amount)} time={ago(d.disputed_at)}
                meta={`לבניין ${d.building_name ?? "לא ידוע"}${d.dispute_reason ? `. ${d.dispute_reason}` : ""}`} />
            ))}
          </Rows>
        </Sec>
      )}

      {data.staleReports.length > 0 && (
        <Sec id="m-stale" title="דיווחי תשלום שממתינים לוועד יותר משבוע" count={data.staleReports.length} hint="הדייר דיווח ששילם, והוועד לא אישר ולא דחה." data={{ "data-money-list": "stale" }}>
          <Rows>
            {data.staleReports.map((p) => (
              <Row key={p.id} href={`/buildings/${p.building_id}`} title={p.building_name ?? "בניין"} value={ils(p.amount)} time={ago(p.created_at)}
                meta={p.title} />
            ))}
          </Rows>
        </Sec>
      )}

      <Sec title="כל הבדיקות" count={`${head.ok}/${data.tiles.length}`} hint="לחיצה על בדיקה פותחת מה היא בודקת." data={{ "data-money-checks": data.tiles.length }}>
        <Rows>
          {data.tiles.map((t) => {
            const fine = t.count === 0;
            const Icon = tileIcon(t.key);
            return (
              <Disclosure key={t.key} lead={<Icon size={24} />} title={t.title} value={t.count === null ? "—" : t.count}
                valueTone={fine ? "muted" : t.count === null ? "muted" : t.severity === "critical" ? "red" : undefined} data={{ "data-money-check": t.key }}>
                <p style={{ fontSize: "14px", lineHeight: 1.6, color: "var(--text-2)" }}>{t.hint}</p>
                {listEmpty[t.key] && EMPTY_LINE[t.key] && <p style={{ fontSize: "14px", lineHeight: 1.6, color: "var(--text-2)", marginTop: "4px" }}>{EMPTY_LINE[t.key]}</p>}
                {!fine && TILE_LINK[t.key] && (
                  <a href={TILE_LINK[t.key]} className="sec-link" style={{ marginTop: "4px" }}>לטיפול</a>
                )}
              </Disclosure>
            );
          })}
        </Rows>
      </Sec>

      <Sec title="ייבואי התאמה אחרונים של חברות ניהול" count={data.batches.length || null}>
        <Rows>
          {data.batches.length === 0
            ? <Quiet icon={null}>עוד לא יובא קובץ התאמה.</Quiet>
            : data.batches.map((b) => (
              <Row key={b.batch} title={b.company_name ?? "חברה"} value={ils(b.amount)} time={ago(b.at)} meta={`${b.rows} תשלומים, ${b.batch}`} />
            ))}
        </Rows>
      </Sec>
    </div>
  );
}

/** מה שרשימה ריקה אומרת (בתוך הבדיקה שלה, בשקט). */
const EMPTY_LINE: Record<string, string> = {
  webhook_review: "אין — כל ה-callbacks נסגרו אוטומטית.",
  billing_rejected: "אין — כל חיובי המנוי שהגיעו הוחלו.",
  disputes: "אין מחלוקות פתוחות.",
  stale_reports: "אין דיווחים תקועים.",
};
