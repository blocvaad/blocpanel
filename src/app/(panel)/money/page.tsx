"use client";
// בקרת כסף — כל מה שהמערכת בכוונה לא סוגרת לבד, במקום אחד ובסדר חומרה.
// panel 66: הכותרת והרענון עברו לדופק של MoneyBoard; טעינה ראשונה — שלד שקט; שגיאה — הודעה עם "נסו שוב" (והנתונים הקודמים נשארים).
import { useCallback, useEffect, useRef, useState } from "react";
import MoneyBoard, { type MoneyData } from "@/components/ui/MoneyBoard";
import { Banner, ghostBtn } from "@/components/ui/broadcastKit";
import { PageSkeleton } from "@/components/ui/Skeleton";

export default function MoneyPage() {
  const [data, setData] = useState<MoneyData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [at, setAt] = useState<number | null>(null);
  const seq = useRef(0);

  const load = useCallback(async () => {
    const mine = ++seq.current; // רענון מהיר כפול — רק התשובה האחרונה נכנסת
    setLoading(true); setError("");
    try {
      const r = await fetch("/api/money", { credentials: "include", cache: "no-store" });
      const j = await r.json().catch(() => ({}));
      if (mine !== seq.current) return;
      if (!r.ok) setError(j.error ?? "בקרת הכסף לא נטענה. נסו שוב.");
      else { setData(j as MoneyData); setAt(Date.now()); }
    } catch {
      if (mine === seq.current) setError("אין חיבור לשרת. בדקו את החיבור ונסו שוב.");
    }
    if (mine === seq.current) setLoading(false);
  }, []);
  useEffect(() => { void load(); }, [load]);

  return (
    <div dir="rtl" className="stack" style={{ gap: "16px" }}>
      {error && (
        <Banner tone="error" action={<button type="button" onClick={load} style={ghostBtn} data-money-retry="">נסו שוב</button>}>{error}</Banner>
      )}
      {!data && !error && <PageSkeleton />}
      {data && <MoneyBoard data={data} onRefresh={load} loading={loading} updatedAt={at} />}
    </div>
  );
}
