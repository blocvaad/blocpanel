"use client";
// חובות לפי בניין. "חוב" = מה ש-bloc יודע שלא שולם: ממתין לתשלום + דווח וממתין
// לאישור הוועד. גבייה דרך חברת ניהול (external_pending) מוצגת בנפרד — bloc לא
// יודע אם שולם עד שהחברה מייבאת התאמה, ולכן זה לא חוב.
// panel 66 (הבעלים 12/12: "מבנה חדש לגמרי"): הדופק אומר כמה חוב פתוח ואיפה; "גיל החוב" מחלק את הבניינים לפי החיוב הוותיק שלהם
// (עד חודש, חודש-חודשיים, חודשיים-שלושה, מעל שלושה), כדי לדעת למי להתקשר קודם; הבניינים כשורות עם פס החלק שלהם מהחוב,
// חיפוש ומיון (הגדול, הוותיק, השם). הגבייה החיצונית — בנפרד, כשורות.
import { useCallback, useEffect, useState } from "react";
import { Building2, Briefcase, RefreshCw, TrendingDown } from "@/components/icons";
import { Blank, Pulse, Quiet, Row, Rows, Sec, St, ils } from "@/components/ui/kit";
import { Seg, SearchField, type SegItem } from "@/components/ui/kitClient";
import { PageSkeleton } from "@/components/ui/Skeleton";
import { Banner, ghostBtn } from "@/components/ui/panelKit";
import { fetchWithTimeout } from "@/lib/clientFetch";
import { agingOf, AGING_LABEL, debtAging, type AgingBucket, type DebtRow } from "@/lib/debt";

type Sort = "amount" | "age" | "name";

