import sampleHold from "../../../../fixtures/reports/sample-hold.json";
import { parseInspectionReport } from "@rr/shared";
import { describe, expect, it } from "vitest";
import { summarize, withHumanDecision } from "./human-status";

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
});
