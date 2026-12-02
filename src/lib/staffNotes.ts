// src/lib/staffNotes.ts — הערות צוות (bloc PANEL-OPS-1, החלטה 922; ביקורת הפאנל #2).
//
// עד עכשיו ידע על לקוח ("התקשר ב-3/12, ביקש להאריך ניסיון", "הספק הזה עובד רק בצפון") נשאר בראש של אדם אחד. עכשיו הערות
// פנימיות על בניין, אדם, חברת ניהול וספק — panel_staff_notes (SQL 276), רק דרך הפאנל (bloc panel-db). לקוח לא רואה אותן.
// כתיבה וקריאה — staff_notes.manage (תמיכה, מנהל, סופר-אדמין). מחיקה רכה — מי שכתב, או מנהל / סופר-אדמין; ההערה נשארת
// בטבלה עם מי ומתי מחק. היומן רושם שנוספה / נמחקה הערה, בלי הטקסט עצמו (ההערה היא הרישום).
// (בלי ייבוא מ-lib/people: הקובץ נטען גם במסך — components/ui/StaffNotes)
const missingSchema = (e: { code?: string; message?: string } | null | undefined): boolean =>
  !!e && (e.code === "42P01" || e.code === "PGRST205" || /does not exist|could not find the table/i.test(e.message ?? ""));

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Db = { from: (table: string) => any };

export const NOTE_ENTITIES = ["building", "person", "company", "supplier"] as const;
export type NoteEntity = typeof NOTE_ENTITIES[number];
export const NOTE_MAX = 1000;
export const NOTES_LIST_MAX = 50;
export const NOTE_ENTITY_LABEL: Record<NoteEntity, string> = { building: "בניין", person: "אדם", company: "חברת ניהול", supplier: "ספק" };

export type StaffNote = { id: string; body: string; author_id: string | null; author_email: string; created_at: string };
export type NoteView = StaffNote & { mine: boolean; can_delete: boolean };

export const isNoteEntity = (v: unknown): v is NoteEntity => typeof v === "string" && (NOTE_ENTITIES as readonly string[]).includes(v);

/** מי רשאי למחוק: מי שכתב, או מנהל / סופר-אדמין. pure. */
export function canDeleteNote(note: Pick<StaffNote, "author_id">, session: { id: string; role: string }): boolean {
  return note.author_id === session.id || session.role === "admin" || session.role === "superadmin";
}

const COLS = "id, body, author_id, author_email, created_at";

/** ההערות החיות על ישות, החדשה קודם. missing — לפני SQL 276; error — קריאה שנכשלה (לא "אין הערות"). */
export async function listNotes(db: Db, entity: NoteEntity, id: string): Promise<{ notes: StaffNote[]; error: boolean; missing?: boolean }> {
  const { data, error } = await db.from("panel_staff_notes").select(COLS)
    .eq("entity_type", entity).eq("entity_id", id).is("deleted_at", null)
    .order("created_at", { ascending: false }).limit(NOTES_LIST_MAX);
  if (error) return missingSchema(error) ? { notes: [], error: false, missing: true } : { notes: [], error: true };
  return { notes: (data ?? []) as StaffNote[], error: false };
}

export function noteViews(notes: StaffNote[], session: { id: string; role: string }): NoteView[] {
  return notes.map((n) => ({ ...n, mine: n.author_id === session.id, can_delete: canDeleteNote(n, session) }));
}
