import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseInspectionReport } from "./report-schema.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");

describe("InspectionReportSchema", () => {
  it("validates sample-hold fixture", () => {
    const raw = JSON.parse(
      readFileSync(join(root, "fixtures/reports/sample-hold.json"), "utf8"),
    );
    const report = parseInspectionReport(raw);
    expect(report.verdict).toBe("hold");
    expect(report.humanStatus).toBe("awaiting_human");
    expect(report.layers.xml?.iban).not.toBe(report.layers.visual?.iban);
  });
});
