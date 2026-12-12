// src/lib/clientFetch.ts, panel 66: בקשה מהדפדפן עם זמן מקסימלי.
// בלי זה, בקשה שנתקעה (רשת חלשה בטלפון, שרת שלא עונה) משאירה את המסך "טוען" לנצח, ובמסך שמתעדכן לבד היא גם חוסמת
// את כל הסבבים הבאים (הסבב הבא מחכה שהקודם יסתיים). כאן היא נקטעת אחרי הזמן, והמסך אומר שהעדכון נכשל ומנסה שוב.
export const CLIENT_TIMEOUT_MS = 15_000;

/** fetch עם זמן מקסימלי; signal חיצוני (יציאה מהמסך) עדיין קוטע. נקטעה: AbortError, כמו כל fetch שבוטל. */
export async function fetchWithTimeout(input: string, init: RequestInit = {}, ms: number = CLIENT_TIMEOUT_MS): Promise<Response> {
  const ctrl = new AbortController();
  const outer = init.signal ?? null;
  const onAbort = () => ctrl.abort();
  if (outer) {
    if (outer.aborted) ctrl.abort();
    else outer.addEventListener("abort", onAbort, { once: true });
  }
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(input, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener("abort", onAbort);
  }
}
