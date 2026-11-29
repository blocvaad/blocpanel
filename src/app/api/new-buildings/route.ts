// src/app/api/new-buildings/route.ts — bloc LAUNCH-2 (שלב 11, החלטות 774, 776): לוח "בניינים חדשים".
//
// GET (buildings.read — כל תפקידי הפאנל): המצב מ-bloc (api/internal/new-buildings, חתום): כל בניין שנפתח ב-30 הימים האחרונים עם
// ההתקדמות שלו בחודש הראשון, הפעילות, המסלול והמשוב, והניסיון שנגמר בתוך 14 יום. כשל — snapshot null עם הסיבה ("לא נטען"), לא
// רשימה ריקה. קריאה בלבד: אין כאן פעולות (בניין נפתח, נערך ומושעה במסך הבניין).
import { NextResponse } from "next/server";
import { guard } from "@/lib/guard";
import { callBloc } from "@/lib/blocApi";
import type { NewBuildingsResponse, NewBuildingsSnapshot } from "@/lib/newBuildings";

export const dynamic = "force-dynamic";
// review #5: bloc בונה את הלוח עד 60 שניות (מאות קריאות קטנות, 5 במקביל) — הפאנל מחכה לו בהתאם.
export const maxDuration = 60;
const BOARD_TIMEOUT_MS = 55_000;

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET() {
  const g = await guard({ permission: "buildings.read" });
  if (!g.ok) return g.response;
  const bloc = await callBloc("/api/internal/new-buildings", {}, { timeoutMs: BOARD_TIMEOUT_MS });
  const raw = bloc.ok && bloc.data ? bloc.data.snapshot : null;
  const snapshot = raw && typeof raw === "object" && Array.isArray((raw as { failed?: unknown }).failed) ? (raw as NewBuildingsSnapshot) : null;
  const body: NewBuildingsResponse = { snapshot, snapshotError: snapshot ? null : (bloc.ok ? "תשובה לא צפויה מ-bloc" : bloc.error) };
  return NextResponse.json(body, { headers: NO_STORE });
}
