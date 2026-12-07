// bloc PAY-HYP-2b (החלטות 1113–1114) — הכללים של "משלמים והחזרים" בפאנל, נעוצים בקוד:
//   • סופר-אדמין בלבד (billing.manage) בשני הנתיבים, ובתפריט.
//   • הפאנל לא כותב כסף בעצמו: אין חיבור ל-DB בנתיבים — קריאה דרך bloc (panel-read) ורישום דרך bloc (record_refund, חתום).
//   • הכסף לא זז מכאן: אין קריאה ל-Hyp מהפאנל; הטופס רושם החזר שכבר נעשה בפורטל של Hyp.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const PAYERS = "src/app/api/billing/payers/route.ts";
const REFUNDS = "src/app/api/billing/refunds/route.ts";
const PAGE = "src/app/(panel)/billing/payers/page.tsx";
const UI = "src/components/ui/BlocPayers.tsx";

describe("who", () => {
  it("both routes: billing.manage before anything else", () => {
    for (const f of [PAYERS, REFUNDS]) {
      const s = read(f);
      expect(s, f).toContain('const g = await guard({ permission: "billing.manage" });\n  if (!g.ok) return g.response;');
      expect(s.indexOf("guard({"), f).toBeLessThan(Math.min(...["readBloc(", "callBloc(", "req.json()"].map((x) => s.indexOf(x)).filter((i) => i > 0)));
    }
  });
});

describe("the panel never writes money itself", () => {
  it("no database client in the routes, the page or the components; the record goes to bloc, signed", () => {
    for (const f of [PAYERS, REFUNDS, PAGE, UI]) expect(read(f), f).not.toMatch(/adminClient|@\/lib\/supabase|createClient\(/);
    expect(read(REFUNDS)).toContain('callBloc("/api/internal/billing", { action: "record_refund", ...body, actor: actorOf(g.session) })');
    expect(read(PAYERS)).toContain('readBloc("bloc_payers", {}, actorOf(g.session))');
  });
  it("no call to Hyp from the panel: the refund itself is made in the Hyp portal", () => {
    for (const f of [PAYERS, REFUNDS, PAGE, UI]) expect(read(f), f).not.toMatch(/pay\.hyp\.co\.il|hyp\.co\.il\/p|zikoyAPI|action=soft/i);
    expect(read(UI)).toContain("קודם מחזירים בפורטל של Hyp");
  });
  it("every refund recorded is in the panel log", () => {
    expect(read(REFUNDS)).toContain('await auditLog(g.session, "BILLING_REFUND_RECORDED", "bloc_order", body.order_id, {');
  });
});
