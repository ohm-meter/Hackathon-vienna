import type { InspectionReport } from "@rr/shared";
import { describe, expect, it } from "vitest";
import { DEFAULT_ORANGE_SETTINGS } from "./orange-settings";
import { formatEuro, stoppedTotal, toCents } from "./stopped";

function report(
  verdict: InspectionReport["verdict"],
  failing: string[],
  amounts: { xml?: string; visual?: string },
  humanStatus: InspectionReport["humanStatus"] = "awaiting_human",
): InspectionReport {
  return {
    id: `rep-${Math.random().toString(36).slice(2)}`,
    sourceFile: "x.pdf",
    createdAt: "2026-12-18T15:00:00.000Z",
    verdict,
    humanStatus,
    summary: "",
    layers: {
      xml: amounts.xml ? { amountDue: amounts.xml } : undefined,
      visual: amounts.visual ? { amountDue: amounts.visual } : undefined,
    },
    checks: failing.map((id) => ({ id, status: "fail", evidence: "" })),
  } as unknown as InspectionReport;
}

describe("stoppedTotal", () => {
  it("sums red and human-held invoices with the XML (payment) amount", () => {
    const t = stoppedTotal(
      [
        report("hold", ["iban-text-vs-xml"], { xml: "11900.00", visual: "1190.00" }),
        report("propose_pay", [], { xml: "500.00" }, "held"),
        report("propose_pay", [], { xml: "999.00" }),
      ],
      DEFAULT_ORANGE_SETTINGS,
    );
    expect(t).toEqual({ count: 2, cents: 1240000, unknownAmount: 0 });
  });

  it("counts a stopped invoice without a readable amount separately", () => {
    const t = stoppedTotal(
      [report("hold", ["iban-mod97"], { visual: "1.190,00" })],
      DEFAULT_ORANGE_SETTINGS,
    );
    expect(t).toEqual({ count: 1, cents: 0, unknownAmount: 1 });
  });

  it("an orange invoice a human proposed is not stopped", () => {
    const t = stoppedTotal(
      [report("hold", ["vatid-text-vs-xml"], { xml: "100.00" }, "proposed")],
      DEFAULT_ORANGE_SETTINGS,
    );
    expect(t.count).toBe(0);
  });
});

describe("toCents / formatEuro", () => {
  it("parses only plain decimal amounts", () => {
    expect(toCents("1190.00")).toBe(119000);
    expect(toCents("12.5")).toBe(1250);
    expect(toCents("7")).toBe(700);
    expect(toCents("1.190,00")).toBeNull();
    expect(toCents("-5.00")).toBeNull();
    expect(toCents(undefined)).toBeNull();
  });
  it("formats as euro", () => {
    expect(formatEuro(1240000)).toMatch(/^€\s?12\.400,00$/);
  });
});
