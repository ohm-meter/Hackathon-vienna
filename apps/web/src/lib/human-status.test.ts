import sampleHold from "../../../../fixtures/reports/sample-hold.json";
import { parseInspectionReport } from "@rr/shared";
import { describe, expect, it } from "vitest";
import {
  ampelTone,
  HUMAN_STATUS_LABEL,
  ORANGE_HINT,
  summarize,
  VERDICT_HINT,
  VERDICT_LABEL,
  withHumanDecision,
} from "./human-status";

describe("HITL click", () => {
  it("propose changes only humanStatus", () => {
    const report = parseInspectionReport(sampleHold);
    const next = withHumanDecision(report, "propose");
    expect(next.humanStatus).toBe("proposed");
    expect(next.verdict).toBe("hold");
    const { humanStatus: after, ...restAfter } = next;
    const { humanStatus: before, ...restBefore } = report;
    expect(after).not.toBe(before);
    expect(restAfter).toEqual(restBefore);
  });

  it("hold changes only humanStatus", () => {
    const report = parseInspectionReport(sampleHold);
    const next = withHumanDecision(report, "hold");
    expect(next.humanStatus).toBe("held");
    expect(summarize([report]).hold).toBe(1);
    expect(summarize([next]).hold).toBe(1);
    expect(summarize([next]).held).toBe(1);
    expect(summarize([next]).awaiting_human).toBe(0);
    expect(summarize([next]).propose_pay).toBe(0);
  });

  it("names the traffic lights and the human wait state", () => {
    expect(HUMAN_STATUS_LABEL.awaiting_human).toBe("Wartet auf Mensch");
    expect(VERDICT_LABEL.unverifiable).toBe("Nicht prüfbar");
    expect(VERDICT_HINT.propose_pay).toContain("Grün");
    expect(VERDICT_HINT.hold).toContain("Rot");
    expect(VERDICT_HINT.unverifiable).toContain("Nicht prüfbar");
    expect(ORANGE_HINT).toContain("Orange");
  });

  it("keeps an IBAN failure red and marks any other failure orange", () => {
    const report = parseInspectionReport(sampleHold);
    expect(ampelTone(report)).toBe("red");
    const secondLook = {
      ...report,
      checks: [
        {
          id: "vatid-text-vs-xml",
          status: "fail" as const,
          evidence: "Sichtbare USt-Id und XML-USt-Id weichen ab",
          layer: "visual" as const,
        },
      ],
    };
    expect(ampelTone(secondLook)).toBe("orange");
    expect(secondLook.verdict).toBe("hold");
  });
});
