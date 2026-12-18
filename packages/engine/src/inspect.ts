/**
 * RR-4: extracted layers + vendor list → checks → deterministic verdict.
 * Pure: no file IO, no LLM. The orchestrator (packages/agent) loads the PDF
 * and vendors.json and builds the InspectionReport around this result.
 */
import type { CheckResult, InspectionReport } from "@rr/shared";
import {
  checkAmountTextVsXml,
  checkIbanTextVsXml,
  checkIbansMod97,
  checkIbanUnique,
  checkVatIdTextVsXml,
  checkVendorIban,
  type MultipleIbansProblem,
  type Vendor,
} from "./checks/iban-mismatch.js";
import { decideVerdict } from "./verdict/decide.js";

type LayerSnapshot = NonNullable<InspectionReport["layers"]["xml"]>;

export type InspectInput = {
  /** Undefined when the layer could not be read at all. */
  visual?: LayerSnapshot;
  xml?: LayerSnapshot;
  /** multiple_ibans problems reported by the extract layers. */
  problems?: MultipleIbansProblem[];
  vendors: Vendor[];
};

export type InspectResult = {
  checks: CheckResult[];
  verdict: InspectionReport["verdict"];
};

export function inspectLayers(input: InspectInput): InspectResult {
  const { visual, xml, vendors } = input;
  const vatCheck = checkVatIdTextVsXml(visual?.vatId, xml?.vatId);
  const checks: CheckResult[] = [
    ...(input.problems ?? []).map(checkIbanUnique),
    checkIbanTextVsXml(visual?.iban, xml?.iban),
    checkIbansMod97(visual?.iban, xml?.iban),
    ...(vatCheck ? [vatCheck] : []),
    checkAmountTextVsXml(visual?.amountDue, xml?.amountDue),
    checkVendorIban(xml?.iban, vendors, xml?.vatId ?? visual?.vatId),
  ];
  return { checks, verdict: decideVerdict(checks) };
}

/**
 * Validates the shape of fixtures/vendors.json. Throws with a clear message
 * so the orchestrator can turn a broken file into not_checkable checks.
 */
export function parseVendors(data: unknown): Vendor[] {
  if (!Array.isArray(data)) throw new Error("vendors.json: expected an array");
  return data.map((v: unknown, i) => {
    const o = (v ?? {}) as Record<string, unknown>;
    if (typeof o.name !== "string" || typeof o.iban !== "string") {
      throw new Error(`vendors.json[${i}]: name and iban must be strings`);
    }
    if (o.vatId !== undefined && typeof o.vatId !== "string") {
      throw new Error(`vendors.json[${i}]: vatId must be a string`);
    }
    return { name: o.name, iban: o.iban, vatId: o.vatId as string | undefined };
  });
}
