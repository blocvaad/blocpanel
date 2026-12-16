// bloc INFRA-1 (panel 70, החלטה 1718): הייעול אחרי ההשהיה של Vercel, בצד של הפאנל.
//   • מרכז התפעול (OpsBoard) מושך כל דקה רק כשהלשונית גלויה (hooks/usePoll); לא setInterval שרץ גם ברקע.
//   • Sentry מודד 5% מהטרנזקציות: בדפדפן (גם instrumentation-client, שההחלטה שלו עוברת לשרת), בשרת וב-edge. השגיאות, תמיד.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("the ops board polls only while visible", () => {
  it("usePoll every minute, no interval of its own", () => {
    const b = read("src/components/ui/OpsBoard.tsx");
    expect(b).toContain('import { usePoll } from "@/hooks/usePoll";');
    expect(b).toContain("const REFRESH_MS = 60_000;");
    expect(b).toContain("  usePoll(load, REFRESH_MS);\n");
    expect(b).not.toMatch(/setInterval\(/);
    // the refresh button and the sheets still call the same load
    expect(b).toContain("onRefresh={load}");
    expect(b).toContain("onDone={() => { setSheet(null); load(); }}");
  });
  it("the other pollers of the panel stay on usePoll (live board, top bar)", () => {
    expect(read("src/components/ui/LiveDashboard.tsx")).toContain("usePoll(");
    expect(read("src/components/layout/TopBar.tsx")).toContain("usePoll(");
  });
});

describe("Sentry tracing at 5%", () => {
  it("browser, server and edge: 5% of the transactions; nothing samples the errors", () => {
    for (const f of ["src/instrumentation-client.ts", "sentry.client.config.ts", "sentry.server.config.ts", "sentry.edge.config.ts"]) {
      const c = read(f);
      expect([f, c.match(/tracesSampleRate: ([\d.]+),/)?.[1]]).toEqual([f, "0.05"]);
      expect([f, /\bsampleRate:/.test(c)]).toEqual([f, false]);
    }
  });
});
