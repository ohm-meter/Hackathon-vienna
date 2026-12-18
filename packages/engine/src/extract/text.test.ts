import { describe, expect, it } from "vitest";
import { LayerSnapshotSchema } from "@rr/shared";
import {
  extractVisibleLayer,
  normalizeAmount,
  parseVisibleText,
} from "./text.js";

// Fictional invoices only. IBANs are the well-known documentation examples.
const DE = "DE89370400440532013000";
const DE_SPACED = "DE89 3704 0044 0532 0130 00";
const AT = "AT611904300234573201";
const AT_SPACED = "AT61 1904 3002 3457 3201";

const atInvoice = (ibanLine: string) => `Muster Handels GmbH
Musterstraße 1, 1010 Wien
UID: ATU12345678

Rechnung
Rechnungsnummer: RE-2026-0042
Rechnungsdatum: 18.12.2026

Pos. Beschreibung            Menge   Preis
1    Beratung (fiktiv)        10      120,00
Nettobetrag                           1.200,00 EUR
USt 20 %                                240,00 EUR
Gesamtbetrag                          1.440,00 EUR

Bankverbindung: Fiktivbank AG
${ibanLine}
BIC: FIKTATWWXXX
`;

describe("parseVisibleText", () => {
  it("reads an Austrian-style invoice with spaced IBAN", () => {
    const r = parseVisibleText(atInvoice(`IBAN: ${AT_SPACED}`));
    expect(r.layer.iban).toBe(AT);
    expect(r.layer.amountDue).toBe("1440.00");
    expect(r.layer.invoiceNumber).toBe("RE-2026-0042");
    expect(r.layer.vatId).toBe("ATU12345678");
    expect(r.layer.rawExcerpt).toContain(AT_SPACED);
    expect(r.problems).toEqual([]);
    expect(LayerSnapshotSchema.parse(r.layer)).toEqual(r.layer);
  });

  it("reads a compact IBAN", () => {
    const r = parseVisibleText(atInvoice(`IBAN:${AT}`));
    expect(r.layer.iban).toBe(AT);
  });

  it("reads a lowercase spaced IBAN", () => {
    const r = parseVisibleText(atInvoice(`iban: at61 1904 3002 3457 3201`));
    expect(r.layer.iban).toBe(AT);
  });

  it("does not swallow following words or digits", () => {
    const r = parseVisibleText(`IBAN ${DE_SPACED} BIC FIKTDEFFXXX 1234 5678`);
    expect(r.layer.iban).toBe(DE);
    const r2 = parseVisibleText(`IBAN ${AT_SPACED} 4711 Betrag 99,00`);
    expect(r2.layer.iban).toBe(AT);
  });

  it("finds two IBANs back to back without a separator", () => {
    const r = parseVisibleText(`IBAN ${AT_SPACED} IBAN ${DE_SPACED}`);
    expect(r.ibanCandidates.map((c) => c.iban)).toEqual([AT, DE]);
  });

  it("leaves iban undefined when there is none", () => {
    const r = parseVisibleText(atInvoice("Zahlung per Lastschrift"));
    expect(r.layer.iban).toBeUndefined();
    expect(r.layer.rawExcerpt).toBeUndefined();
    expect(r.ibanCandidates).toEqual([]);
    expect(r.problems.map((p) => p.code)).toEqual(["no_iban"]);
  });

  it("reports two different IBANs instead of picking one", () => {
    const r = parseVisibleText(
      atInvoice(`IBAN: ${AT_SPACED}\nNeue Bankverbindung IBAN: ${DE}`),
    );
    expect(r.layer.iban).toBeUndefined();
    expect(r.ibanCandidates.map((c) => c.iban)).toEqual([AT, DE]);
    const p = r.problems.find((x) => x.code === "multiple_ibans");
    expect(p).toBeDefined();
    expect(p && "ibans" in p ? p.ibans : []).toEqual([AT, DE]);
  });

  it("treats the same IBAN written twice (different formatting) as one", () => {
    const r = parseVisibleText(
      atInvoice(`IBAN: ${AT_SPACED}\nBitte überweisen an ${AT.toLowerCase()}`),
    );
    expect(r.layer.iban).toBe(AT);
    expect(r.ibanCandidates).toHaveLength(1);
    expect(r.problems).toEqual([]);
  });

  it("surfaces a labelled IBAN with bad checksum instead of dropping it", () => {
    const r = parseVisibleText("IBAN: DE00 3704 0044 0532 0130 00");
    expect(r.layer.iban).toBe("DE00370400440532013000");
    expect(r.problems.map((p) => p.code)).toEqual(["iban_invalid_checksum"]);
  });

  it("ignores IBAN-shaped noise that fails mod-97 and is not labelled", () => {
    const r = parseVisibleText(`Ref AB12 3456 7890 1234 5678\nIBAN ${DE_SPACED}`);
    expect(r.layer.iban).toBe(DE);
    expect(r.ibanCandidates).toHaveLength(1);
  });

  it("reads an English invoice", () => {
    const text = `Example Trading Ltd (fictional)
VAT ID: DE 123 456 789
Invoice No.: INV/2026/0007
Subtotal 500.00
Amount due: EUR 1,234.50
Payment to IBAN ${DE}
`;
    const r = parseVisibleText(text);
    expect(r.layer).toMatchObject({
      iban: DE,
      amountDue: "1234.50",
      invoiceNumber: "INV/2026/0007",
      vatId: "DE123456789",
    });
  });

  it("prefers 'zu zahlen' over generic total and reads USt-IdNr.", () => {
    const text = `USt-IdNr.: DE123456789
Rechnungs-Nr. 2026-17
Gesamtbetrag 119,00 €
abzgl. Anzahlung 19,00 €
Zu zahlen: 100,00 €
IBAN ${DE_SPACED}`;
    const r = parseVisibleText(text);
    expect(r.layer.amountDue).toBe("100.00");
    expect(r.layer.invoiceNumber).toBe("2026-17");
    expect(r.layer.vatId).toBe("DE123456789");
  });

  it("returns an empty snapshot for empty text", () => {
    const r = parseVisibleText("");
    expect(r.layer).toEqual({});
  });
});

