import sampleHold from "../../../../fixtures/reports/sample-hold.json";
import sampleOrange from "../../../../fixtures/reports/sample-orange.json";
import samplePropose from "../../../../fixtures/reports/sample-propose.json";
import { parseInspectionReport } from "@rr/shared";
import { describe, expect, it } from "vitest";
import { ampelTone, canPropose, countAmpel, lampLabel, summarize, withHumanDecision } from "./human-status";
import { DEFAULT_ORANGE_SETTINGS, type OrangeSettings } from "./orange-settings";

describe("demo batch fixtures", () => {
  it("summarizes one green, one red, and one orange like the pitch", () => {
    const reports = [samplePropose, sampleHold, sampleOrange].map((raw) =>
      parseInspectionReport(raw),
    );
    const counts = summarize(reports);
    expect(counts.propose_pay).toBe(1);
    expect(counts.hold).toBe(2);
    expect(counts.awaiting_human).toBe(3);
    expect(countAmpel(reports, DEFAULT_ORANGE_SETTINGS)).toEqual({
      green: 1,
      orange: 1,
      red: 1,
      gray: 0,
    });
  });
});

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

  it("lets a user mark a non-IBAN failure red, and never turns IBAN or gray green", () => {
    const report = parseInspectionReport(sampleHold);
    expect(ampelTone(report, DEFAULT_ORANGE_SETTINGS)).toBe("red");

    const vatOnly = {
      ...report,
      checks: [
        {
          id: "vatid-text-vs-xml",
          status: "fail" as const,
          evidence: "USt-Id weicht ab",
          layer: "xml" as const,
        },
      ],
    };
    expect(ampelTone(vatOnly, DEFAULT_ORANGE_SETTINGS)).toBe("orange");
    const strict: OrangeSettings = { ...DEFAULT_ORANGE_SETTINGS, "vatid-text-vs-xml": "red" };
    expect(ampelTone(vatOnly, strict)).toBe("red");
    expect(vatOnly.verdict).toBe("hold");

    const clean = { ...report, verdict: "propose_pay" as const, checks: [] };
    expect(ampelTone(clean, strict)).toBe("green");
    const unknown = { ...report, verdict: "unverifiable" as const, checks: vatOnly.checks };
    expect(ampelTone(unknown, DEFAULT_ORANGE_SETTINGS)).toBe("gray");
    expect(lampLabel("green")).toBe("Grün");
    expect(lampLabel("orange")).toBe("Orange");
    expect(lampLabel("red")).toBe("Rot");
    expect(lampLabel("gray")).toBe("Nicht prüfbar");
    expect(canPropose("red")).toBe(false);
    expect(canPropose("orange")).toBe(true);
    expect(canPropose("green")).toBe(true);
  });
});
