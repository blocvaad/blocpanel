// bloc LAUNCH-3a (שלב 11, החלטות 778–786) — הכללים של הפאנל, נעולים בקוד:
//   • "מסמכים" בקבוצת הכסף; קריאה לכולם, פתיחה ל-admin וסופר-אדמין; הפעמון של הבדיקה הלילית → /documents; ביומן;
//   • הכל דרך bloc החתום (/api/internal/documents) — בלי מסד ישיר ובלי panel-db; הסינון מהכתובת.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NAV_GROUPS } from "../nav";
import { can, permissionsFor } from "../permissions";
import { notificationLink } from "../committee";
import { AUDIT_LABELS } from "../auditLabels";
import { docFilterOf, docListBody, docQuery, docFailure, shekels, ilDate, formatCode, normalizeCode, parseReceivedList } from "../documents";

const read = (rel: string) => readFileSync(join(process.cwd(), rel), "utf8");
const item = (href: string) => NAV_GROUPS.flatMap((g) => g.items.map((i) => ({ ...i, group: g.title }))).find((i) => i.href === href);

describe("the panel around the documents", () => {
  it("'מסמכים' in the money group, for whoever reads documents", () => {
    expect(item("/documents")).toMatchObject({ label: "מסמכים", permission: "documents.read", icon: "FileText" });
    const sb = read("src/components/layout/Sidebar.tsx");
    expect(sb).toContain("LayoutTemplate, Activity, FileText, Sparkles, Star,\n};");
  });
  it("everyone reads; admin and superadmin open; a viewer does not", () => {
    for (const r of ["viewer", "admin", "superadmin"] as const) expect(can(r, "documents.read")).toBe(true);
    expect(can("viewer", "documents.open")).toBe(false);
    expect(permissionsFor("admin")).toContain("documents.open");
    expect(permissionsFor("superadmin")).toContain("documents.open");
  });
  it("the bell of the nightly check opens the documents; the openings are labeled in the log", () => {
    expect(notificationLink({ type: "documents_gap", entity_type: "issued_document", entity_id: "gap" })).toBe("/documents");
    expect(AUDIT_LABELS.DOCUMENT_VIEW?.label).toBeTruthy();
    expect(AUDIT_LABELS.RECEIVED_DOCUMENT_VIEW?.label).toBeTruthy();
  });
  it("only through the signed bloc route — no direct database and no panel-db", () => {
    expect(read("src/lib/blocApi.ts")).toContain('| "/api/internal/documents"');
    for (const f of ["src/lib/documentsServer.ts", "src/app/api/documents/route.ts", "src/app/api/documents/one/route.ts", "src/components/documents/DocumentsClient.tsx"]) {
      const src = read(f);
      expect(src, f).not.toMatch(/adminClient|panelDb|panel-db|from\("issued_documents"\)/);
    }
    expect(read("src/app/api/documents/one/route.ts")).toContain('guard({ permission: "documents.open" })');
    expect(read("src/app/api/documents/one/route.ts")).not.toMatch(/export async function GET/);
  });
})

describe("lib/documents", () => {
  it("the filter from the address — what is not valid is dropped", () => {
    expect(docFilterOf({ tab: "received", building: "nope", from: "2026-11-01", to: "x", noalloc: "1", type: "bill" }))
      .toMatchObject({ tab: "received", building: null, from: "2026-11-01", to: null, noAllocation: true, type: null });
    expect(docFilterOf({ number: "0" }).number).toBeNull();
    expect(docFilterOf({ type: "toString" }).type).toBeNull();
    expect(docFilterOf({ type: "tax_invoice_receipt" }).type).toBe("tax_invoice_receipt");
    expect(docFilterOf({ code: "k7p3-qm9x-2d" }).code).toBe("K7P3QM9X2D");
    // bloc's alphabet: 10 characters without 0, O, 1, I — a partial or a mistyped code is not a filter
    expect(docFilterOf({ code: "K7P3" }).code).toBeNull();
    expect(docFilterOf({ code: "K7P3QM9X2O" }).code).toBeNull();
    expect(normalizeCode(" k7p3 qm9x-2d ")).toBe("K7P3QM9X2D");
    expect(normalizeCode("ABCDEFGH10")).toBeNull();
  });
  it("the query keeps only what belongs to the tab", () => {
    expect(docQuery({ ...docFilterOf({ tab: "issued", number: "7", noalloc: "1" }) })).toBe("tab=issued&number=7");
    expect(docListBody(docFilterOf({}))).toEqual({ action: "list", status: "all" });
  });
  it("a received row without a known source is dropped", () => {
    expect(parseReceivedList({ ok: true, items: [{ id: "a", source: "bank", building: { id: "b" }, document_type: "x", created_at: "t" }] })?.items).toEqual([]);
    // an expense receipt without details is kept (type null); a supplier document without a type is not
    expect(parseReceivedList({ ok: true, items: [{ id: "x", source: "expense", building: { id: "b" }, document_type: null, created_at: "t" },
      { id: "s", source: "supplier", building: { id: "b" }, document_type: null, created_at: "t" }] })?.items.map((i) => [i.id, i.document_type])).toEqual([["x", null]]);
    expect(parseReceivedList({ ok: false })).toBeNull();
  });
  it("failures say what happened; money and dates", () => {
    expect(docFailure({ status: 403, error: "x" }, "open").error).toContain("למנהל ולסופר-אדמין");
    expect(docFailure({ status: 503, error: "x", code: "sql_missing" }, "read").error).toContain("SQL 264");
    expect(shekels(123450)).toBe("₪1,234.50");
    expect(shekels(null)).toBe("—");
    expect(ilDate("2026-11-30T22:30:00Z")).toBe("01.12.2026");
    expect(formatCode("K7P3QM9X2D")).toBe("K7P3-QM9X-2D");
  });
});
