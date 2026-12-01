// bloc PAY-HYP-1 (הבעלים 01/12, החלטה 830): Hyp בפאנל — ראשון ברשימת ספקי הסליקה, ספק אשראי עם שער (G14), מתג וסגירת שער
// מותרים לו בבקשה ל-bloc, ושם התצוגה של אמצעי התשלום. כבוי עד שהשער נרשם סגור — כמו כל ספק אשראי.
import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
import {
  COLLECTION_PROVIDERS, GATED_PROVIDER_IDS, isGatedProvider, providersView, turnOnBlocked,
} from "@/lib/collectionProviders";
import { collectionProviderSchema } from "@/lib/validation";
import { METHOD_LABEL } from "@/lib/paymentStatus";
import CollectionProvidersCard from "@/components/ui/CollectionProvidersCard";

describe("Hyp in the panel", () => {
  it("first in the list, a card provider, gated", () => {
    expect(COLLECTION_PROVIDERS[0]).toEqual({ id: "hyp", label: "Hyp", kind: "card" });
    expect(GATED_PROVIDER_IDS).toContain("hyp");
    expect(isGatedProvider("hyp")).toBe(true);
  });

  it("off with an open gate — switching on is blocked until the gate is recorded closed", () => {
    const rows = providersView([{ provider: "hyp", offered: false }], [{ provider: "hyp", buildings: 0 }], true);
    const hyp = rows.find((r) => r.id === "hyp")!;
    expect(hyp.offered).toBe(false);
    expect(hyp.gate.required).toBe(true);
    expect(turnOnBlocked(hyp)).toBe(true);
    const closed = providersView([{ provider: "hyp", offered: false, gate_closed_at: "2026-12-05T09:00:00Z", gate_closed_by: "tal@bloc.co.il",
      gate_evidence: "תשלום בדיקה במסוף בדיקות של Hyp עבר ונרשם" }], null, true).find((r) => r.id === "hyp")!;
    expect(turnOnBlocked(closed)).toBe(false);
  });

  it("the request to bloc accepts hyp for the switch and for the gate", () => {
    expect(collectionProviderSchema.safeParse({ provider: "hyp", offered: true }).success).toBe(true);
    expect(collectionProviderSchema.safeParse({ action: "close_gate", provider: "hyp", evidence: "תשלום בדיקה עבר במסוף בדיקות" }).success).toBe(true);
    expect(collectionProviderSchema.safeParse({ action: "reopen_gate", provider: "hyp" }).success).toBe(true);
    expect(collectionProviderSchema.safeParse({ provider: "hyp2", offered: true }).success).toBe(false);
  });

  it("the card shows a switch for Hyp; payment method label", () => {
    const rows = providersView([{ provider: "hyp", offered: false }, { provider: "payplus", offered: true }], [], true);
    const h = renderToStaticMarkup(createElement(CollectionProvidersCard, { rows, state: "ok", canEdit: true }));
    expect(h).toContain('data-provider-switch="hyp"');
    expect(h.indexOf('data-provider-switch="hyp"')).toBeLessThan(h.indexOf('data-provider-switch="payplus"'));
    expect(METHOD_LABEL.hyp).toBe("Hyp");
  });
});
