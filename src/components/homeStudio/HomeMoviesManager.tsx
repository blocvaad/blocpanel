"use client";
// homeStudio/HomeMoviesManager — המסך "סרט הערב" (bloc HOME-12, החלטה 947): הסרט של כל יום במסך הבית של bloc.
//   • הימים לפי הסדר: מה שחזר מ-bloc (7 ימים אחורה עד 60 קדימה), ועוד כל יום בשבוע הקרוב שאין בו סרט ("אין סרט ליום הזה").
//   • טופס: יום, שם, שנה, סוג, למי מתאים, משפט שלנו, קישור לטריילר הרשמי ביוטיוב (המזהה מוצג לפני השליחה), מאיזו שנייה
//     מתחילה התצוגה בבית ואורך הטריילר. בלי תמונות: הכרטיס מצויר ב-bloc.
//   • צופה רואה בלי עריכה. קריאה שנכשלה — במשפט עם "נסו שוב", אף פעם לא "אין סרטים"; לפני SQL 278 — אומר את זה.
//   • תשובה לא ברורה לשמירה — רק רענון (bloc מחזיק סרט אחד ליום, אבל לא שולחים שוב בעיוורון).
import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, RefreshCw, Pencil, Trash2 } from "@/components/icons";
import { Section, Modal, Banner, Tag, ghostBtn, solidBtn, fieldLabel, inputStyle, textareaStyle } from "@/components/ui/panelKit";
import { readAdsAnswer, connectionFailure, type AdsResult } from "@/lib/adsUi";
import { addDaysKey, ilTodayKey } from "@/lib/broadcasts";
import {
  MOVIES_AUTO_TEXT, MOVIES_SQL_MISSING_TEXT, isMovieRecord, movieBodyOf, movieCurrentDay, movieDayLabel, movieDays, movieFormFrom, movieSavedWords, youtubeIdOf,
  type MovieForm, type MovieRecord,
} from "@/lib/homeMovies";

export type MoviesState = { phase: "loading" } | { phase: "failed"; error: string } | { phase: "missing" }
  | { phase: "ok"; movies: MovieRecord[]; canManage: boolean };

/** התשובה של GET /api/home-movies → המצב של המסך (לפני 278 — missing; צורה לא מוכרת — failed). */
export function moviesStateFrom(status: number, body: unknown): MoviesState {
  const j = body && typeof body === "object" ? body as Record<string, unknown> : null;
  if (status === 503 && j?.code === "sql_missing") return { phase: "missing" };
  if (status >= 400 || !j) return { phase: "failed", error: j && typeof j.error === "string" && j.error ? j.error : "הקריאה נכשלה. נסו שוב." };
  if (!Array.isArray(j.movies)) return { phase: "failed", error: "התשובה לא בצורה המוכרת. רעננו את הדף." };
  return { phase: "ok", movies: (j.movies as unknown[]).filter(isMovieRecord), canManage: j.canManage === true };
}

async function postMovie(body: Record<string, unknown>): Promise<AdsResult<{ movie?: unknown; created?: boolean }>> {
  try {
    const r = await fetch("/api/home-movies", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => null);
    return readAdsAnswer(r, j);
  } catch {
    return connectionFailure();
  }
}

const fmtStart = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const small: React.CSSProperties = { fontSize: "12.5px", color: "var(--text-3)", lineHeight: 1.5 };

