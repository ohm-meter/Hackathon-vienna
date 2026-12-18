import sampleHold from "../../../../fixtures/reports/sample-hold.json";
import { parseInspectionReport } from "@rr/shared";
import { describe, expect, it } from "vitest";
import { buildVisualInvoicePdf } from "./visual-invoice-pdf";

describe("visual invoice pdf", () => {
  it("prints the sample-hold visual IBAN and leaves the XML IBAN off the page", () => {
    const report = parseInspectionReport(sampleHold);
    const text = new TextDecoder().decode(
      buildVisualInvoicePdf(report.layers.visual),
    );
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text).toContain("USt-IdNr.:");
    expect(text).toContain("Rechnungsnummer:");
    expect(text).toContain("Zahlbetrag:");
    expect(text).toContain(`IBAN: ${report.layers.visual?.iban}`);
    expect(text).toContain(report.layers.visual?.invoiceNumber);
    expect(text).not.toContain(report.layers.xml?.iban);
  });
});
