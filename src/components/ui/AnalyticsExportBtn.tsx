"use client";
// panel 66: הקובץ נבנה תא-תא דרך lib/csv (csvCell): שם בניין עם פסיק לא שובר עמודות, ושם שמתחיל ב-= / + / - / @ לא נפתח באקסל
// כנוסחה (עד עכשיו השמות נכתבו כמו שהם). הכפתור יושב בדופק הסגול (onBrand) או על לבן.
import type { CSSProperties } from "react";
import { Download } from "@/components/icons";
import { csvCell, type CsvValue } from "@/lib/csv";

interface Props {
  totalRevenue: number; totalDebt: number; collectionRate: number;
  active: number; suspended: number; archived: number;
  approvedTenants: number; pendingTenants: number;
  revenueByMonth: Record<string, number>;
  buildingStats: { name: string; tenant_count: number; open_tickets: number }[];
  /** א3-1: חלק לא נטען מ-bloc — אין ייצוא (קובץ עם אפסים במקום "לא ידוע" מטעה), והסיבה כתובה. */
  disabledReason?: string | null;
  /** על הדופק הסגול: גלולה שקופה עם כתב לבן. */
  onBrand?: boolean;
}

/** התוכן של הקובץ: שורות של תאים, כל תא בטוח לאקסל. */
export function analyticsCsv(p: Omit<Props, "disabledReason" | "onBrand">): string {
  const ils = (n: number) => `₪${n.toLocaleString("he-IL")}`;
  const rows: CsvValue[][] = [
    ["סיכום כללי"],
    ["מדד", "ערך"],
    ["גבייה בבניינים כולל", ils(p.totalRevenue)],
    ["חוב פתוח", ils(p.totalDebt)],
    ["שיעור גבייה", `${p.collectionRate}%`],
    ["בניינים פעילים", p.active],
    ["בניינים מושהים", p.suspended],
    ["בניינים בארכיב", p.archived],
    ["דיירים מאושרים", p.approvedTenants],
    ["דיירים ממתינים", p.pendingTenants],
    [],
    ["גבייה בבניינים לפי חודש"],
    ["חודש", "סכום"],
    ...Object.entries(p.revenueByMonth).map(([month, amount]) => [month, ils(amount)]),
    [],
    ["בניינים: עומס"],
    ["בניין", "דיירים", "תקלות פתוחות"],
    ...p.buildingStats.map((b) => [b.name, b.tenant_count, b.open_tickets]),
  ];
  return "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

export default function AnalyticsExportBtn(props: Props) {
  function exportCSV() {
    const blob = new Blob([analyticsCsv(props)], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `blocpanel-analytics-${new Date().toLocaleDateString("he-IL").replace(/\//g, "-")}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const cls = props.onBrand ? "pulse-btn" : undefined;
  const plain: CSSProperties = { display: "inline-flex", alignItems: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "var(--pill)", border: "1px solid var(--border-2)", background: "var(--card)", color: "var(--text)", fontSize: "14px", fontWeight: 600, cursor: "pointer", fontFamily: "inherit" };

  if (props.disabledReason) {
    return (
      <div data-export-disabled="" style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "6px" }}>
        <button disabled className={cls} style={cls ? undefined : { ...plain, color: "var(--text-3)", cursor: "default" }}>
          <Download size={17} />ייצוא CSV
        </button>
        <span style={{ fontSize: "12.5px", color: props.onBrand ? "rgba(255,255,255,.82)" : "var(--text-3)" }}>{props.disabledReason}</span>
      </div>
    );
  }

  return (
    <button type="button" onClick={exportCSV} className={cls} style={cls ? undefined : plain} data-export-csv="">
      <Download size={17} />ייצוא CSV
    </button>
  );
}
