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
    expect(report.layers.visual?.invoiceNumber).toBe("INV-2026-0099");
    expect(report.layers.visual?.amountDue).toBe("1190.00");
    expect(report.layers.xml?.iban).not.toBe(report.layers.visual?.iban);
  });

  it("validates demo propose fixtures", () => {
    for (const name of ["sample-propose.json", "sample-propose-b.json"]) {
      const report = parseInspectionReport(
        JSON.parse(readFileSync(join(root, "fixtures/reports", name), "utf8")),
      );
      expect(report.verdict).toBe("propose_pay");
      expect(report.humanStatus).toBe("awaiting_human");
      expect(report.layers.visual?.iban).toBe(report.layers.xml?.iban);
    }
  });
});
