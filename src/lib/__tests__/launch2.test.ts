// bloc LAUNCH-2 (שלב 11, החלטות 774–776): לוח "בניינים חדשים" ותיבת המשוב — התוויות, הסינון, הסיכום והסכמה.
import { describe, it, expect } from "vitest";
import {
  activityLine, checkoutLabel, dayLabel, FAILED_LABEL, progressMissingLabel, progressPct, trialLabel, STATE_LABEL, STATE_FILTERS,
} from "../newBuildings";
import {
  applyFilter, FACES, FEEDBACK_COLS, FEEDBACK_FILTERS, FEEDBACK_LIST_LIMIT, FEEDBACK_LIST_MAX, STAFF_NOTE_MAX, face, feedbackActionSchema,
  matchesFilter, parseFilter, parseSize, summaryFromCounts, type FeedbackRow,
} from "../feedback";

describe("new buildings — labels", () => {
  it("the day and the progress percent; the activity line — the last one, or how long it is open when there was none", () => {
    expect(dayLabel(12)).toBe("יום 12 מתוך 30");
    const NOWB = Date.parse("2026-11-29T10:00:00Z");
    const a = { lastActivity: null, activityFailed: false, progressSkipped: false, quietDays: 0 as number | null };
    expect(activityLine({ ...a, lastActivity: "2026-11-29T07:00:00Z" }, NOWB)).toBe("פעילות אחרונה לפני 3 שעות");
    // review #6: no activity at all is not "activity today"
    expect(activityLine(a, NOWB)).toBe("עוד אין פעילות · נפתח היום");
    expect(activityLine({ ...a, quietDays: 1 }, NOWB)).toBe("עוד אין פעילות · נפתח אתמול");
    expect(activityLine({ ...a, quietDays: 9 }, NOWB)).toBe("עוד אין פעילות · נפתח לפני 9 ימים");
    // review #10: failed / skipped are said, never "quiet"
    expect(activityLine({ ...a, activityFailed: true, quietDays: null }, NOWB)).toBe("פעילות: לא נטען");
    // a failed read is never "no activity", even if a number of days came with it
    expect(activityLine({ ...a, activityFailed: true, quietDays: 3 }, NOWB)).toBe("פעילות: לא נטען");
    expect(activityLine({ ...a, progressSkipped: true, quietDays: null }, NOWB)).toBe("פעילות: לא נבדקה (מעבר ל-40)");
    expect(activityLine({ ...a, quietDays: null }, NOWB)).toBe("פעילות: לא נטען");
    expect(progressMissingLabel(true)).toContain("לא נבדקה");
    expect(progressMissingLabel(false)).toBe("ההתקדמות לא נטענה");
    expect(FAILED_LABEL.activity).toBe("הפעילות האחרונה");
    expect(progressPct({ done: 3, total: 10 })).toBe(30);
    expect(progressPct({ done: 2, total: 3 })).toBe(67);
    expect(progressPct(null)).toBeNull();
    expect(progressPct({ done: 0, total: 0 })).toBeNull();
  });
  it("a trial / no-charge ending: today, tomorrow, in N days", () => {
    const t = { id: "b", name: "x", city: null, endsAt: "2026-12-01T00:00:00Z", plan: "Pro", kind: "trial" as const, managed: false };
    expect(trialLabel({ ...t, daysLeft: 0 })).toBe("ניסיון Pro · נגמר היום");
    expect(trialLabel({ ...t, daysLeft: 1 })).toBe("ניסיון Pro · נגמר מחר");
    expect(trialLabel({ ...t, daysLeft: 6, kind: "comp" })).toBe("בלי חיוב Pro · נגמר בעוד 6 ימים");
  });
  it("the checkout line names the launch period; unknown is said", () => {
    expect(checkoutLabel("launch")).toBe("תקופת ההשקה: התשלום על מנויים עוד לא נפתח, ולכן אין ניסיון שנגמר.");
    // review #7: during the launch the list can still hold what staff set by hand with an end date — not "no trial ends"
    expect(checkoutLabel("launch", 2)).toBe("תקופת ההשקה: התשלום על מנויים עוד לא נפתח. ברשימה — מה שהוגדר ידנית עם תאריך סיום.");
    expect(checkoutLabel(null)).toBe("מצב התשלום לא נטען.");
    expect(checkoutLabel("open")).toBe("התשלום על מנויים פתוח.");
  });
  it("every state has a label, and every filter but 'all' is a state", () => {
    for (const f of STATE_FILTERS) if (f.key !== "all") expect(STATE_LABEL[f.key]).toBeTruthy();
    expect(STATE_FILTERS[0].key).toBe("all");
    // review #17: the steps are done, the month is not over
    expect(STATE_LABEL.done).toBe("השלים את הצעדים");
    expect(STATE_FILTERS.find((f) => f.key === "done")!.label).toBe("השלימו");
  });
});

const row = (o: Partial<FeedbackRow> = {}): FeedbackRow => ({
  id: "11111111-1111-4111-8111-111111111111", building_id: null, role: "tenant", rating: 4, message: null, app_version: "1.0.0",
  status: "new", staff_note: null, handled_at: null, handled_by_email: null, created_at: "2026-11-28T10:00:00Z", ...o,
});
const NOW = Date.parse("2026-11-29T10:00:00Z");

describe("feedback — what the panel reads", () => {
  it("never who sent it", () => {
    expect(FEEDBACK_COLS).not.toMatch(/user_id/);
    expect(FEEDBACK_COLS.split(",").map((c) => c.trim())).toEqual(["id", "building_id", "role", "rating", "message", "app_version", "status", "staff_note", "handled_at", "handled_by_email", "created_at"]);
  });
  it("the faces are the app's five", () => {
    expect(Object.values(FACES).map((f) => f.label)).toEqual(["גרוע", "לא טוב", "בסדר", "טוב", "מעולה"]);
    expect(face(5)).toEqual({ emoji: "😄", label: "מעולה" });
    expect(face(null)).toBeNull();
    expect(face(0)).toBeNull();
  });
});

