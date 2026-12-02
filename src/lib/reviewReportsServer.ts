// src/lib/reviewReportsServer.ts — bloc SUPPLIER-3: הקריאה של מסך הבקשות לבדיקת ביקורת (שרת בלבד) — דרך bloc החתום
// (/api/internal/review-reports), עם איש הצוות (actor) שבודקים שם שוב. לפני SQL 275 — "missing"; כשל — "error" עם המשפט שהצוות רואה
// (אף פעם לא "אין בקשות").
import { callBloc } from "@/lib/blocApi";
import { actorOf } from "@/lib/moneyActions";
import type { PanelAdmin } from "@/lib/auth";
import { parseRrList, rrFailure, rrListBody, type RrFilter, type RrItem } from "@/lib/reviewReports";

type Call = typeof callBloc;
const BAD_SHAPE = "התשובה מ-bloc לא בצורה המוכרת (ייתכן שהגרסה של bloc ישנה). נסו שוב אחרי הפריסה.";

export type RrQueueData =
  | { state: "ok"; items: RrItem[]; openTotal: number | null; truncated: boolean }
  | { state: "missing" }
  | { state: "error"; message: string };

export async function loadReviewReports(session: PanelAdmin, filter: RrFilter, call: Call = callBloc): Promise<RrQueueData> {
  const r = await call("/api/internal/review-reports", { actor: actorOf(session), ...rrListBody(filter) });
  if (!r.ok) {
    if (r.code === "sql_missing") return { state: "missing" };
    return { state: "error", message: rrFailure(r, "read").error };
  }
  const list = parseRrList(r.data);
  if (!list) return { state: "error", message: BAD_SHAPE };
  return { state: "ok", ...list };
}
