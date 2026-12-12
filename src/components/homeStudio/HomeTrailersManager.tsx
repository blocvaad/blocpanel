"use client";
// homeStudio/HomeTrailersManager — "טריילרים למדף" (bloc HOME-14, החלטה 980; SQL 280), מתחת ל"סרט הערב":
//   • כל הסרטים ברשימה של bloc, בקבוצות של המדף (חדשים ובקרוב, להיטים, ישראלי, קלאסיקות, משפחה), ולכל אחד מה נמצא: בערוץ הרשמי,
//     ב-YouTube API, של הצוות, ירד מיוטיוב, עוד לא נמצא, או אין ערוץ רשמי (להדביק כאן).
//   • מנהל ומעלה: "להדביק טריילר" (קישור ואורך; המזהה מוצג לפני השליחה) ו"להוריד". צופה רואה בלי עריכה.
//   • קריאה שנכשלה — במשפט עם "נסו שוב", אף פעם לא "אין סרטים"; לפני SQL 280 — אומר את זה. בלי תמונות.
//   • panel 49 (bloc HOME-15, החלטה 998): "חיפוש עכשיו" (מנהל ומעלה) — bloc מריץ מיד את החיפוש של הקרון (עד דקה), ואז המסך אומר
//     כמה נמצאו (ומה חסר בלי מפתח של YouTube) ומרענן את הרשימה.
import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw, Pencil, Trash2, Search } from "@/components/icons";
import { Section, Modal, Banner, Tag, ghostBtn, solidBtn, fieldLabel, inputStyle } from "@/components/ui/panelKit";
import { readAdsAnswer, connectionFailure, type AdsResult } from "@/lib/adsUi";
import { youtubeIdOf } from "@/lib/homeMovies";
import {
  TRAILERS_SQL_MISSING_TEXT, TRAILERS_TEXT, TRAILER_GROUP_LABEL, TRAILER_GROUP_ORDER, foundText, isFoundStats, isTrailerMovie, trailerBodyOf, trailerStateOf,
  type TrailerMovie,
} from "@/lib/homeTrailers";

export type TrailersState = { phase: "loading" } | { phase: "failed"; error: string } | { phase: "missing" }
  | { phase: "ok"; movies: TrailerMovie[]; canManage: boolean };

/** התשובה של GET /api/home-trailers → המצב של המסך (לפני 280 — missing; צורה לא מוכרת — failed). */
export function trailersStateFrom(status: number, body: unknown): TrailersState {
  const j = body && typeof body === "object" ? body as Record<string, unknown> : null;
  if (status === 503 && j?.code === "sql_missing") return { phase: "missing" };
  if (status >= 400 || !j) return { phase: "failed", error: j && typeof j.error === "string" && j.error ? j.error : "הקריאה נכשלה. נסו שוב." };
  if (!Array.isArray(j.movies)) return { phase: "failed", error: "התשובה לא בצורה המוכרת. רעננו את הדף." };
  return { phase: "ok", movies: (j.movies as unknown[]).filter(isTrailerMovie), canManage: j.canManage === true };
}

async function postTrailer(body: Record<string, unknown>): Promise<AdsResult<{ trailer?: unknown; found?: unknown; key?: unknown }>> {
  try {
    const r = await fetch("/api/home-trailers", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => null);
    return readAdsAnswer(r, j);
  } catch {
    return connectionFailure();
  }
}

const small: React.CSSProperties = { fontSize: "12.5px", color: "var(--text-3)", lineHeight: 1.5 };
const TONE = { ok: "ok", warn: "wait", muted: "muted" } as const;

