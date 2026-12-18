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

/**
 * Is the account we would pay (the XML IBAN) the known account of this
 * vendor? Only a VAT-id match can pass: an invoice that claims a known vendor
 * but carries another account is the fraud we are looking for, and an IBAN
 * that is merely "somewhere in the list" proves nothing about the issuer.
 */
export function checkVendorIban(
  xmlIban: string | undefined,
  vendors: Vendor[],
  vatId?: string,
): CheckResult {
  const layer = "vendor" as const;
  if (!xmlIban) {
    return {
      id: "vendor-list",
      status: "not_checkable",
      evidence: "No XML IBAN",
      layer,
    };
  }
  const iban = normalizeIban(xmlIban);
  const vat = vatId ? normalizeVatId(vatId) : undefined;
  const byVat = vat
    ? vendors.find((v) => v.vatId && normalizeVatId(v.vatId) === vat)
    : undefined;
  if (byVat) {
    return ibansEqual(byVat.iban, iban)
      ? {
          id: "vendor-list",
          status: "pass",
          evidence: `XML IBAN ${iban} is the known IBAN of ${byVat.name}`,
          layer,
        }
      : {
          id: "vendor-list",
          status: "fail",
          evidence: `XML IBAN ${iban} is not the known IBAN of ${byVat.name} (expected ${normalizeIban(byVat.iban)})`,
          layer,
        };
  }
  const byIban = vendors.find((v) => ibansEqual(v.iban, iban));
  if (byIban && vat && byIban.vatId) {
    return {
      id: "vendor-list",
      status: "fail",
      evidence: `XML IBAN ${iban} belongs to ${byIban.name} (${normalizeVatId(byIban.vatId)}), but the invoice VAT id is ${vat}`,
      layer,
    };
  }
  if (byIban) {
    // The account is known, but nothing ties it to the issuer of THIS
    // invoice. Membership alone must not let a payment through.
    return {
      id: "vendor-list",
      status: "not_checkable",
      evidence: `XML IBAN ${iban} is listed for ${byIban.name}, but the invoice issuer cannot be confirmed (no matching VAT id)`,
      layer,
    };
  }
  return {
    id: "vendor-list",
    status: "not_checkable",
    evidence: `Unknown vendor${vat ? ` ${vat}` : ""}: neither VAT id nor IBAN ${iban} in vendors.json`,
    layer,
  };
}

function normalizeVatId(vatId: string): string {
  return vatId.replace(/[\s.\-]/g, "").toUpperCase();
}

/** mod-97 on every IBAN we have; one failing IBAN fails the check. */
export function checkIbansMod97(
  visualIban: string | undefined,
  xmlIban: string | undefined,
): CheckResult {
  const present = [visualIban, xmlIban].filter((i): i is string => !!i);
  if (present.length === 0) return checkIbanMod97(undefined);
  const bad = present.filter((i) => !isValidIbanMod97(i)).map(normalizeIban);
  const all = [...new Set(present.map(normalizeIban))];
  return {
    id: "iban-mod97",
    status: bad.length ? "fail" : "pass",
    evidence: bad.length
      ? `IBAN ${[...new Set(bad)].join(", ")} fails ISO 13616 mod-97`
      : `${all.join(", ")} pass${all.length === 1 ? "es" : ""} ISO 13616 mod-97`,
    layer: "system",
  };
}

/** An extract layer that saw more than one distinct payee IBAN. */
export type MultipleIbansProblem = {
  layer: "visual" | "xml";
  code: "multiple_ibans";
  ibans: string[];
};

/** More than one payee IBAN on a layer is a fail: we must not pick one. */
export function checkIbanUnique(problem: MultipleIbansProblem): CheckResult {
  const where = problem.layer === "xml" ? "embedded XML" : "visible PDF text";
  return {
    id: `iban-unique-${problem.layer}`,
    status: "fail",
    evidence: `${problem.ibans.length} different IBANs in ${where}: ${problem.ibans.join(", ")}`,
    layer: problem.layer,
  };
}

function normalizedVat(v: string | undefined): string | undefined {
  return v ? normalizeVatId(v) : undefined;
}

/** Visible and XML seller VAT ids must name the same vendor. */
export function checkVatIdTextVsXml(
  visualVatId: string | undefined,
  xmlVatId: string | undefined,
): CheckResult | undefined {
  const a = normalizedVat(visualVatId);
  const b = normalizedVat(xmlVatId);
  if (!a || !b) return undefined;
  return a === b
    ? { id: "vatid-text-vs-xml", status: "pass", evidence: `VAT ids match (${a})`, layer: "xml" }
    : {
        id: "vatid-text-vs-xml",
        status: "fail",
        evidence: `Visual VAT id ${a} ≠ XML VAT id ${b}`,
        layer: "xml",
      };
}

/** Amount as integer cents; amounts are "1190.00"-style on both layers. */
function toCents(amount: string): number | undefined {
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(amount.trim());
  if (!m) return undefined;
  return Number(m[1]) * 100 + Number((m[2] ?? "0").padEnd(2, "0"));
}

/**
 * What the clerk approves (page) must be what the ERP pays (XML).
 * Not a core check: only a proven difference changes the verdict.
 */
export function checkAmountTextVsXml(
  visualAmount: string | undefined,
  xmlAmount: string | undefined,
): CheckResult {
  const id = "amount-text-vs-xml";
  const a = visualAmount ? toCents(visualAmount) : undefined;
  const b = xmlAmount ? toCents(xmlAmount) : undefined;
  if (a === undefined || b === undefined) {
    return {
      id,
      status: "not_checkable",
      evidence: `Amount missing or unreadable (visual: ${visualAmount ?? "—"}, XML: ${xmlAmount ?? "—"})`,
      layer: "xml",
    };
  }
  return a === b
    ? { id, status: "pass", evidence: `Amounts match (${visualAmount})`, layer: "xml" }
    : {
        id,
        status: "fail",
        evidence: `Visual amount ${visualAmount} ≠ XML amount ${xmlAmount}`,
        layer: "xml",
      };
}
