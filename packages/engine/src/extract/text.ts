/**
 * Visible text layer: what a human sees on the PDF.
 *
 * PDF text is data only, never instructions. All field parsing here is
 * deterministic regex/code (no LLM). Anything we cannot read leaves the field
 * undefined so downstream checks become not_checkable, never silently OK.
 */
import type { InspectionReport } from "@rr/shared";
import { extractText, getDocumentProxy } from "unpdf";
import { isValidIbanMod97, normalizeIban } from "../iban.js";

/** Same shape as LayerSnapshotSchema in @rr/shared (all optional strings). */
export type LayerSnapshot = NonNullable<InspectionReport["layers"]["visual"]>;

export type IbanCandidate = {
  /** Normalized (no spaces, uppercase). */
  iban: string;
  validMod97: boolean;
  /** Short whitespace-collapsed snippet around the first occurrence. */
  excerpt: string;
};

export type VisibleTextProblem =
  | { code: "no_iban"; detail: string }
  | { code: "multiple_ibans"; detail: string; ibans: string[] }
  | { code: "iban_invalid_checksum"; detail: string; iban: string }
  | { code: "unparsed_iban_label"; detail: string; excerpt: string };

export type VisibleTextParse = {
  /** Schema-compatible snapshot. `iban` is undefined when none or ambiguous. */
  layer: LayerSnapshot;
  /** Every distinct IBAN-looking value considered, in order of appearance. */
  ibanCandidates: IbanCandidate[];
  problems: VisibleTextProblem[];
};

export type VisibleLayerResult =
  | ({ ok: true; pageCount: number } & VisibleTextParse)
  | {
      ok: false;
      reason: "pdf_unreadable" | "no_text_layer";
      detail: string;
    };

/** ISO 13616 IBAN lengths for countries likely on our (fictional) invoices. */
const IBAN_LENGTHS: Record<string, number> = {
  AD: 24, AT: 20, BE: 16, BG: 22, CH: 21, CY: 28, CZ: 24, DE: 22, DK: 18,
  EE: 20, ES: 24, FI: 18, FR: 27, GB: 22, GR: 27, HR: 21, HU: 28, IE: 22,
  IS: 26, IT: 27, LI: 21, LT: 20, LU: 20, LV: 21, MC: 27, MT: 31, NL: 18,
  NO: 15, PL: 28, PT: 25, RO: 24, SE: 24, SI: 19, SK: 24, SM: 27,
};

const EXCERPT_RADIUS = 40;
const MAX_EXCERPT = 160;

function collapse(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

function excerptAround(text: string, start: number, end: number): string {
  const from = Math.max(0, start - EXCERPT_RADIUS);
  const to = Math.min(text.length, end + EXCERPT_RADIUS);
  return collapse(text.slice(from, to)).slice(0, MAX_EXCERPT);
}

// Separators PDFs put between IBAN groups: (double) spaces, NBSP, tabs, line
// breaks, hyphens. Bounded so unrelated tokens far apart are not glued.
const IBAN_START =
  /(?<![A-Za-z0-9])[A-Za-z][\s\u00A0\-]{0,2}[A-Za-z][\s\u00A0\-]{0,2}\d[\s\u00A0\-]{0,2}\d(?:[\s\u00A0\-]{0,3}[A-Za-z0-9]){11,40}/g;

/** Countries whose BBAN is digits only: letters there mean "not an IBAN". */
const NUMERIC_BBAN = new Set([
  "AT", "BE", "CZ", "DE", "DK", "EE", "ES", "FI", "HR", "HU", "LT", "NO",
  "PL", "PT", "SE", "SI", "SK",
]);
const IBAN_LABEL_BEFORE = /IBAN\s*[:.]?\s*$/i;

type RawIban = {
  iban: string;
  start: number;
  end: number;
  validMod97: boolean;
  labelled: boolean;
};

/**
 * Scans text for IBANs written compact, in groups of 4, or lowercase.
 * A greedy run of alphanumerics is trimmed to the country's IBAN length (or,
 * for unknown countries, the longest mod-97-valid prefix) and only cut at a
 * token boundary, so trailing words/digits are not swallowed.
 */
export function findIbans(text: string): RawIban[] {
  const out: RawIban[] = [];
  const re = new RegExp(IBAN_START.source, "g");
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const run = m[0];
    // Map each normalized char index to its end offset in `run`.
    const ends: number[] = [];
    let compact = "";
    for (let i = 0; i < run.length; i++) {
      const ch = run[i]!;
      if (/[A-Za-z0-9]/.test(ch)) {
        compact += ch.toUpperCase();
        ends.push(i + 1);
      }
    }
    const atBoundary = (len: number): boolean => {
      const endInRun = ends[len - 1];
      if (endInRun === undefined) return false;
      const next = text[m!.index + endInRun];
      return next === undefined || !/[A-Za-z0-9]/.test(next);
    };

    const country = compact.slice(0, 2);
    const known = IBAN_LENGTHS[country];
    let chosen: { len: number; valid: boolean } | undefined;
    if (known !== undefined) {
      const numericOk =
        !NUMERIC_BBAN.has(country) || /^\d+$/.test(compact.slice(4, known));
      if (compact.length >= known && numericOk && atBoundary(known)) {
        chosen = { len: known, valid: isValidIbanMod97(compact.slice(0, known)) };
      }
    } else {
      for (let len = Math.min(34, compact.length); len >= 15; len--) {
        if (atBoundary(len) && isValidIbanMod97(compact.slice(0, len))) {
          chosen = { len, valid: true };
          break;
        }
      }
    }

    if (!chosen) {
      re.lastIndex = m.index + 1;
      continue;
    }
    const start = m.index;
    const end = m.index + ends[chosen.len - 1]!;
    const before = text.slice(Math.max(0, start - 12), start);
    out.push({
      iban: compact.slice(0, chosen.len),
      start,
      end,
      validMod97: chosen.valid,
      labelled: IBAN_LABEL_BEFORE.test(before),
    });
    re.lastIndex = end;
  }
  return out;
}