describe("normalizeAmount", () => {
  it("handles German, English and plain formats", () => {
    expect(normalizeAmount("1.234,56")).toBe("1234.56");
    expect(normalizeAmount("1,234.56")).toBe("1234.56");
    expect(normalizeAmount("1234.5")).toBe("1234.50");
    expect(normalizeAmount("1.234")).toBe("1234.00");
    expect(normalizeAmount("99")).toBe("99.00");
    expect(normalizeAmount("abc")).toBeUndefined();
  });
});


/** Builds a minimal one-page PDF (Helvetica, one text line per entry) in memory. */
function minimalPdf(lines: string[]): Uint8Array {
  const esc = (t: string) => t.replace(/[\\()]/g, (c) => `\\${c}`);
  const content = lines
    .map((l, i) => `BT /F1 12 Tf 50 ${750 - i * 20} Td (${esc(l)}) Tj ET`)
    .join("\n");
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  objs.forEach((o, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) out += `${String(off).padStart(10, "0")} 00000 n \n`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(out);
}

describe("extractVisibleLayer", () => {
  it("reads the text layer of a real (in-memory) PDF", async () => {
    const r = await extractVisibleLayer(
      minimalPdf([
        "Rechnungsnummer: RE-2026-0042",
        "UID: ATU12345678",
        "Gesamtbetrag 1.440,00 EUR",
        `IBAN: ${AT_SPACED}`,
      ]),
    );
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.pageCount).toBe(1);
      expect(r.layer).toMatchObject({
        iban: AT,
        amountDue: "1440.00",
        invoiceNumber: "RE-2026-0042",
        vatId: "ATU12345678",
      });
    }
  });

  it("returns ok:false no_text_layer for a PDF without text", async () => {
    const r = await extractVisibleLayer(minimalPdf([]));
    expect(r).toMatchObject({ ok: false, reason: "no_text_layer" });
  });

  it("returns ok:false for garbage bytes and does not throw", async () => {
    const r = await extractVisibleLayer(new TextEncoder().encode("not a pdf at all"));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe("pdf_unreadable");
  });

  it("returns ok:false for empty input", async () => {
    const r = await extractVisibleLayer(new Uint8Array());
    expect(r.ok).toBe(false);
  });
});

describe("review regressions (text)", () => {
  const FOOTER = "Footer DE89370400440532013000";

  it("finds an attacker IBAN with double spaces next to a valid footer IBAN", () => {
    const r = parseVisibleText(`IBAN: DE12 5001  0517 0648 4898 90\n${FOOTER}`);
    expect(r.layer.iban).toBeUndefined();
    expect(r.problems.map((p) => p.code)).toContain("multiple_ibans");
    expect(r.ibanCandidates.map((c) => c.iban)).toEqual([
      "DE12500105170648489890",
      "DE89370400440532013000",
    ]);
  });

  it("finds a hyphenated IBAN", () => {
    const r = parseVisibleText("IBAN: DE12-5001-0517-0648-4898-90");
    expect(r.layer.iban).toBe("DE12500105170648489890");
  });

  it("finds an IBAN split across a line break", () => {
    const r = parseVisibleText("IBAN: DE12 5001 0517\n0648 4898 90");
    expect(r.layer.iban).toBe("DE12500105170648489890");
  });

  it("keeps a labelled IBAN failing mod-97 even when a valid one exists", () => {
    const r = parseVisibleText(`IBAN: DE00500105170648489890\n${FOOTER}`);
    expect(r.layer.iban).toBeUndefined();
    expect(r.problems.map((p) => p.code)).toContain("multiple_ibans");
  });

  it("does not read a German reference with letters as a DE IBAN", () => {
    const r = parseVisibleText(
      "Ref DE10000000086 Lieferung\nIBAN DE89370400440532013000",
    );
    expect(r.ibanCandidates.map((c) => c.iban)).toEqual([
      "DE89370400440532013000",
    ]);
    expect(r.layer.iban).toBe("DE89370400440532013000");
  });
});

describe("review regressions RR-5 (text)", () => {
  it("reads an IBAN with spaces inside the country/check digits", () => {
    expect(parseVisibleText("IBAN: DE 12 5001 0517 0648 4898 90").layer.iban).toBe(
      "DE12500105170648489890",
    );
  });
  it("flags an IBAN label whose value cannot be read", () => {
    const r = parseVisibleText("IBAN: DE89370400440532013000\nNeue IBAN: siehe Beiblatt");
    expect(r.layer.iban).toBeUndefined();
    expect(r.problems.map((p) => p.code)).toContain("unparsed_iban_label");
  });
});
