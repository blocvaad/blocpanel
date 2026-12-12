"use client";
// העברת בניין לארכיון מדף הבניין (סופר-אדמין). קודם: confirm() של הדפדפן שאמר "פעולה בלתי הפיכה",
// ובקשת DELETE בלי גוף — שהשרת דחה (400), בלי שום הודעה. עכשיו: אותו חלון כמו ברשימת הבניינים (סיבה +
// הקלדת שם הבניין), והודעה ברורה אם נכשל.
// PANEL-PAY א2 (החלטות 367, 369): הארכוב רץ ב-bloc, עם קוד אישור — stepUpFetch פותח את חלון הקוד ("העברה לארכיון: …")
// ושולח שוב פעם אחת; ביטול החלון — "הפעולה לא בוצעה". תשובה לא ברורה (bloc לא ענה בזמן) — שגיאה שאומרת לרענן, לא הצלחה.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Archive } from "@/components/icons";
import DeleteBuildingModal from "./DeleteBuildingModal";
import LiveSubscriptionDialog, { StopTaskFailedNotice, parseLiveConflict, type LiveSubscriptionConflict } from "./LiveSubscriptionDialog";
import { stepUpFetch, actionErrorText } from "@/lib/stepUpClient";
import { STEP_UP_WHAT } from "@/lib/blocActionsUi";

export default function BuildingActions({ buildingId, buildingName, onBrand = false }: { buildingId: string; buildingName: string; onBrand?: boolean }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // BILL-1b: 409 LIVE_SUBSCRIPTION → דיאלוג; אישור → אותה בקשה עם confirm_live_subscription:true.
  const [live, setLive] = useState<{ reason: string; conflict: LiveSubscriptionConflict; busy: boolean; error: string | null } | null>(null);
  const [stopFailed, setStopFailed] = useState(false);
  const router = useRouter();

  async function archive(reason: string, confirmLive = false) {
    setOpen(false);
    setLoading(true);
    setError(null);
    try {
      const res = await stepUpFetch(`/api/buildings/${buildingId}`, {
        method: "DELETE", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason, ...(confirmLive ? { confirm_live_subscription: true } : {}) }),
      }, { what: STEP_UP_WHAT.archive(buildingName) });
      const j = await res.json().catch(() => ({}));
      const conflict = confirmLive ? null : parseLiveConflict(res.status, j);
      if (conflict) { setLive({ reason, conflict, busy: false, error: null }); setLoading(false); return; }
      if (res.ok && j.archived === true) {
        setLive(null);
        // הארכוב בוצע אבל משימת העצירה לא נפתחה — נשארים בדף עם אזהרה בולטת (ניווט היה מעלים אותה).
        if (j.stop_task === "failed") { setStopFailed(true); setLoading(false); return; }
        router.push("/buildings"); router.refresh(); return;
      }
      const text = res.ok ? "התשובה מהשרת לא ברורה — ייתכן שהבניין הועבר לארכיון. רעננו את הדף ובדקו." : actionErrorText(j, "ההעברה לארכיון נכשלה. נסו שוב.");
      if (confirmLive) setLive((d) => d && { ...d, busy: false, error: text });
      else setError(text);
    } catch {
      if (confirmLive) setLive((d) => d && { ...d, busy: false, error: "אין חיבור לשרת. נסו שוב." });
      else setError("אין חיבור לשרת. נסו שוב.");
    }
    setLoading(false);
  }

  function confirmLiveDialog() {
    if (!live || live.busy) return;
    const reason = live.reason;
    setLive({ ...live, busy: true, error: null });
    void archive(reason, true);
  }

  return (
    <div style={{ position: "relative" }}>
      {live && <LiveSubscriptionDialog owner="building" conflict={live.conflict} busy={live.busy} error={live.error} onConfirm={confirmLiveDialog} onCancel={() => setLive(null)} />}
      {open && <DeleteBuildingModal buildingName={buildingName} onConfirm={(reason) => void archive(reason)} onCancel={() => setOpen(false)} />}
      {onBrand ? (
        // panel 66: בדופק הסגול של דף הבניין — גלולה לבנה-שקופה עם מילים
        <button type="button" className="pulse-btn" onClick={() => setOpen(true)} disabled={loading} aria-label={`העברת ${buildingName} לארכיון`} data-building-archive="">
          <Archive size={20} /> לארכיון
        </button>
      ) : (
        <button onClick={() => setOpen(true)} disabled={loading} title="העברה לארכיון" aria-label={`העברת ${buildingName} לארכיון`} data-building-archive="" style={{
          width: "44px", height: "44px", borderRadius: "50%", border: "1px solid var(--border)",
          background: "transparent", color: "var(--text-2)",
          display: "flex", alignItems: "center", justifyContent: "center",
          cursor: loading ? "not-allowed" : "pointer", opacity: loading ? .5 : 1,
        }}>
          <Archive size={20} />
        </button>
      )}
      {stopFailed && (
        <div style={{ position: "absolute", top: "calc(100% + 8px)", left: 0, width: "300px", zIndex: 20 }}>
          <StopTaskFailedNotice onClose={() => { setStopFailed(false); router.push("/buildings"); router.refresh(); }} />
        </div>
      )}
      {error && (
        <div role="alert" style={{ position: "absolute", top: "calc(100% + 8px)", left: 0, width: "260px", zIndex: 20, padding: "10px 12px", borderRadius: "16px", background: "var(--red-soft)", border: "1px solid var(--red-line)", color: "var(--text)", fontSize: "13.5px", lineHeight: 1.5 }}>
          {error}
        </div>
      )}
    </div>
  );
}