export default function HomeMoviesManager() {
  const [state, setState] = useState<MoviesState>({ phase: "loading" });
  const [edit, setEdit] = useState<MovieForm | null>(null);
  const [del, setDel] = useState<MovieRecord | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const today = ilTodayKey();
  const current = movieCurrentDay(new Date(), ilTodayKey, addDaysKey);

  const load = useCallback(async () => {
    setState({ phase: "loading" });
    try {
      const r = await fetch("/api/home-movies", { credentials: "include", cache: "no-store" });
      const j = await r.json().catch(() => null);
      setState(moviesStateFrom(r.status, j));
    } catch {
      setState({ phase: "failed", error: "אין חיבור. בדקו את הרשת ונסו שוב." });
    }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const label = (day: string) => movieDayLabel(day, today, addDaysKey);

  return (
    <>
      <MoviesView state={state} today={today} current={current} note={note} onRefresh={() => void load()}
        onNew={(day) => { setNote(null); setEdit(movieFormFrom(null, day)); }}
        onEdit={(m) => { setNote(null); setEdit(movieFormFrom(m, m.show_on)); }}
        onDelete={(m) => { setNote(null); setDel(m); }} />
      {edit && (
        <MovieEditor form={edit} dayLabel={label} onClose={() => setEdit(null)}
          onSaved={(m) => { setEdit(null); setNote(movieSavedWords(m, today, addDaysKey)); void load(); }}
          onUnclear={() => { setEdit(null); void load(); }} />
      )}
      {del && (
        <DeleteMovie movie={del} dayLabel={label(del.show_on)} onClose={() => setDel(null)}
          onDone={(text) => { setDel(null); setNote(text); void load(); }} />
      )}
    </>
  );
}

/** המסך עצמו לפי המצב (בלי בקשות): הכותרת, "סרט חדש", הימים. */
export function MoviesView({ state, today, current, note, onRefresh, onNew, onEdit, onDelete }: {
  state: MoviesState; today: string; current: string; note: string | null
  onRefresh: () => void; onNew: (day: string) => void; onEdit: (m: MovieRecord) => void; onDelete: (m: MovieRecord) => void
}) {
  const days = useMemo(() => (state.phase === "ok" ? movieDays(state.movies, today, addDaysKey) : []), [state, today]);
  const label = (day: string) => movieDayLabel(day, today, addDaysKey);
  const firstEmpty = days.find((d) => !d.movie && d.day >= today)?.day ?? addDaysKey(today, 7);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px", maxWidth: "860px" }} data-movies-screen={state.phase}>
      <Section title="סרט הערב" hint="כל ערב ב-19:00 מתחלף בבית של bloc הסרט, עם הטריילר הרשמי מיוטיוב (הנגן של יוטיוב, בלי עוגיות). יום בלי סרט: בבית נשאר הסרט האחרון מ-7 הימים האחרונים, ואחרי זה הכרטיס לא מוצג.">
        <p style={small}>בוחרים רק טריילר רשמי, מערוץ של האולפן או המפיץ, שמאפשר הטמעה. בלי תמונות ובלי פוסטרים: הכרטיס מצויר ב-bloc.</p>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          {state.phase === "ok" && state.canManage && (
            <button type="button" style={solidBtn("var(--blue)")} onClick={() => onNew(firstEmpty)} data-movie-new={firstEmpty}>
              <Plus size={16} /> סרט חדש
            </button>
          )}
          <button type="button" style={ghostBtn} onClick={onRefresh} disabled={state.phase === "loading"} data-movies-refresh="">
            <RefreshCw size={15} /> רענון
          </button>
        </div>
        {note && <Banner tone="ok">{note}</Banner>}
        <p style={{ fontSize: "13px", color: "var(--text-2)", lineHeight: 1.6, margin: "8px 0 0" }} data-movies-auto="">{MOVIES_AUTO_TEXT}</p>
      </Section>

      {state.phase === "loading" && <p style={small} role="status">טוען את הסרטים…</p>}
      {state.phase === "missing" && <Banner tone="info">{MOVIES_SQL_MISSING_TEXT}</Banner>}
      {state.phase === "failed" && (
        <Banner tone="error" action={<button type="button" style={ghostBtn} onClick={onRefresh}>נסו שוב</button>}>{state.error}</Banner>
      )}

      {state.phase === "ok" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }} data-movies-list="">
          {days.map(({ day, movie }) => (
            <div key={day} className="card-sm" style={{ padding: "12px 14px", display: "flex", gap: "12px", alignItems: "flex-start", opacity: day < today ? 0.7 : 1 }}
              data-movie-day={day} data-movie-empty={movie ? undefined : ""}>
              <div style={{ minWidth: "92px", display: "flex", flexDirection: "column", gap: "4px" }}>
                <span style={{ fontSize: "14px", fontWeight: 700 }}>{label(day)}</span>
                {day === current && movie && <Tag tone="info">מוצג עכשיו</Tag>}
                {movie?.source === "auto" && <Tag tone="muted">נבחר אוטומטית</Tag>}
              </div>
              {movie ? (
                <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "4px" }}>
                  <span style={{ fontSize: "15px", fontWeight: 700 }}>{movie.title}{movie.year ? ` (${movie.year})` : ""}</span>
                  {(movie.genre || movie.ages) && <span style={{ fontSize: "13px", color: "var(--text-2)" }}>{[movie.genre, movie.ages].filter(Boolean).join(" · ")}</span>}
                  {movie.blurb && <span style={{ fontSize: "13.5px", color: "var(--text-2)", lineHeight: 1.6 }}>{movie.blurb}</span>}
                  <span style={small}>
                    טריילר: <a href={`https://www.youtube.com/watch?v=${movie.youtube_id}`} target="_blank" rel="noopener noreferrer" dir="ltr" style={{ color: "var(--blue)" }}>{movie.youtube_id}</a>
                    {` · בבית מתחיל ב-${fmtStart(movie.preview_start)}`}{movie.trailer_length ? ` · ${movie.trailer_length} דקות` : ""}
                  </span>
                </div>
              ) : (
                <span style={{ flex: 1, fontSize: "13.5px", color: "var(--text-3)" }}>אין סרט ליום הזה</span>
              )}
              {state.canManage && (
                <div style={{ display: "flex", gap: "6px" }}>
                  {movie ? (
                    <>
                      <button type="button" style={ghostBtn} aria-label={`עריכה: ${movie.title}`} onClick={() => onEdit(movie)} data-movie-edit={movie.id}><Pencil size={15} /></button>
                      <button type="button" style={ghostBtn} aria-label={`מחיקה: ${movie.title}`} onClick={() => onDelete(movie)} data-movie-delete={movie.id}><Trash2 size={15} /></button>
                    </>
                  ) : day >= today ? (
                    <button type="button" style={ghostBtn} onClick={() => onNew(day)} data-movie-add={day}><Plus size={15} /> סרט ליום הזה</button>
                  ) : null}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function MovieEditor({ form, dayLabel, onClose, onSaved, onUnclear }: {
  form: MovieForm; dayLabel: (day: string) => string; onClose: () => void; onSaved: (m: MovieRecord) => void; onUnclear: () => void
}) {
  const [f, setF] = useState<MovieForm>(form);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; field: string | null; unclear?: boolean } | null>(null);
  const set = (k: keyof MovieForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const yt = f.youtube.trim() ? youtubeIdOf(f.youtube) : null;
  const bad = (k: keyof MovieForm): React.CSSProperties => (error?.field === k ? { borderColor: "var(--red)" } : {});

  async function save() {
    const b = movieBodyOf(f);
    if (!b.ok) { setError({ text: b.text, field: b.field }); return; }
    setBusy(true); setError(null);
    const r = await postMovie(b.body);
    setBusy(false);
    if (r.ok) {
      const m = isMovieRecord(r.data.movie) ? r.data.movie : null;
      if (m) { onSaved(m); return; }
      setError({ text: "התשובה לא ברורה, וייתכן שהסרט נשמר. רעננו את הדף לפני שמנסים שוב.", field: null, unclear: true });
      return;
    }
    const field = r.code === "day_taken" ? "show_on" : r.code === "youtube_invalid" ? "youtube" : null;
    setError({ text: r.error, field, unclear: r.unclear });
  }

  return (
    <Modal title={f.id ? "עריכת הסרט" : "סרט חדש"} onClose={onClose} busy={busy} width={560}>
      <fieldset disabled={busy || !!error?.unclear} style={{ border: "none", padding: 0, margin: 0, minWidth: 0, display: "flex", flexDirection: "column", gap: "14px" }} data-movie-form="">
        <label style={fieldLabel}>היום שבו הסרט מוצג
          <input type="date" value={f.show_on} onChange={set("show_on")} style={{ ...inputStyle, ...bad("show_on") }} data-movie-field="show_on" />
          {/^\d{4}-\d{2}-\d{2}$/.test(f.show_on) && <span style={small}>{dayLabel(f.show_on)}, מ-19:00 בבית</span>}
        </label>
        <label style={fieldLabel}>שם הסרט
          <input value={f.title} onChange={set("title")} maxLength={80} style={{ ...inputStyle, ...bad("title") }} data-movie-field="title" />
        </label>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "12px" }}>
          <label style={fieldLabel}>שנה
            <input value={f.year} onChange={set("year")} inputMode="numeric" maxLength={4} dir="ltr" style={{ ...inputStyle, ...bad("year") }} data-movie-field="year" />
          </label>
          <label style={fieldLabel}>סוג (למשל: קומדיה)
            <input value={f.genre} onChange={set("genre")} maxLength={30} style={{ ...inputStyle, ...bad("genre") }} data-movie-field="genre" />
          </label>
          <label style={fieldLabel}>למי מתאים (למשל: לכל המשפחה)
            <input value={f.ages} onChange={set("ages")} maxLength={30} style={{ ...inputStyle, ...bad("ages") }} data-movie-field="ages" />
          </label>
        </div>
        <label style={fieldLabel}>משפט שלנו על הסרט
          <textarea value={f.blurb} onChange={set("blurb")} maxLength={240} style={{ ...textareaStyle, ...bad("blurb") }} data-movie-field="blurb" />
          <span style={small}>{f.blurb.length}/240. בלי ספוילרים, בלי ציטוט מביקורות.</span>
        </label>
        <label style={fieldLabel}>קישור לטריילר הרשמי ביוטיוב
          <input value={f.youtube} onChange={set("youtube")} dir="ltr" placeholder="https://www.youtube.com/watch?v=…" style={{ ...inputStyle, ...bad("youtube") }} data-movie-field="youtube" />
          {f.youtube.trim() !== "" && (yt
            ? <span style={small} data-movie-yt={yt}>זוהה: <a href={`https://www.youtube.com/watch?v=${yt}`} target="_blank" rel="noopener noreferrer" dir="ltr" style={{ color: "var(--blue)" }}>{yt}</a>. פתחו ובדקו שזה הטריילר הרשמי.</span>
            : <span style={{ ...small, color: "var(--red)" }} data-movie-yt="">הקישור לא מזוהה כסרטון ביוטיוב.</span>)}
        </label>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "12px" }}>
          <label style={fieldLabel}>בבית מתחיל מהשנייה
            <input value={f.preview_start} onChange={set("preview_start")} inputMode="numeric" dir="ltr" style={{ ...inputStyle, ...bad("preview_start") }} data-movie-field="preview_start" />
            <span style={small}>8 שניות בלי קול. דלגו על הלוגו של האולפן.</span>
          </label>
          <label style={fieldLabel}>אורך הטריילר (למשל 2:31)
            <input value={f.trailer_length} onChange={set("trailer_length")} dir="ltr" style={{ ...inputStyle, ...bad("trailer_length") }} data-movie-field="trailer_length" />
          </label>
        </div>
      </fieldset>
      {error && (
        <div style={{ marginTop: "12px" }}>
          <Banner tone="error" action={error.unclear ? <button type="button" style={ghostBtn} onClick={onUnclear}>רענון</button> : undefined}>{error.text}</Banner>
        </div>
      )}
      <div style={{ display: "flex", gap: "8px", marginTop: "16px", flexWrap: "wrap" }}>
        <button type="button" onClick={() => void save()} disabled={busy || !!error?.unclear} style={solidBtn("var(--blue)")} data-movie-save="">{busy ? "שומר…" : "שמירה"}</button>
        <button type="button" onClick={onClose} disabled={busy} style={ghostBtn}>ביטול</button>
      </div>
    </Modal>
  );
}

export function DeleteMovie({ movie, dayLabel, onClose, onDone }: { movie: MovieRecord; dayLabel: string; onClose: () => void; onDone: (text: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function go() {
    setBusy(true); setError(null);
    const r = await postMovie({ action: "delete", id: movie.id });
    setBusy(false);
    if (r.ok) { onDone(`"${movie.title}" (${dayLabel}) נמחק.`); return; }
    setError(r.error);
  }
  return (
    <Modal title="למחוק את הסרט?" onClose={onClose} busy={busy}>
      <p style={{ fontSize: "14px", color: "var(--text-2)", lineHeight: 1.6 }}>
        &quot;{movie.title}&quot; ({dayLabel}) יירד מהבית מיד, וגם &quot;אהבתי&quot; של השכנים עליו יימחקו.
      </p>
      {error && <div style={{ marginTop: "12px" }}><Banner tone="error">{error}</Banner></div>}
      <div style={{ display: "flex", gap: "8px", marginTop: "16px" }}>
        <button type="button" onClick={() => void go()} disabled={busy} style={solidBtn("var(--red)")} data-movie-confirm-delete="">{busy ? "מוחק…" : "מחיקה"}</button>
        <button type="button" onClick={onClose} disabled={busy} style={ghostBtn}>ביטול</button>
      </div>
    </Modal>
  );
}
