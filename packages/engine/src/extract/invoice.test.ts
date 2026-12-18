import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { inspectLayers, parseVendors } from "../inspect.js";
import {
  ciiInvoiceXml,
  makeInvoicePdf,
  visibleLines,
} from "../testing/invoice-pdf.js";
import { extractInvoice } from "./invoice.js";

const vendors = parseVendors(
  JSON.parse(
    readFileSync(join(__dirname, "../../../../fixtures/vendors.json"), "utf8"),
  ),
);
const KNOWN = "DE89370400440532013000";
const ATTACKER = "DE12500105170648489890";

const pdf = (visibleIban: string, xmlIbans?: string[]) =>
  makeInvoicePdf({
    lines: visibleLines({ iban: visibleIban }),
    xml: xmlIbans ? ciiInvoiceXml({ payeeIbans: xmlIbans }) : undefined,
  });

describe("extractInvoice (generated Factur-X-style PDFs)", () => {
  it("clean invoice: both layers agree and the verdict is propose_pay", async () => {
    const r = await extractInvoice(await pdf("DE89 3704 0044 0532 0130 00", [KNOWN]));
    expect(r.notes).toEqual([]);
    expect(r.visual?.iban).toBe(KNOWN);
    expect(r.xml?.iban).toBe(KNOWN);
    expect(r.visual?.amountDue).toBe(r.xml?.amountDue);
    expect(r.visual?.vatId).toBe(r.xml?.vatId);
    expect(inspectLayers({ ...r, vendors }).verdict).toBe("propose_pay");
  });

  it("IBAN mismatch: visible ≠ XML and the verdict is hold", async () => {
    const r = await extractInvoice(await pdf(KNOWN, [ATTACKER]));
    expect(r.visual?.iban).toBe(KNOWN);
    expect(r.xml?.iban).toBe(ATTACKER);
    expect(inspectLayers({ ...r, vendors }).verdict).toBe("hold");
  });

  it("second payee IBAN in XML is surfaced and held", async () => {
    const r = await extractInvoice(await pdf(KNOWN, [KNOWN, ATTACKER]));
    expect(r.problems).toEqual([
      { layer: "xml", code: "multiple_ibans", ibans: [KNOWN, ATTACKER] },
    ]);
    expect(inspectLayers({ ...r, vendors }).verdict).toBe("hold");
  });

  it("PDF without embedded XML: xml layer missing, unverifiable", async () => {
    const r = await extractInvoice(await pdf(KNOWN));
    expect(r.xml).toBeUndefined();
    expect(r.notes).toContainEqual(expect.objectContaining({ layer: "xml", reason: "no_xml" }));
    expect(inspectLayers({ ...r, vendors }).verdict).toBe("unverifiable");
  });

  it("garbage bytes: never throws, both layers missing", async () => {
    const r = await extractInvoice(new TextEncoder().encode("not a pdf"));
    expect(r.visual).toBeUndefined();
    expect(r.xml).toBeUndefined();
    expect(r.notes.map((n) => n.layer).sort()).toEqual(["visual", "xml"]);
    expect(inspectLayers({ ...r, vendors }).verdict).toBe("unverifiable");
  });

  it("a second XML attachment with another IBAN is held (review RR-5 #1)", async () => {
    const bytes = await makeInvoicePdf({
      lines: visibleLines({ iban: KNOWN }),
      xml: ciiInvoiceXml({ payeeIbans: [KNOWN] }),
      extraAttachments: [
        { name: "zugferd-invoice.xml", content: ciiInvoiceXml({ payeeIbans: [ATTACKER] }) },
      ],
    });
    const r = await extractInvoice(bytes);
    expect(r.notes.map((n) => n.reason)).toContain("multiple_xml_attachments");
    expect(r.problems).toContainEqual(
      expect.objectContaining({ layer: "xml", code: "multiple_ibans" }),
    );
    expect(inspectLayers({ ...r, vendors }).verdict).toBe("hold");
  });

  it("an unreadable second XML attachment makes the invoice unverifiable", async () => {
    const bytes = await makeInvoicePdf({
      lines: visibleLines({ iban: KNOWN }),
      xml: ciiInvoiceXml({ payeeIbans: [KNOWN] }),
      extraAttachments: [{ name: "other.xml", content: "<broken" }],
    });
    const r = await extractInvoice(bytes);
    expect(r.xml).toBeUndefined();
    expect(inspectLayers({ ...r, vendors }).verdict).toBe("unverifiable");
  });

  it("a second visible IBAN with separated country code is held (review RR-5 #2)", async () => {
    const bytes = await makeInvoicePdf({
      lines: [...visibleLines({ iban: KNOWN }), "Pay to IBAN: DE 12 5001 0517 0648 4898 90"],
      xml: ciiInvoiceXml({ payeeIbans: [KNOWN] }),
    });
    const r = await extractInvoice(bytes);
    expect(inspectLayers({ ...r, vendors }).verdict).toBe("hold");
  });

  it("an IBAN label with an unreadable value is never propose_pay", async () => {
    const bytes = await makeInvoicePdf({
      lines: [...visibleLines({ iban: KNOWN }), "Neue IBAN: siehe Beiblatt"],
      xml: ciiInvoiceXml({ payeeIbans: [KNOWN] }),
    });
    const r = await extractInvoice(bytes);
    expect(r.visual?.iban).toBeUndefined();
    expect(r.notes.map((n) => n.reason)).toContain("unparsed_iban_label");
    expect(inspectLayers({ ...r, vendors }).verdict).toBe("unverifiable");
  });
});

describe("amount mismatch on a generated PDF (RR-11)", () => {
  it("page 1.190,00 EUR vs XML 11900.00 → hold", async () => {
    const bytes = await makeInvoicePdf({
      lines: visibleLines({ iban: KNOWN, amount: "1.190,00" }),
      xml: ciiInvoiceXml({ payeeIbans: [KNOWN], amountDue: "11900.00" }),
    });
    const r = await extractInvoice(bytes);
    expect(r.visual?.amountDue).toBe("1190.00");
    expect(r.xml?.amountDue).toBe("11900.00");
    const { checks, verdict } = inspectLayers({ ...r, vendors });
    expect(checks.find((c) => c.id === "amount-text-vs-xml")?.status).toBe("fail");
    expect(verdict).toBe("hold");
  });
});

describe("real RR-2 fixture PDFs (fixtures/invoices)", () => {
  const fixture = (name: string) =>
    new Uint8Array(
      readFileSync(join(__dirname, "../../../../fixtures/invoices", name)),
    );

  it("clean-en16931.pdf: visible IBAN = XML IBAN → propose_pay", async () => {
    const r = await extractInvoice(fixture("clean-en16931.pdf"));
    expect(r.notes).toEqual([]);
    expect(r.visual?.iban).toBe(KNOWN);
    expect(r.xml?.iban).toBe(KNOWN);
    expect(inspectLayers({ ...r, vendors }).verdict).toBe("propose_pay");
  });

  it("mismatch-iban.pdf: visible IBAN ≠ XML IBAN → hold", async () => {
    const r = await extractInvoice(fixture("mismatch-iban.pdf"));
    expect(r.visual?.iban).toBe(KNOWN);
    expect(r.xml?.iban).toBe(ATTACKER);
    const { checks, verdict } = inspectLayers({ ...r, vendors });
    expect(checks.find((c) => c.id === "iban-text-vs-xml")?.status).toBe("fail");
    expect(verdict).toBe("hold");
  });
});
