// bloc INFRA-2 (panel 71, החלטה 1721): הלוח החי מושך כל דקה, לא כל 15 שניות.
//   • כל משיכה היא בקשה לפאנל ועוד בקשה ל-bloc (lib/blocRead); 15 שניות היו 8 הפעלות בדקה לכל לשונית גלויה.
//   • ה-cursor מחזיר את מה שקרה מאז, ולכן דקה מאחרת אירוע ולא מדלגת עליו; בקשה אחת עדיין נקטעת לפני הסבב הבא.
//   • הכותרת "חי, מתעדכן כל N שניות" נגזרת מאותו קבוע, ולכן אומרת את האמת.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { LIVE_POLL_MS } from "@/lib/liveEvents";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("the live board polls every minute", () => {
  it("one minute, through usePoll (only while the tab is visible)", () => {
    expect(LIVE_POLL_MS).toBe(60_000);
    const d = read("src/components/ui/LiveDashboard.tsx");
    expect(d).toContain("usePoll(poll, LIVE_POLL_MS);");
    expect(d).not.toMatch(/setInterval\(/);
  });

  it("a single request still gives up before the next round", () => {
    const d = read("src/components/ui/LiveDashboard.tsx");
    const m = d.match(/export const LIVE_FETCH_TIMEOUT_MS = ([0-9_]+);/);
    expect(m).not.toBeNull();
    expect(Number(m![1].replace(/_/g, ""))).toBeLessThan(LIVE_POLL_MS);
  });

  it("the header says the real pace: it is derived from the same constant", () => {
    const d = read("src/components/ui/LiveDashboard.tsx");
    expect(d).toContain("`חי, מתעדכן כל ${LIVE_POLL_MS / 1000} שניות`");
    expect(d).not.toContain("כל 15 שניות");
    expect(read("src/lib/liveEvents.ts")).not.toContain("מושך כל 15 שניות");
  });
});
