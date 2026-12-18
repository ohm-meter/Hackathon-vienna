/**
 * XML layer: the machine-readable invoice embedded in a Factur-X / ZUGFeRD PDF.
 *
 * Everything read here is untrusted data. It is copied into fields, never
 * interpreted. Anything we cannot read becomes a typed failure result so the
 * caller can mark the check not_checkable; nothing here throws.
 */
import {
  extractFacturX,
  FacturXNotFoundError,
  formatAmount,
  parseCiiInvoice,
  parseUbl,
  parseXml,
  UnsupportedCiiSyntaxError,
  type ParsedInvoice,
  type XmlElement,
} from "@attestwire/en16931";
import type { InspectionReport } from "@rr/shared";
import { normalizeIban } from "../iban.js";

export type LayerSnapshot = NonNullable<InspectionReport["layers"]["xml"]>;

export type XmlFailureReason = "no_xml" | "unreadable";

export type XmlProblem = {
  code: "multiple_ibans";
  detail: string;
  ibans: string[];
};

export type XmlLayerResult =
  | {
      ok: true;
      layer: LayerSnapshot;
      syntax: "cii" | "ubl";
      /** Every distinct payee IBAN in the XML, in document order. */
      payeeIbans: string[];
      problems: XmlProblem[];
    }
  | { ok: false; reason: XmlFailureReason; detail: string };

const EXCERPT_MAX = 160;

function errorDetail(err: unknown): string {
  if (err instanceof Error) {
    const code = (err as { code?: unknown }).code;
    return typeof code === "string" ? `${code}: ${err.message}` : err.message;
  }
  return String(err);
}

function nonEmpty(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

/** A short, whitespace-collapsed window around the payee account, for evidence display. */
function excerptAroundAccount(xml: string): string | undefined {
  const idx = xml.search(/IBANID|ProprietaryID|PayeeFinancialAccount/);
  if (idx < 0) return undefined;
  const start = Math.max(0, idx - 40);
  return xml
    .slice(start, start + EXCERPT_MAX)
    .replace(/\s+/g, " ")
    .trim();
}

/** Parents whose account-id children are the payee's (creditor's) account. */
const PAYEE_ACCOUNT_PARENTS = new Set([
  "PayeePartyCreditorFinancialAccount", // CII
  "PayeeFinancialAccount", // UBL
]);
const ACCOUNT_ID_ELEMENTS = new Set(["IBANID", "ProprietaryID", "ID"]);

/**
 * The library maps only the first payment-means block, so a second payee
 * account would be dropped silently. Walk the tree and collect every payee
 * account. Debtor/buyer accounts (CII PayerPartyDebtorFinancialAccount) are
 * not payee accounts and are ignored.
 */
function collectPayeeIbans(xml: string): string[] {
  const seen: string[] = [];
  const walk = (el: XmlElement): void => {
    if (PAYEE_ACCOUNT_PARENTS.has(el.local)) {
      for (const child of el.children) {
        if (!ACCOUNT_ID_ELEMENTS.has(child.local)) continue;
        const v = nonEmpty(child.text);
        if (!v) continue;
        const n = normalizeIban(v);
        if (!seen.includes(n)) seen.push(n);
      }
      return;
    }
    for (const child of el.children) walk(child);
  };
  walk(parseXml(xml));
  return seen;
}

type Snapshot = Extract<XmlLayerResult, { ok: true }>;

function toSnapshot(
  parsed: ParsedInvoice,
  xml: string,
  syntax: "cii" | "ubl",
): Snapshot {
  const { invoice } = parsed;
  const layer: LayerSnapshot = {};
  const problems: XmlProblem[] = [];
  const payeeIbans = collectPayeeIbans(xml);
  if (payeeIbans.length > 1) {
    problems.push({
      code: "multiple_ibans",
      detail: `${payeeIbans.length} distinct payee IBANs in XML: ${payeeIbans.join(", ")}`,
      ibans: payeeIbans,
    });
  } else {
    const iban = nonEmpty(invoice.payment?.iban);
    if (iban) layer.iban = normalizeIban(iban);
  }
  const payable = invoice.declaredTotals?.payableAmount;
  if (typeof payable === "number" && Number.isFinite(payable)) {
    const amount = formatAmount(payable);
    layer.amountDue = invoice.currency
      ? `${amount} ${invoice.currency}`
      : amount;
  }
  const invoiceNumber = nonEmpty(invoice.invoiceNumber);
  if (invoiceNumber) layer.invoiceNumber = invoiceNumber;
  const vatId = nonEmpty(invoice.seller?.vatId);
  if (vatId) layer.vatId = vatId.replace(/\s+/g, "").toUpperCase();
  if (layer.iban) {
    const excerpt = excerptAroundAccount(xml);
    if (excerpt) layer.rawExcerpt = excerpt;
  }
  return { ok: true, layer, syntax, payeeIbans, problems };
}

/**
 * Pure: invoice XML text (CII first, then UBL) to the xml LayerSnapshot.
 * Never throws; unparseable XML yields `{ ok: false, reason: "unreadable" }`.
 */
export function parseInvoiceXml(xml: string): XmlLayerResult {
  try {
    return toSnapshot(parseCiiInvoice(xml), xml, "cii");
  } catch (ciiErr) {
    if (!(ciiErr instanceof UnsupportedCiiSyntaxError)) {
      return { ok: false, reason: "unreadable", detail: `CII: ${errorDetail(ciiErr)}` };
    }
    try {
      return toSnapshot(parseUbl(xml), xml, "ubl");
    } catch (ublErr) {
      return {
        ok: false,
        reason: "unreadable",
        detail: `neither CII nor UBL: ${errorDetail(ublErr)}`,
      };
    }
  }
}

/**
 * PDF bytes to the xml LayerSnapshot. A PDF without an embedded invoice XML
 * gives `no_xml`; bytes that are not a readable PDF, an attachment that is not
 * UTF-8, or XML we cannot parse give `unreadable`. Never throws.
 */
export function extractXmlLayer(pdf: Uint8Array): XmlLayerResult {
  let xml: string;
  try {
    xml = extractFacturX(pdf).xml;
  } catch (err) {
    if (err instanceof FacturXNotFoundError) {
      return { ok: false, reason: "no_xml", detail: errorDetail(err) };
    }
    return { ok: false, reason: "unreadable", detail: errorDetail(err) };
  }
  return parseInvoiceXml(xml);
}
