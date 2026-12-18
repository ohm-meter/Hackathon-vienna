/**
 * Test-only: builds FICTIONAL Factur-X-style PDFs (visible text + embedded
 * CII XML) so the pipeline can be tested before the real fixture PDFs exist.
 * Not exported from the package root; import "@rr/engine/testing".
 */
import { AFRelationship, PDFDocument, StandardFonts } from "pdf-lib";

export type CiiOptions = {
  invoiceNumber?: string;
  sellerVatId?: string;
  /** One entry per payment-means block. */
  payeeIbans?: string[];
  amountDue?: string;
};

export function ciiInvoiceXml(o: CiiOptions = {}): string {
  const number = o.invoiceNumber ?? "INV-2026-0042";
  const vat = o.sellerVatId ?? "DE123456789";
  const amount = o.amountDue ?? "1190.00";
  const ibans = o.payeeIbans ?? ["DE89370400440532013000"];
  const paymentMeans = ibans
    .map(
      (iban) => `
      <ram:SpecifiedTradeSettlementPaymentMeans>
        <ram:TypeCode>58</ram:TypeCode>
        <ram:PayeePartyCreditorFinancialAccount><ram:IBANID>${iban}</ram:IBANID></ram:PayeePartyCreditorFinancialAccount>
      </ram:SpecifiedTradeSettlementPaymentMeans>`,
    )
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice
  xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100"
  xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100"
  xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">
  <rsm:ExchangedDocumentContext>
    <ram:GuidelineSpecifiedDocumentContextParameter><ram:ID>urn:cen.eu:en16931:2017</ram:ID></ram:GuidelineSpecifiedDocumentContextParameter>
  </rsm:ExchangedDocumentContext>
  <rsm:ExchangedDocument>
    <ram:ID>${number}</ram:ID>
    <ram:TypeCode>380</ram:TypeCode>
    <ram:IssueDateTime><udt:DateTimeString format="102">20261201</udt:DateTimeString></ram:IssueDateTime>
  </rsm:ExchangedDocument>
  <rsm:SupplyChainTradeTransaction>
    <ram:ApplicableHeaderTradeAgreement>
      <ram:SellerTradeParty>
        <ram:Name>Lieferant GmbH Demo</ram:Name>
        <ram:PostalTradeAddress><ram:CountryID>DE</ram:CountryID></ram:PostalTradeAddress>
        <ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">${vat}</ram:ID></ram:SpecifiedTaxRegistration>
      </ram:SellerTradeParty>
      <ram:BuyerTradeParty><ram:Name>Beispielkunde Fiktiv AG</ram:Name></ram:BuyerTradeParty>
    </ram:ApplicableHeaderTradeAgreement>
    <ram:ApplicableHeaderTradeDelivery/>
    <ram:ApplicableHeaderTradeSettlement>
      <ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>${paymentMeans}
      <ram:SpecifiedTradeSettlementHeaderMonetarySummation>
        <ram:GrandTotalAmount>${amount}</ram:GrandTotalAmount>
        <ram:DuePayableAmount>${amount}</ram:DuePayableAmount>
      </ram:SpecifiedTradeSettlementHeaderMonetarySummation>
    </ram:ApplicableHeaderTradeSettlement>
  </rsm:SupplyChainTradeTransaction>
</rsm:CrossIndustryInvoice>`;
}

export type InvoicePdfOptions = {
  /** Lines drawn on the page (the visible layer). */
  lines: string[];
  /** Embedded as factur-x.xml when given. */
  xml?: string;
  /** Further embedded files, e.g. a second invoice XML. */
  extraAttachments?: { name: string; content: string }[];
};

/** Fixed timestamp: the same options always give byte-identical PDFs. */
const FIXED_DATE = new Date("2026-12-01T09:00:00.000Z");

export async function makeInvoicePdf(o: InvoicePdfOptions): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setCreationDate(FIXED_DATE);
  doc.setModificationDate(FIXED_DATE);
  const page = doc.addPage();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  o.lines.forEach((line, i) =>
    page.drawText(line, { x: 50, y: 760 - i * 18, font, size: 11 }),
  );
  if (o.xml !== undefined) {
    await doc.attach(new TextEncoder().encode(o.xml), "factur-x.xml", {
      mimeType: "text/xml",
      afRelationship: AFRelationship.Alternative,
      creationDate: FIXED_DATE,
      modificationDate: FIXED_DATE,
    });
  }
  for (const a of o.extraAttachments ?? []) {
    await doc.attach(new TextEncoder().encode(a.content), a.name, {
      mimeType: "text/xml",
      afRelationship: AFRelationship.Alternative,
      creationDate: FIXED_DATE,
      modificationDate: FIXED_DATE,
    });
  }
  return doc.save({ updateFieldAppearances: false });
}

/** Visible lines of a fictional invoice. */
export function visibleLines(o: {
  iban: string;
  vatId?: string;
  invoiceNumber?: string;
  amount?: string;
}): string[] {
  return [
    "Lieferant GmbH Demo (fiktiv)",
    `USt-IdNr.: ${o.vatId ?? "DE123456789"}`,
    `Rechnungsnummer: ${o.invoiceNumber ?? "INV-2026-0042"}`,
    `Zahlbetrag: ${o.amount ?? "1.190,00"} EUR`,
    `IBAN: ${o.iban}`,
  ];
}