/** מסנן זיכרון באותו ממשק כמו panel-db — כדי להצמיד את המשמעות של applyFilter במסד למשמעות של matchesFilter. */
function memQuery(all: FeedbackRow[]) {
  const preds: Array<(r: FeedbackRow) => boolean> = [];
  const q = {
    eq(c: string, v: unknown) { preds.push((r) => (r as any)[c] === v); return q; },
    neq(c: string, v: unknown) { preds.push((r) => (r as any)[c] !== null && (r as any)[c] !== v); return q; },
    lte(c: string, v: unknown) { preds.push((r) => (r as any)[c] !== null && (r as any)[c] <= (v as number)); return q; },
    not(c: string, op: string, v: unknown) { if (op !== "is" || v !== null) throw new Error("unexpected"); preds.push((r) => (r as any)[c] !== null); return q; },
    run: () => all.filter((r) => preds.every((p) => p(r))).map((r) => r.id),
  };
  return q;
}

describe("feedback — the views", () => {
  it("open = not done; low = 1–2; words = has a message", () => {
    expect(matchesFilter(row({ status: "read" }), "open")).toBe(true);
    expect(matchesFilter(row({ status: "done" }), "open")).toBe(false);
    expect(matchesFilter(row({ rating: 2 }), "low")).toBe(true);
    expect(matchesFilter(row({ rating: 3 }), "low")).toBe(false);
    expect(matchesFilter(row({ rating: null }), "low")).toBe(false);
    expect(matchesFilter(row({ message: "x" }), "words")).toBe(true);
    expect(matchesFilter(row({ message: null }), "words")).toBe(false);
    expect(matchesFilter(row({ status: "done" }), "all")).toBe(true);
    expect(FEEDBACK_FILTERS.map((f) => f.key)).toEqual(["open", "new", "low", "words", "done", "all"]);
  });
  it("review #4: every view filtered in the DB means exactly what it means on a row", () => {
    const rows = [
      row({ id: "a", status: "new", rating: 1, message: "x" }), row({ id: "b", status: "read", rating: 2, message: null }),
      row({ id: "c", status: "done", rating: 5, message: "y" }), row({ id: "d", status: "new", rating: null, message: "z" }),
      row({ id: "e", status: "read", rating: 3, message: null }), row({ id: "f", status: "done", rating: 2, message: null }),
    ];
    for (const f of FEEDBACK_FILTERS) {
      expect(applyFilter(memQuery(rows), f.key).run()).toEqual(rows.filter((r) => matchesFilter(r, f.key)).map((r) => r.id));
    }
  });
  it("the view and the size from the address: unknown — open; size in steps of 300, up to 900", () => {
    expect(parseFilter("low")).toBe("low");
    for (const v of [null, "", "read", "DROP", "constructor"]) expect(parseFilter(v)).toBe("open");
    expect(parseSize(null)).toBe(FEEDBACK_LIST_LIMIT);
    expect(parseSize("abc")).toBe(300);
    expect(parseSize("-5")).toBe(300);
    expect(parseSize("301")).toBe(600);
    expect(parseSize("600")).toBe(600);
    expect(parseSize("5000")).toBe(FEEDBACK_LIST_MAX);
    expect(parseSize("Infinity")).toBe(300);
  });
});

describe("summaryFromCounts (30 days, exact)", () => {
  it("count, average to one decimal (only who rated), the distribution and the words", () => {
    expect(summaryFromCounts(30, 4, [0, 1, 0, 1, 1], 3)).toEqual({ days: 30, count: 4, avg: 3.7, dist: [0, 1, 0, 1, 1], words: 3 });
    expect(summaryFromCounts(30, 1200, [100, 100, 200, 300, 300], 650).avg).toBe(3.6);
  });
  it("nothing rated — avg null (not 0)", () => {
    expect(summaryFromCounts(30, 1, [0, 0, 0, 0, 0], 1).avg).toBeNull();
    expect(summaryFromCounts(30, 0, [0, 0, 0, 0, 0], 0)).toEqual({ days: 30, count: 0, avg: null, dist: [0, 0, 0, 0, 0], words: 0 });
  });
});

describe("feedbackActionSchema", () => {
  const ID = "11111111-1111-4111-8111-111111111111";
  it("status new / read / done; a note up to 500 (trimmed)", () => {
    expect(feedbackActionSchema.safeParse({ action: "status", id: ID, status: "done" }).success).toBe(true);
    expect(feedbackActionSchema.safeParse({ action: "status", id: ID, status: "closed" }).success).toBe(false);
    expect(feedbackActionSchema.safeParse({ action: "note", id: ID, note: "x".repeat(STAFF_NOTE_MAX) }).success).toBe(true);
    expect(feedbackActionSchema.safeParse({ action: "note", id: ID, note: "x".repeat(STAFF_NOTE_MAX + 1) }).success).toBe(false);
    const r = feedbackActionSchema.safeParse({ action: "note", id: ID, note: "  טופל בעדכון  " });
    expect(r.success && r.data.action === "note" && r.data.note).toBe("טופל בעדכון");
  });
  it("a bad id, an unknown action, or no body — refused", () => {
    expect(feedbackActionSchema.safeParse({ action: "status", id: "x", status: "done" }).success).toBe(false);
    expect(feedbackActionSchema.safeParse({ action: "delete", id: ID }).success).toBe(false);
    expect(feedbackActionSchema.safeParse(null).success).toBe(false);
  });
});
