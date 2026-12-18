import type { CheckResult } from "@rr/shared";
import { ibansEqual, isValidIbanMod97, normalizeIban } from "../iban.js";

export type Vendor = { name: string; vatId?: string; iban: string };

export function checkIbanTextVsXml(
  visualIban: string | undefined,
  xmlIban: string | undefined,
): CheckResult {
  if (!visualIban || !xmlIban) {
    return {
      id: "iban-text-vs-xml",
      status: "not_checkable",
      evidence: "Missing IBAN on visual or xml layer",
      layer: "xml",
    };
  }
  if (ibansEqual(visualIban, xmlIban)) {
    return {
      id: "iban-text-vs-xml",
      status: "pass",
      evidence: `IBANs match (${normalizeIban(visualIban)})`,
      layer: "xml",
    };
  }
  return {
    id: "iban-text-vs-xml",
    status: "fail",
    evidence: `Visual IBAN ${normalizeIban(visualIban)} ≠ XML IBAN ${normalizeIban(xmlIban)}`,
    layer: "xml",
  };
}

export function checkIbanMod97(iban: string | undefined): CheckResult {
  if (!iban) {
    return {
      id: "iban-mod97",
      status: "not_checkable",
      evidence: "No IBAN provided",
      layer: "system",
    };
  }
  const ok = isValidIbanMod97(iban);
  return {
    id: "iban-mod97",
    status: ok ? "pass" : "fail",
    evidence: ok
      ? `IBAN ${normalizeIban(iban)} passes mod-97`
      : `IBAN ${normalizeIban(iban)} fails mod-97`,
    layer: "system",
  };
}

export function checkVendorIban(
  xmlIban: string | undefined,
  vendors: Vendor[],
  vendorName?: string,
): CheckResult {
  if (!xmlIban) {
    return {
      id: "vendor-list",
      status: "not_checkable",
      evidence: "No XML IBAN",
      layer: "vendor",
    };
  }
  const match = vendors.find((v) => ibansEqual(v.iban, xmlIban));
  if (match) {
    return {
      id: "vendor-list",
      status: "pass",
      evidence: `XML IBAN listed for ${match.name}`,
      layer: "vendor",
    };
  }
  return {
    id: "vendor-list",
    status: "fail",
    evidence: `XML IBAN not in vendors.json${vendorName ? ` for ${vendorName}` : ""}`,
    layer: "vendor",
  };
}
