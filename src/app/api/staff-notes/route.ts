// src/app/api/staff-notes/route.ts — הערות צוות (bloc PANEL-OPS-1, החלטה 922; SQL 276).
//   GET    ?entity=building|person|company|supplier&id=<uuid> → { notes: [{ id, body, author_email, created_at, mine, can_delete }] }
//   POST   { entity_type, entity_id, body } → { ok, note }
//   DELETE { id } → { ok } — מחיקה רכה: מי שכתב, או מנהל / סופר-אדמין
// הכל staff_notes.manage. קריאה שנכשלה — 503 (לא "אין הערות"); לפני SQL 276 — { notes: [], missing: true }.
// היומן: STAFF_NOTE_ADDED / STAFF_NOTE_DELETED עם סוג הישות והמזהה, בלי הטקסט.
import { NextRequest, NextResponse } from "next/server";
import { guard } from "@/lib/guard";
import { auditLog } from "@/lib/auth";
import { adminClient } from "@/lib/supabase";
import { missingSchema } from "@/lib/people";
import { firstIp } from "@/lib/moneyActions";
import { parseBody, staffNoteCreateSchema, staffNoteDeleteSchema } from "@/lib/validation";
import { canDeleteNote, isNoteEntity, listNotes, noteViews } from "@/lib/staffNotes";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NO_STORE = { "Cache-Control": "no-store" };
const MISSING_TEXT = "הערות הצוות יפעלו אחרי ש-SQL 276 ירוץ ב-Supabase.";

export async function GET(req: NextRequest) {
  const g = await guard({ permission: "staff_notes.manage" });
  if (!g.ok) return g.response;
  const sp = new URL(req.url).searchParams;
  const entity = sp.get("entity");
  const id = sp.get("id") ?? "";
  if (!isNoteEntity(entity) || !UUID.test(id)) return NextResponse.json({ error: "בקשה לא תקינה" }, { status: 400 });
  const r = await listNotes(adminClient, entity, id.toLowerCase());
  if (r.error) return NextResponse.json({ error: "ההערות לא נטענו. נסו שוב." }, { status: 503, headers: NO_STORE });
  return NextResponse.json({ notes: noteViews(r.notes, g.session), ...(r.missing ? { missing: true } : {}) }, { headers: NO_STORE });
}

export async function POST(req: NextRequest) {
  const g = await guard({ permission: "staff_notes.manage" });
  if (!g.ok) return g.response;
  const p = await parseBody(req, staffNoteCreateSchema);
  if (!p.ok) return p.response;
  const s = g.session;
  const { data, error } = await adminClient.from("panel_staff_notes").insert({
    entity_type: p.data.entity_type, entity_id: p.data.entity_id.toLowerCase(), body: p.data.body,
    author_id: s.id, author_email: s.email.slice(0, 200),
  }).select("id, body, author_id, author_email, created_at").single();
  if (error || !data) {
    if (missingSchema(error)) return NextResponse.json({ error: MISSING_TEXT, code: "sql_missing" }, { status: 503 });
    return NextResponse.json({ error: "ההערה לא נשמרה. נסו שוב." }, { status: 503 });
  }
  await auditLog(s, "STAFF_NOTE_ADDED", p.data.entity_type, p.data.entity_id.toLowerCase(), { note_id: data.id, length: p.data.body.length }, firstIp(req.headers.get("x-forwarded-for")));
  return NextResponse.json({ ok: true, note: noteViews([data], s)[0] });
}

export async function DELETE(req: NextRequest) {
  const g = await guard({ permission: "staff_notes.manage" });
  if (!g.ok) return g.response;
  const p = await parseBody(req, staffNoteDeleteSchema);
  if (!p.ok) return p.response;
  const s = g.session;
  const id = p.data.id.toLowerCase();
  const { data: note, error } = await adminClient.from("panel_staff_notes").select("id, entity_type, entity_id, author_id, deleted_at").eq("id", id).maybeSingle();
  if (error) return NextResponse.json({ error: missingSchema(error) ? MISSING_TEXT : "לא הצלחנו לבדוק את ההערה. נסו שוב." }, { status: 503 });
  if (!note || note.deleted_at) return NextResponse.json({ error: "ההערה כבר לא קיימת." }, { status: 404 });
  if (!canDeleteNote(note, s)) return NextResponse.json({ error: "רק מי שכתב את ההערה (או מנהל) יכול למחוק אותה." }, { status: 403 });
  const { data: done, error: upErr } = await adminClient.from("panel_staff_notes")
    .update({ deleted_at: new Date().toISOString(), deleted_by_email: s.email.slice(0, 200) })
    .eq("id", id).is("deleted_at", null).select("id");
  if (upErr) return NextResponse.json({ error: "המחיקה לא נשמרה. נסו שוב." }, { status: 503 });
  if (!Array.isArray(done) || !done.length) return NextResponse.json({ error: "ההערה כבר נמחקה." }, { status: 409 });
  await auditLog(s, "STAFF_NOTE_DELETED", note.entity_type, note.entity_id, { note_id: id }, firstIp(req.headers.get("x-forwarded-for")));
  return NextResponse.json({ ok: true });
}
