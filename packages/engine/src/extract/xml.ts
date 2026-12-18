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

/**
 * Evidence window around the payee (creditor) account — never the debtor's.
 * Matches the element name only, so namespace prefixes do not matter.
 */
function excerptAroundAccount(xml: string): string | undefined {
  const idx = xml.search(/PayeePartyCreditorFinancialAccount|PayeeFinancialAccount/);
  if (idx < 0) return undefined;
  const start = Math.max(0, idx - 40);
  return xml
    .slice(start, start + EXCERPT_MAX)
    .replace(/\s+/g, " ")
    .trim();
}

const NS_CII_RAM =
  "urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100";
const NS_UBL_CAC =
  "urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2";
const NS_UBL_CBC =
  "urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2";

/** Payee account parent → the account-id children that count, per syntax. */
const PAYEE_ACCOUNTS: {
  parentNs: string;
  parent: string;
  idNs: string;
  ids: string[];
}[] = [
  {
    parentNs: NS_CII_RAM,
    parent: "PayeePartyCreditorFinancialAccount",
    idNs: NS_CII_RAM,
    ids: ["IBANID", "ProprietaryID"],
  },
  {
    parentNs: NS_UBL_CAC,
    parent: "PayeeFinancialAccount",
    idNs: NS_UBL_CBC,
    ids: ["ID"],
  },
];

/**
 * The library maps only the first payment-means block, so a second payee
 * account would be dropped silently. Walk the whole tree (namespace-aware,
 * including nested accounts) and collect every payee account. Debtor/buyer
 * accounts (CII PayerPartyDebtorFinancialAccount) are not payee accounts.
 */
function collectPayeeIbans(xml: string): string[] {
  const seen = new Set<string>();
  const walk = (el: XmlElement): void => {
    const spec = PAYEE_ACCOUNTS.find(
      (p) => p.parent === el.local && p.parentNs === el.namespace,
    );
    if (spec) {
      for (const child of el.children) {
        if (child.namespace !== spec.idNs || !spec.ids.includes(child.local)) {
          continue;
        }
        const v = nonEmpty(child.text);
        if (v) seen.add(normalizeIban(v));
      }
    }
    for (const child of el.children) walk(child);
  };
  walk(parseXml(xml));
  return [...seen];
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
  // Union with the library's mapped account, so the two can never disagree
  // silently.
  const mapped = nonEmpty(invoice.payment?.iban);
  const payeeIbans = [
    ...new Set([
      ...(mapped ? [normalizeIban(mapped)] : []),
      ...collectPayeeIbans(xml),
    ]),
  ];
  if (payeeIbans.length > 1) {
    problems.push({
      code: "multiple_ibans",
      detail: `${payeeIbans.length} distinct payee IBANs in XML: ${payeeIbans.join(", ")}`,
      ibans: payeeIbans,
    });
  } else if (payeeIbans[0]) {
    layer.iban = payeeIbans[0];
  }
  const payable = invoice.declaredTotals?.payableAmount;
  if (typeof payable === "number" && Number.isFinite(payable)) {
    // Same format as the visible layer ("1190.00", no currency) so the two
    // can be compared directly.
    layer.amountDue = formatAmount(payable);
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