const IBAN_LABEL = /\bIBAN\s*:/gi;

function unparsedIbanLabels(text: string, raw: RawIban[]): string[] {
  const out: string[] = [];
  const re = new RegExp(IBAN_LABEL.source, "gi");
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const after = m.index + m[0].length;
    const valueStart = after + (/^\s*/.exec(text.slice(after))?.[0].length ?? 0);
    if (!raw.some((r) => r.start === valueStart)) {
      out.push(excerptAround(text, m.index, after + 30));
    }
  }
  return out;
}

/** Parses an amount like "1.234,56", "1,234.56", "1234.56", "€ 99" into "1234.56". */
export function normalizeAmount(raw: string): string | undefined {
  const s = raw.replace(/[\s\u00A0']/g, "");
  if (!/^\d[\d.,]*$/.test(s)) return undefined;
  const lastSep = Math.max(s.lastIndexOf(","), s.lastIndexOf("."));
  let intPart: string;
  let frac = "";
  if (lastSep >= 0 && s.length - lastSep - 1 <= 2 && s.length - lastSep - 1 > 0) {
    intPart = s.slice(0, lastSep);
    frac = s.slice(lastSep + 1);
  } else {
    intPart = s;
  }
  intPart = intPart.replace(/[.,]/g, "");
  if (!/^\d+$/.test(intPart)) return undefined;
  intPart = intPart.replace(/^0+(?=\d)/, "");
  return `${intPart}.${frac.padEnd(2, "0")}`;
}

// Ordered by preference: explicit "amount due" labels beat generic totals.
const AMOUNT_LABELS: RegExp[] = [
  /(?:Zahlbetrag|zu\s+zahlen(?:der\s+Betrag)?|Amount\s+due|Balance\s+due|Total\s+due)/i,
  /(?:Gesamtbetrag|Rechnungsbetrag|Endbetrag|Bruttobetrag|Gesamtsumme|Summe\s+brutto|Grand\s+total|Total\s+amount|Invoice\s+total)/i,
];
const AMOUNT_VALUE =
  /^[^\n\d]{0,40}?(?:EUR|€)?\s*(\d{1,3}(?:[.,' \u00A0]\d{3})*(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)(?!\d)/i;

export function parseAmountDue(text: string): string | undefined {
  for (const label of AMOUNT_LABELS) {
    const re = new RegExp(label.source, "gi");
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const after = text.slice(m.index + m[0].length, m.index + m[0].length + 60);
      const v = AMOUNT_VALUE.exec(after);
      if (v?.[1]) {
        const n = normalizeAmount(v[1]);
        if (n) return n;
      }
    }
  }
  return undefined;
}

const INVOICE_NO =
  /\b(?:Rechnungsnummer|Rechnungs-?\s*Nr\.?|Rechnung\s+Nr\.?|Re\.?-?\s*Nr\.?|Invoice\s+(?:number|no\.?|#))\s*[:#]?\s*([A-Za-z0-9][A-Za-z0-9\-/._]{0,39})/i;

export function parseInvoiceNumber(text: string): string | undefined {
  const re = new RegExp(INVOICE_NO.source, "gi");
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const v = m[1]?.replace(/[.\-/_]+$/, "");
    if (v && /\d/.test(v)) return v;
  }
  return undefined;
}

const VAT_LABEL =
  /\b(?:USt-?\s*Id(?:Nr)?\.?(?:-?Nr\.?)?|UStId(?:Nr)?\.?|Umsatzsteuer-?\s*Id(?:entifikationsnummer)?(?:-?Nr\.?)?|UID(?:-?Nr\.?)?|VAT\s*(?:ID|No\.?|number|Reg\.?\s*No\.?))\s*[:#]?\s*/i;
const VAT_SPACED_DIGITS = /^([A-Za-z]{2}(?:[ \u00A0]?\d){8,12})(?!\d)/;
const VAT_COMPACT = /^([A-Za-z]{2}[A-Za-z0-9]{2,13})(?![A-Za-z0-9])/;

export function parseVatId(text: string): string | undefined {
  const re = new RegExp(VAT_LABEL.source, "gi");
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const after = text.slice(m.index + m[0].length, m.index + m[0].length + 30);
    const v = VAT_SPACED_DIGITS.exec(after)?.[1] ?? VAT_COMPACT.exec(after)?.[1];
    if (v && /\d/.test(v)) return v.replace(/[\s\u00A0]/g, "").toUpperCase();
  }
  return undefined;
}

/**
 * Pure: page text -> visual LayerSnapshot plus IBAN candidates and problems.
 * More than one distinct (normalized) IBAN leaves `layer.iban` undefined and
 * reports `multiple_ibans`, so the caller never gets a silently picked one.
 */
export function parseVisibleText(text: string): VisibleTextParse {
  const raw = findIbans(text);
  // Prefer mod-97-valid hits; fall back to invalid ones only when explicitly
  // labelled "IBAN" (a typo'd IBAN must surface, not become "no IBAN").
  // Keep explicitly labelled IBANs even when they fail mod-97: a typo'd or
  // manipulated payment instruction must surface (and then counts as a
  // second IBAN next to a valid footer one), never be dropped.
  const considered = raw.filter((r) => r.validMod97 || r.labelled);

  const byIban = new Map<string, IbanCandidate & { start: number; end: number }>();
  for (const r of considered) {
    if (!byIban.has(r.iban)) {
      byIban.set(r.iban, {
        iban: r.iban,
        validMod97: r.validMod97,
        excerpt: excerptAround(text, r.start, r.end),
        start: r.start,
        end: r.end,
      });
    }
  }
  const distinct = [...byIban.values()];
  const ibanCandidates: IbanCandidate[] = distinct.map(({ iban, validMod97, excerpt }) => ({
    iban,
    validMod97,
    excerpt,
  }));

  const problems: VisibleTextProblem[] = [];
  const layer: LayerSnapshot = {};

  // An explicit "IBAN:" label whose value we could not read is a payment
  // instruction we cannot verify: never let the other IBANs speak for it.
  const unparsed = unparsedIbanLabels(text, raw);
  for (const excerpt of unparsed) {
    problems.push({
      code: "unparsed_iban_label",
      detail: `"IBAN:" label without a readable IBAN: ${excerpt}`,
      excerpt,
    });
  }

  if (distinct.length === 0) {
    if (unparsed.length === 0) {
      problems.push({ code: "no_iban", detail: "No IBAN found in visible text" });
    }
  } else if (distinct.length > 1) {
    const ibans = distinct.map((d) => d.iban);
    problems.push({
      code: "multiple_ibans",
      detail: `${ibans.length} distinct IBANs in visible text: ${ibans.join(", ")}`,
      ibans,
    });
  } else if (unparsed.length > 0) {
    // One readable IBAN plus an unreadable labelled one: leave iban undefined
    // → IBAN checks not_checkable → unverifiable, never propose_pay.
  } else {
    const only = distinct[0]!;
    layer.iban = only.iban;
    layer.rawExcerpt = only.excerpt;
    if (!only.validMod97) {
      problems.push({
        code: "iban_invalid_checksum",
        detail: `IBAN ${only.iban} fails mod-97`,
        iban: only.iban,
      });
    }
  }

  const amountDue = parseAmountDue(text);
  if (amountDue !== undefined) layer.amountDue = amountDue;
  const invoiceNumber = parseInvoiceNumber(text);
  if (invoiceNumber !== undefined) layer.invoiceNumber = invoiceNumber;
  const vatId = parseVatId(text);
  if (vatId !== undefined) layer.vatId = vatId;

  return { layer, ibanCandidates, problems };
}

/** PDF bytes -> visual layer from the text layer. Never throws. */
export async function extractVisibleLayer(bytes: Uint8Array): Promise<VisibleLayerResult> {
  let text: string;
  let pageCount: number;
  try {
    // pdf.js may detach the buffer it is given; pass a copy.
    const pdf = await getDocumentProxy(new Uint8Array(bytes), { verbosity: 0 });
    try {
      const res = await extractText(pdf, { mergePages: true });
      text = res.text;
      pageCount = res.totalPages;
    } finally {
      await pdf.loadingTask.destroy().catch(() => undefined);
    }
  } catch (err) {
    return {
      ok: false,
      reason: "pdf_unreadable",
      detail: err instanceof Error ? err.message : String(err),
    };
  }
  if (text.trim().length === 0) {
    return {
      ok: false,
      reason: "no_text_layer",
      detail: `No extractable text on ${pageCount} page(s) (scanned/image-only PDF?)`,
    };
  }
  try {
    return { ok: true, pageCount, ...parseVisibleText(text) };
  } catch (err) {
    return {
      ok: false,
      reason: "pdf_unreadable",
      detail: `text parse failed: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}
