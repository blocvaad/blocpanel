"use client";
import { Printer, ArrowRight } from "@/components/icons";
import { useRouter } from "next/navigation";

export default function PrintButton() {
  const router = useRouter();
  return (
    <div style={{ display: "flex", gap: "10px" }}>
      <button onClick={() => router.back()} style={{
        display: "flex", alignItems: "center", gap: "6px",
        padding: "10px 16px", borderRadius: "var(--pill)",
        border: "1px solid var(--border-2)", background: "transparent",
        color: "var(--text-2)", fontSize: "14px", cursor: "pointer",
      }}>
        <ArrowRight size={15} />חזרה
      </button>
      <button onClick={() => window.print()} style={{
        display: "flex", alignItems: "center", gap: "8px",
        padding: "10px 18px", borderRadius: "var(--pill)", border: "none",
        background: "var(--brand)", color: "#FFFFFF",
        fontSize: "14px", fontWeight: "700", cursor: "pointer",
      }}>
        <Printer size={16} />הדפס / שמור PDF
      </button>
    </div>
  );
}