export default function DebtPage() {
  const [data, setData] = useState<DebtRow[] | null>(null);
  const [partial, setPartial] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("amount");
  const [bucket, setBucket] = useState<AgingBucket | "all">("all");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const r = await fetchWithTimeout("/api/debt", { credentials: "include", cache: "no-store" });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setError(j.error ?? "החובות לא נטענו. נסו שוב.");
      else { setData(j.data ?? []); setPartial(!!j.partial); }
    } catch { setError("אין חיבור לשרת. בדקו את החיבור ונסו שוב."); }
    setLoading(false);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const now = Date.now();
  const rows = data ?? [];
  const debt = rows.filter((r) => r.open_count + r.approval_count > 0);
  const debtTotal = debt.reduce((s, r) => s + r.open_amount + r.approval_amount, 0);
  const debtCount = debt.reduce((s, r) => s + r.open_count + r.approval_count, 0);
  const approvalCount = rows.reduce((s, r) => s + r.approval_count, 0);
  const external = rows.filter((r) => r.external_count > 0);
  const externalTotal = external.reduce((s, r) => s + r.external_amount, 0);
  const maxDebt = Math.max(...debt.map((r) => r.open_amount + r.approval_amount), 1);
  const aging = debtAging(debt, now);

  const t = q.trim().toLowerCase();
  const shown = debt
    .filter((r) => (!t || r.building_name.toLowerCase().includes(t)) && (bucket === "all" || agingOf(r.oldest_open, now) === bucket))
    .sort((a, b) => sort === "name" ? a.building_name.localeCompare(b.building_name, "he")
      : sort === "age" ? (a.oldest_open ?? "9").localeCompare(b.oldest_open ?? "9")
      : (b.open_amount + b.approval_amount) - (a.open_amount + a.approval_amount));
  const SORTS: SegItem<Sort>[] = [{ key: "amount", label: "הכי גדול" }, { key: "age", label: "הכי ותיק" }, { key: "name", label: "לפי שם" }];

  if (!data && loading) return <PageSkeleton rows={6} />;

  return (
    <div className="stack" data-debt="">
      {error && (
        <Banner tone="error" action={<button type="button" style={ghostBtn} onClick={() => void load()}>נסו שוב</button>}>{error}</Banner>
      )}
      {data && (
        <Pulse kicker="חובות הדיירים, מה ש-bloc יודע שלא שולם"
          title={debtTotal > 0 ? `${ils(debtTotal)} חוב פתוח` : "אין חובות פתוחים"}
          sub={debtTotal > 0 ? `${debtCount.toLocaleString("he-IL")} חיובים ב-${debt.length.toLocaleString("he-IL")} בניינים. מחושב במסד, לכל הבניינים.` : "כל החיובים שבאחריות bloc שולמו או נסגרו."}
          data={{ "data-debt-pulse": "" }}
          facts={[
            { label: "חיובים פתוחים", value: debtCount.toLocaleString("he-IL") },
            { label: "דיווחים שממתינים לוועד", value: approvalCount.toLocaleString("he-IL"), tone: approvalCount > 0 ? "alert" : undefined },
            { label: "בגבייה חיצונית", value: ils(externalTotal) },
          ]}
          actions={<button type="button" className="pulse-btn" onClick={() => void load()} disabled={loading}><RefreshCw size={17} /> {loading ? "מרענן…" : "רענון"}</button>} />
      )}
      {partial && <Rows><Quiet bad>מיגרציה 125 עוד לא רצה, ולכן הסכומים מחושבים מ-1,000 חיובים לכל היותר ועשויים להיות חלקיים.</Quiet></Rows>}

      {data && debt.length > 0 && (
        <Sec title="גיל החוב" hint="הבניינים לפי החיוב הפתוח הוותיק שלהם. לחיצה מסננת את הרשימה.">
          <div className="aging">
            {(["fresh", "month", "two", "old"] as AgingBucket[]).map((b) => (
              <button key={b} type="button" className={bucket === b ? "aging-cell on" : "aging-cell"} onClick={() => setBucket(bucket === b ? "all" : b)}
                aria-pressed={bucket === b} data-debt-aging={b}>
                <span className="aging-label">{AGING_LABEL[b]}</span>
                <span className={b === "old" && aging[b].count > 0 ? "aging-num red" : "aging-num"}>{ils(aging[b].amount)}</span>
                <span className="aging-sub">{aging[b].count === 1 ? "בניין אחד" : `${aging[b].count} בניינים`}</span>
              </button>
            ))}
          </div>
          <div className="meter" style={{ height: "10px", marginTop: "12px" }} aria-hidden>
            {(["fresh", "month", "two", "old"] as AgingBucket[]).map((b) => (
              <i key={b} style={{ width: `${debtTotal ? (aging[b].amount / debtTotal) * 100 : 0}%`, background: AGING_COLOR[b] }} />
            ))}
          </div>
        </Sec>
      )}

      {data && (
        <Sec title="לפי בניין" count={shown.length || null}>
          {debt.length > 0 && (
            <div className="toolbar" style={{ marginBottom: "6px" }}>
              {debt.length > 5 && <SearchField value={q} onChange={setQ} placeholder="חיפוש בניין" label="חיפוש בניין" />}
              <Seg items={SORTS} value={sort} onChange={setSort} label="מיון" />
            </div>
          )}
          {debt.length === 0 ? (
            <Blank icon={<TrendingDown size={44} />} title="אין חובות פתוחים">כל החיובים שבאחריות bloc שולמו או נסגרו.</Blank>
          ) : shown.length === 0 ? (
            <Rows><Quiet icon={null}>אין בניינים בסינון הזה.</Quiet></Rows>
          ) : (
            <Rows>
              {shown.map((row) => {
                const total = row.open_amount + row.approval_amount;
                const b = agingOf(row.oldest_open, now);
                const days = row.oldest_open ? Math.floor((now - Date.parse(row.oldest_open)) / 86_400_000) : null;
                return (
                  <Row key={row.building_id} href={`/buildings/${row.building_id}`} lead={<Building2 size={28} />} title={row.building_name} wrap
                    meta={`${row.open_count} ממתינים לתשלום${row.approval_count > 0 ? `, ${row.approval_count} דווחו וממתינים לוועד` : ""}`}
                    value={ils(total)} valueTone="red"
                    tags={<>
                      {days !== null && <St tone={b === "old" || b === "two" ? "danger" : b === "month" ? "wait" : "muted"}>{`הוותיק: ${days} ימים`}</St>}
                      {debtTotal > 0 && <span className="st plain">{`${Math.round((total / debtTotal) * 100)}% מהחוב`}</span>}
                      <span className="meter" style={{ flexBasis: "100%", height: "6px", marginTop: "4px" }} aria-hidden>
                        <i style={{ width: `${(total / maxDebt) * 100}%`, background: AGING_COLOR[b ?? "fresh"] }} />
                      </span>
                    </>}
                    data={{ "data-debt-row": row.building_id }} />
                );
              })}
            </Rows>
          )}
        </Sec>
      )}

      {external.length > 0 && (
        <Sec title="גבייה דרך חברת ניהול" count={external.length} hint="לא חוב: החברה גובה בעצמה ומעדכנת ב-bloc בייבוא התאמה. ערך גבוה שלא מתעדכן, החברה לא מייבאת.">
          <Rows>
            {external.map((r) => (
              <Row key={r.building_id} href={`/buildings/${r.building_id}`} lead={<Briefcase size={26} />} title={r.building_name}
                meta={r.external_count === 1 ? "חיוב אחד בגבייה חיצונית" : `${r.external_count} חיובים בגבייה חיצונית`} value={ils(r.external_amount)} />
            ))}
          </Rows>
        </Sec>
      )}
    </div>
  );
}

const AGING_COLOR: Record<AgingBucket, string> = { fresh: "#D9C2FB", month: "#A66BF0", two: "#7605E9", old: "var(--red)" };
