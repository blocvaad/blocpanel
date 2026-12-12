"use client";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import Sidebar from "@/components/layout/Sidebar";
import TopBar from "@/components/layout/TopBar";
import BottomNav from "@/components/layout/BottomNav";
import SessionTimeout from "@/components/layout/SessionTimeout";
import { StepUpHost } from "@/components/ui/StepUpDialog";
import type { PanelAdmin } from "@/lib/auth";

export default function PanelShell({ admin, children }: { admin: PanelAdmin; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => { setOpen(false); }, [pathname]);
  return (
    <div className="page">
      <SessionTimeout />
      {/* PANEL-PAY א1 (החלטה 364): חלון "אישור פעולת כסף" — נפתח כשפעולת כסף נענית stepup_required */}
      <StepUpHost />
      <div className={`sidebar-overlay${open ? " active" : ""}`} onClick={() => setOpen(false)} />
      <Sidebar admin={admin} isOpen={open} onClose={() => setOpen(false)} />
      <div className="main">
        <TopBar admin={admin} onMenuClick={() => setOpen(true)} />
        <main className="content fade-up">{children}</main>
        {/* panel 65: בטלפון: הסרגל התחתון; "הכל" פותח את התפריט המלא */}
        <BottomNav admin={admin} onAll={() => setOpen(true)} menuOpen={open} />
      </div>
    </div>
  );
}
