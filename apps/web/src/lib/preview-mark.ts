import type { InspectionReport } from "@rr/shared";
import { ibansDiffer, normalizeIban } from "./iban-rect";

export type PreviewMark = {
  tone: "red" | "orange";
  symbol: "!";
  needle: string;
};

function normalizeVat(value: string | undefined): string {
  return (value ?? "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
}

/** Hard stop (IBAN) wins over the orange VAT second look. */
export function previewMark(
  report: Pick<InspectionReport, "layers">,
): PreviewMark | null {
  const visualIban = report.layers.visual?.iban;
  if (ibansDiffer(visualIban, report.layers.xml?.iban)) {
    return { tone: "red", symbol: "!", needle: normalizeIban(visualIban) };
  }
  const visualVat = normalizeVat(report.layers.visual?.vatId);
  const xmlVat = normalizeVat(report.layers.xml?.vatId);
  if (visualVat && xmlVat && visualVat !== xmlVat) {
    return { tone: "orange", symbol: "!", needle: visualVat };
  }
  return null;
}