export default function HomeTrailersManager() {
  const [state, setState] = useState<TrailersState>({ phase: "loading" });
  const [edit, setEdit] = useState<TrailerMovie | null>(null);
  const [clear, setClear] = useState<TrailerMovie | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [finding, setFinding] = useState(false);
  const [findError, setFindError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setState({ phase: "loading" });
    try {
      const r = await fetch("/api/home-trailers", { credentials: "include", cache: "no-store" });
      const j = await r.json().catch(() => null);
      setState(trailersStateFrom(r.status, j));
    } catch {
      setState({ phase: "failed", error: "אין חיבור. בדקו את הרשת ונסו שוב." });
    }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const find = async () => {
    setNote(null); setFindError(null); setFinding(true);
    const r = await postTrailer({ action: "find_trailers" });
    setFinding(false);
    if (!r.ok) { setFindError(r.error); return; }
    setNote(isFoundStats(r.data.found) ? foundText(r.data.found, r.data.key === true) : "החיפוש הסתיים. רעננו את הדף כדי לראות מה נמצא.");
    void load();
  };
  return (
    <>
      <TrailersView state={state} note={note} onRefresh={() => void load()} finding={finding} findError={findError} onFind={() => void find()}
        onEdit={(m) => { setNote(null); setEdit(m); }} onClear={(m) => { setNote(null); setClear(m); }} />
      {edit && (
        <TrailerEditor movie={edit} onClose={() => setEdit(null)}
          onSaved={() => { setEdit(null); setNote(`נשמר. הטריילר של "${edit.title}" עולה במדף של bloc.`); void load(); }}
          onUnclear={() => { setEdit(null); void load(); }} />
      )}
      {clear && (
        <ClearTrailer movie={clear} onClose={() => setClear(null)}
          onDone={() => { setClear(null); setNote(`הטריילר של "${clear.title}" ירד מהמדף.`); void load(); }} />
      )}
    </>
  );
}

/** המסך עצמו לפי המצב (בלי בקשות). */
export function TrailersView({ state, note, onRefresh, onEdit, onClear, finding = false, findError = null, onFind }: {
  state: TrailersState; note: string | null; onRefresh: () => void; onEdit: (m: TrailerMovie) => void; onClear: (m: TrailerMovie) => void;
  finding?: boolean; findError?: string | null; onFind?: () => void
}) {
  const groups = useMemo(() => (state.phase === "ok"
    ? TRAILER_GROUP_ORDER.map((g) => ({ g, movies: state.movies.filter((m) => m.group === g) })).filter((x) => x.movies.length > 0)
    : []), [state]);
  const counts = state.phase === "ok"
    ? { all: state.movies.length, ready: state.movies.filter((m) => m.trailer?.state === "ok").length }
    : null;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px", maxWidth: "860px", marginTop: "24px" }} data-trailers-screen={state.phase}>
      <Section title={'טריילרים למדף "סרטים מומלצים"'} hint="המדף בבית של bloc מציג עד 10 סרטים, והטריילר מתנגן בתוך האפליקציה. סרט בלי טריילר מוצג עם ההמלצה בלבד.">
        <p style={{ fontSize: "13px", color: "var(--text-2)", lineHeight: 1.6, margin: 0 }} data-trailers-auto="">{TRAILERS_TEXT}</p>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
          <button type="button" style={ghostBtn} onClick={onRefresh} disabled={state.phase === "loading" || finding} data-trailers-refresh="">
            <RefreshCw size={15} /> רענון
          </button>
          {state.phase === "ok" && state.canManage && onFind && (
            <button type="button" style={solidBtn("var(--blue)")} onClick={onFind} disabled={finding} aria-busy={finding} data-trailers-find={finding ? "busy" : ""}>
              <Search size={15} /> {finding ? "מחפש… (עד דקה)" : "חיפוש עכשיו"}
            </button>
          )}
          {counts && <span style={small} data-trailers-count={`${counts.ready}/${counts.all}`}>יש טריילר ל-{counts.ready} מתוך {counts.all} סרטים.</span>}
        </div>
        {note && <Banner tone="ok">{note}</Banner>}
        {findError && <Banner tone="error">{findError}</Banner>}
      </Section>

      {state.phase === "loading" && <p style={small} role="status">טוען את הטריילרים…</p>}
      {state.phase === "missing" && <Banner tone="info">{TRAILERS_SQL_MISSING_TEXT}</Banner>}
      {state.phase === "failed" && (
        <Banner tone="error" action={<button type="button" style={ghostBtn} onClick={onRefresh}>נסו שוב</button>}>{state.error}</Banner>
      )}

      {groups.map(({ g, movies }) => (
        <div key={g} style={{ display: "flex", flexDirection: "column", gap: "8px" }} data-trailers-group={g}>
          <h3 style={{ fontSize: "14.5px", fontWeight: 700, margin: "4px 0 0" }}>{TRAILER_GROUP_LABEL[g]}</h3>
          {movies.map((m) => {
            const st = trailerStateOf(m);
            return (
              <div key={m.key} className="card-sm" style={{ padding: "10px 14px", display: "flex", gap: "12px", alignItems: "center", flexWrap: "wrap" }} data-trailer-row={m.key}>
                <div style={{ flex: 1, minWidth: "180px", display: "flex", flexDirection: "column", gap: "3px" }}>
                  <span style={{ fontSize: "14.5px", fontWeight: 700 }}>{m.title} ({m.year})</span>
                  {m.trailer && (
                    <span style={small}>
                      <a href={`https://www.youtube.com/watch?v=${m.trailer.youtube_id}`} target="_blank" rel="noopener noreferrer" dir="ltr" style={{ color: "var(--blue)" }}>{m.trailer.youtube_id}</a>
                      {m.trailer.length ? ` · ${m.trailer.length} דקות` : ""}
                    </span>
                  )}
                </div>
                <span data-trailer-state={st.tone}><Tag tone={TONE[st.tone]}>{st.text}</Tag></span>
                {state.phase === "ok" && state.canManage && (
                  <div style={{ display: "flex", gap: "6px" }}>
                    <button type="button" style={ghostBtn} onClick={() => onEdit(m)} aria-label={`להדביק טריילר: ${m.title}`} data-trailer-edit={m.key}>
                      <Pencil size={15} /> {m.trailer ? "להחליף" : "להדביק טריילר"}
                    </button>
                    {m.trailer && (
                      <button type="button" style={ghostBtn} onClick={() => onClear(m)} aria-label={`להוריד את הטריילר: ${m.title}`} data-trailer-clear={m.key}><Trash2 size={15} /></button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

export function TrailerEditor({ movie, onClose, onSaved, onUnclear }: { movie: TrailerMovie; onClose: () => void; onSaved: () => void; onUnclear: () => void }) {
  const [youtube, setYoutube] = useState(movie.trailer?.source === "panel" ? movie.trailer.youtube_id : "");
  const [length, setLength] = useState(movie.trailer?.length ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; field: string | null; unclear?: boolean } | null>(null);
  const yt = youtube.trim() ? youtubeIdOf(youtube) : null;
  async function save() {
    const b = trailerBodyOf(movie.key, youtube, length);
    if (!b.ok) { setError({ text: b.text, field: b.field }); return; }
    setBusy(true); setError(null);
    const r = await postTrailer(b.body);
    setBusy(false);
    if (r.ok) { onSaved(); return; }
    setError({ text: r.error, field: r.code === "youtube_invalid" ? "youtube" : null, unclear: r.unclear });
  }
  const bad = (k: string): React.CSSProperties => (error?.field === k ? { borderColor: "var(--red)" } : {});
  return (
    <Modal title={`טריילר: ${movie.title}`} onClose={onClose} busy={busy} width={520}>
      <fieldset disabled={busy || !!error?.unclear} style={{ border: "none", padding: 0, margin: 0, minWidth: 0, display: "flex", flexDirection: "column", gap: "14px" }} data-trailer-form="">
        <label style={fieldLabel}>קישור לטריילר הרשמי ביוטיוב
          <input value={youtube} onChange={(e) => setYoutube(e.target.value)} dir="ltr" placeholder="https://www.youtube.com/watch?v=…" style={{ ...inputStyle, ...bad("youtube") }} data-trailer-field="youtube" />
          {youtube.trim() !== "" && (yt
            ? <span style={small} data-trailer-yt={yt}>זוהה: <a href={`https://www.youtube.com/watch?v=${yt}`} target="_blank" rel="noopener noreferrer" dir="ltr" style={{ color: "var(--blue)" }}>{yt}</a>. פתחו ובדקו שזה הטריילר הרשמי, ושמותר להטמיע אותו.</span>
            : <span style={{ ...small, color: "var(--red)" }} data-trailer-yt="">הקישור לא מזוהה כסרטון ביוטיוב.</span>)}
        </label>
        <label style={fieldLabel}>אורך הטריילר (לא חובה, למשל 2:31)
          <input value={length} onChange={(e) => setLength(e.target.value)} dir="ltr" style={{ ...inputStyle, ...bad("length") }} data-trailer-field="length" />
        </label>
        <p style={small}>טריילר שהצוות שומר כאן נשאר במדף: הקרון של bloc לא מחליף אותו, ורק בודק כל יום שהסרטון עוד קיים.</p>
      </fieldset>
      {error && (
        <div style={{ marginTop: "12px" }}>
          <Banner tone="error" action={error.unclear ? <button type="button" style={ghostBtn} onClick={onUnclear}>רענון</button> : undefined}>{error.text}</Banner>
        </div>
      )}
      <div style={{ display: "flex", gap: "8px", marginTop: "16px", flexWrap: "wrap" }}>
        <button type="button" onClick={() => void save()} disabled={busy || !!error?.unclear} style={solidBtn("var(--blue)")} data-trailer-save="">{busy ? "שומר…" : "שמירה"}</button>
        <button type="button" onClick={onClose} disabled={busy} style={ghostBtn}>ביטול</button>
      </div>
    </Modal>
  );
}

export function ClearTrailer({ movie, onClose, onDone }: { movie: TrailerMovie; onClose: () => void; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function go() {
    setBusy(true); setError(null);
    const r = await postTrailer({ action: "clear_trailer", key: movie.key });
    setBusy(false);
    if (r.ok) { onDone(); return; }
    setError(r.error);
  }
  return (
    <Modal title="להוריד את הטריילר?" onClose={onClose} busy={busy}>
      <p style={{ fontSize: "14px", color: "var(--text-2)", lineHeight: 1.6 }}>
        הטריילר של &quot;{movie.title}&quot; יירד מהמדף בבית של bloc. {movie.official ? "הקרון עשוי למצוא שוב טריילר בערוץ הרשמי." : "לסרט הזה אין ערוץ רשמי, ולכן הוא יישאר בלי טריילר עד שתדביקו אחר."}
      </p>
      {error && <div style={{ marginTop: "12px" }}><Banner tone="error">{error}</Banner></div>}
      <div style={{ display: "flex", gap: "8px", marginTop: "16px" }}>
        <button type="button" onClick={() => void go()} disabled={busy} style={solidBtn("var(--red)")} data-trailer-confirm-clear="">{busy ? "מוריד…" : "להוריד"}</button>
        <button type="button" onClick={onClose} disabled={busy} style={ghostBtn}>ביטול</button>
      </div>
    </Modal>
  );
}
