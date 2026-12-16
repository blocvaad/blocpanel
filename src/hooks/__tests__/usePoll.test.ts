// bloc INFRA-1 (panel 70, החלטה 1718): המשיכה התקופתית של הפאנל (hooks/usePoll), עכשיו גם של מרכז התפעול (OpsBoard).
//   • נטען מיד, ואחר כך כל intervalMs, רק כשהלשונית גלויה.
//   • לשונית ברקע: אין משיכות. חזרה אליה: משיכה מיד, והמרווח מתחיל מחדש.
//   • enabled=false, כלום; פירוק, אין עוד משיכות ואין מאזין.
// סביבת node: React מוחלף ב-useRef / useEffect פשוטים (ה-effect נשמר ומורץ כאן), ו-document מדומה עם visibilitychange.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const effects: Array<() => void | (() => void)> = [];
vi.mock("react", () => ({
  useRef: <T,>(v: T) => ({ current: v }),
  useEffect: (fn: () => void | (() => void)) => { effects.push(fn); },
}));

import { usePoll } from "../usePoll";

type Listener = () => void;
let hidden = false;
const listeners = new Set<Listener>();
const doc = {
  get hidden() { return hidden; },
  addEventListener: (t: string, l: Listener) => { if (t === "visibilitychange") listeners.add(l); },
  removeEventListener: (t: string, l: Listener) => { if (t === "visibilitychange") listeners.delete(l); },
};
const setHidden = (h: boolean) => { hidden = h; for (const l of [...listeners]) l(); };

beforeEach(() => {
  effects.length = 0; hidden = false; listeners.clear();
  vi.useFakeTimers();
  vi.stubGlobal("document", doc);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

const mount = (fn: () => void, ms: number, enabled = true) => {
  usePoll(fn, ms, enabled);
  const cleanup = effects.at(-1)!();
  return typeof cleanup === "function" ? cleanup : () => {};
};

describe("usePoll", () => {
  it("loads at once, then every interval while the tab is visible", () => {
    const fn = vi.fn();
    mount(fn, 60_000);
    expect(fn).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(59_999);
    expect(fn).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(120_000);
    expect(fn).toHaveBeenCalledTimes(4);
  });

  it("REGRESSION (the ops board ran all day in the background): nothing while hidden; on return, at once and every interval again", () => {
    const fn = vi.fn();
    mount(fn, 60_000);
    setHidden(true);
    vi.advanceTimersByTime(60 * 60_000);
    expect(fn).toHaveBeenCalledTimes(1);
    setHidden(false);
    expect(fn).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(60_000);
    expect(fn).toHaveBeenCalledTimes(3);
    // hidden again, and back: a single interval at a time
    setHidden(true); setHidden(false);
    expect(fn).toHaveBeenCalledTimes(4);
    vi.advanceTimersByTime(60_000);
    expect(fn).toHaveBeenCalledTimes(5);
  });

  it("opened in a background tab: one load, then nothing until the tab is shown", () => {
    hidden = true;
    const fn = vi.fn();
    mount(fn, 60_000);
    expect(fn).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(10 * 60_000);
    expect(fn).toHaveBeenCalledTimes(1);
    setHidden(false);
    vi.advanceTimersByTime(60_000);
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("disabled: nothing at all; unmounted: no more loads and no listener left", () => {
    const off = vi.fn();
    mount(off, 1_000, false);
    vi.advanceTimersByTime(10_000);
    expect(off).not.toHaveBeenCalled();
    expect(listeners.size).toBe(0);
    const fn = vi.fn();
    const stop = mount(fn, 1_000);
    expect(listeners.size).toBe(1);
    stop();
    vi.advanceTimersByTime(10_000);
    setHidden(false);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(listeners.size).toBe(0);
  });
});
