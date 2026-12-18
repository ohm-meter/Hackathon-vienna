import sampleHold from "../../../../fixtures/reports/sample-hold.json";
import samplePropose from "../../../../fixtures/reports/sample-propose.json";
import { parseInspectionReport, type InspectionReport } from "@rr/shared";
import { describe, expect, it } from "vitest";
import {
  applyDecisions,
  decisionKey,
  decisionsCsv,
  loadDecisions,
  recordDecision,
} from "./decisions";

const hold = parseInspectionReport(sampleHold);
const propose = parseInspectionReport(samplePropose);
const at = new Date("2026-12-18T14:00:00.000Z");

describe("decisions", () => {
  it("a decision survives a reload (store round-trip) and a new run of the same file", () => {
    const store = recordDecision({}, hold, "held", at);
    const reloaded = loadDecisions(JSON.stringify(store));
    const newRun: InspectionReport = { ...hold, createdAt: "2026-12-18T15:00:00.000Z" };
    expect(applyDecisions([newRun, propose], reloaded).map((r) => r.humanStatus))
      .toEqual(["held", propose.humanStatus]);
  });

  it("a replaced file with a different IBAN does not inherit the decision", () => {
    const store = recordDecision({}, propose, "proposed", at);
    const replaced: InspectionReport = {
      ...propose,
      layers: { ...propose.layers, xml: { ...propose.layers.xml, iban: "DE12500105170648489890" } },
    };
    expect(decisionKey(replaced)).not.toBe(decisionKey(propose));
    expect(applyDecisions([replaced], store)[0]!.humanStatus).toBe("awaiting_human");
  });

  it("a replaced file with only a different VAT id does not inherit the decision", () => {
    const store = recordDecision({}, hold, "proposed", at);
    const replaced: InspectionReport = {
      ...hold,
      layers: { ...hold.layers, xml: { ...hold.layers.xml, vatId: "ATU12345678" } },
    };
    expect(applyDecisions([replaced], store)[0]!.humanStatus).toBe("awaiting_human");
  });

  it("a report without identity (unreadable PDF) is never restored in a later run", () => {
    const bare: InspectionReport = { ...hold, layers: {}, createdAt: "2026-12-18T14:00:00.000Z" };
    expect(decisionKey(bare)).toBeNull();
    const store = recordDecision({}, bare, "proposed", at);
    expect(applyDecisions([bare], store)[0]!.humanStatus).toBe("proposed"); // same run
    const nextRun = { ...bare, createdAt: "2026-12-18T15:00:00.000Z" };
    expect(applyDecisions([nextRun], store)[0]!.humanStatus).toBe("awaiting_human");
  });

  it("drops malformed stored data instead of trusting it", () => {
    expect(loadDecisions("not json")).toEqual({});
    expect(loadDecisions("[1,2]")).toEqual({});
    expect(loadDecisions(JSON.stringify({ a: { status: "paid", decidedAt: "x" }, b: null })))
      .toEqual({});
  });

  it("exports CSV with file, invoice, verdict, decision and time", () => {
    const store = recordDecision({}, hold, "held", at);
    const csv = decisionsCsv([hold, propose], store);
    const lines = csv.trim().split("\r\n");
    expect(lines[0]).toBe('"Datei";"Rechnung";"Urteil (Code)";"Entscheidung (Mensch)";"Entschieden am"');
    expect(lines[1]).toContain('"hold";"held";"2026-12-18T14:00:00.000Z"');
    expect(lines[2]).toContain(`"propose_pay";"${propose.humanStatus}";""`);
  });

  it("neutralises spreadsheet formulas and quotes in CSV cells", () => {
    const evil: InspectionReport = {
      ...hold,
      sourceFile: 'inbox/=HYPERLINK("x").pdf',
    };
    const csv = decisionsCsv([evil], {});
    expect(csv).toContain(`"'=HYPERLINK(""x"").pdf"`);
  });
});
