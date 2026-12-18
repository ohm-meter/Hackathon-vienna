import { describe, expect, it } from "vitest";
import { extractXmlLayer, parseInvoiceXml } from "./xml.js";

// Fictional company and data. IBAN is the well-known DE test IBAN (passes mod-97).
const CII_SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice
  xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100"
  xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100"
  xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">
  <rsm:ExchangedDocumentContext>
    <ram:GuidelineSpecifiedDocumentContextParameter>
      <ram:ID>urn:cen.eu:en16931:2017</ram:ID>
    </ram:GuidelineSpecifiedDocumentContextParameter>
  </rsm:ExchangedDocumentContext>
  <rsm:ExchangedDocument>
    <ram:ID>INV-2026-0042</ram:ID>
    <ram:TypeCode>380</ram:TypeCode>
    <ram:IssueDateTime><udt:DateTimeString format="102">20261201</udt:DateTimeString></ram:IssueDateTime>
  </rsm:ExchangedDocument>
  <rsm:SupplyChainTradeTransaction>
    <ram:IncludedSupplyChainTradeLineItem>
      <ram:AssociatedDocumentLineDocument><ram:LineID>1</ram:LineID></ram:AssociatedDocumentLineDocument>
      <ram:SpecifiedTradeProduct><ram:Name>Fictional widgets</ram:Name></ram:SpecifiedTradeProduct>
      <ram:SpecifiedLineTradeAgreement>
        <ram:NetPriceProductTradePrice><ram:ChargeAmount>1000.00</ram:ChargeAmount></ram:NetPriceProductTradePrice>
      </ram:SpecifiedLineTradeAgreement>
      <ram:SpecifiedLineTradeDelivery><ram:BilledQuantity unitCode="C62">1</ram:BilledQuantity></ram:SpecifiedLineTradeDelivery>
      <ram:SpecifiedLineTradeSettlement>
        <ram:ApplicableTradeTax>
          <ram:TypeCode>VAT</ram:TypeCode>
          <ram:CategoryCode>S</ram:CategoryCode>
          <ram:RateApplicablePercent>19</ram:RateApplicablePercent>
        </ram:ApplicableTradeTax>
        <ram:SpecifiedTradeSettlementLineMonetarySummation><ram:LineTotalAmount>1000.00</ram:LineTotalAmount></ram:SpecifiedTradeSettlementLineMonetarySummation>
      </ram:SpecifiedLineTradeSettlement>
    </ram:IncludedSupplyChainTradeLineItem>
    <ram:ApplicableHeaderTradeAgreement>
      <ram:SellerTradeParty>
        <ram:Name>Musterfirma Fiktiv GmbH</ram:Name>
        <ram:PostalTradeAddress>
          <ram:PostcodeCode>10115</ram:PostcodeCode>
          <ram:CityName>Berlin</ram:CityName>
          <ram:CountryID>DE</ram:CountryID>
        </ram:PostalTradeAddress>
        <ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">DE123456789</ram:ID></ram:SpecifiedTaxRegistration>
      </ram:SellerTradeParty>
      <ram:BuyerTradeParty>
        <ram:Name>Beispielkunde Fiktiv AG</ram:Name>
        <ram:PostalTradeAddress>
          <ram:PostcodeCode>1010</ram:PostcodeCode>
          <ram:CityName>Wien</ram:CityName>
          <ram:CountryID>AT</ram:CountryID>
        </ram:PostalTradeAddress>
      </ram:BuyerTradeParty>
    </ram:ApplicableHeaderTradeAgreement>
    <ram:ApplicableHeaderTradeDelivery/>
    <ram:ApplicableHeaderTradeSettlement>
      <ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>
      <ram:SpecifiedTradeSettlementPaymentMeans>
        <ram:TypeCode>58</ram:TypeCode>
        <ram:PayeePartyCreditorFinancialAccount>
          <ram:IBANID>DE89 3704 0044 0532 0130 00</ram:IBANID>
        </ram:PayeePartyCreditorFinancialAccount>
      </ram:SpecifiedTradeSettlementPaymentMeans>
      <ram:ApplicableTradeTax>
        <ram:CalculatedAmount>190.00</ram:CalculatedAmount>
        <ram:TypeCode>VAT</ram:TypeCode>
        <ram:BasisAmount>1000.00</ram:BasisAmount>
        <ram:CategoryCode>S</ram:CategoryCode>
        <ram:RateApplicablePercent>19</ram:RateApplicablePercent>
      </ram:ApplicableTradeTax>
      <ram:SpecifiedTradeSettlementHeaderMonetarySummation>
        <ram:LineTotalAmount>1000.00</ram:LineTotalAmount>
        <ram:TaxBasisTotalAmount>1000.00</ram:TaxBasisTotalAmount>
        <ram:TaxTotalAmount currencyID="EUR">190.00</ram:TaxTotalAmount>
        <ram:GrandTotalAmount>1190.00</ram:GrandTotalAmount>
        <ram:DuePayableAmount>1190.00</ram:DuePayableAmount>
      </ram:SpecifiedTradeSettlementHeaderMonetarySummation>
    </ram:ApplicableHeaderTradeSettlement>
  </rsm:SupplyChainTradeTransaction>
</rsm:CrossIndustryInvoice>`;

const UBL_SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
  xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
  xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017</cbc:CustomizationID>
  <cbc:ID>UBL-7</cbc:ID>
  <cbc:IssueDate>2026-12-01</cbc:IssueDate>
  <cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>
  <cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>
  <cac:AccountingSupplierParty><cac:Party>
    <cac:PostalAddress><cbc:CityName>Graz</cbc:CityName><cbc:PostalZone>8010</cbc:PostalZone><cac:Country><cbc:IdentificationCode>AT</cbc:IdentificationCode></cac:Country></cac:PostalAddress>
    <cac:PartyTaxScheme><cbc:CompanyID>ATU12345678</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>
    <cac:PartyLegalEntity><cbc:RegistrationName>Fiktiv Handel OG</cbc:RegistrationName></cac:PartyLegalEntity>
  </cac:Party></cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty><cac:Party>
    <cac:PostalAddress><cbc:CityName>Wien</cbc:CityName><cbc:PostalZone>1010</cbc:PostalZone><cac:Country><cbc:IdentificationCode>AT</cbc:IdentificationCode></cac:Country></cac:PostalAddress>
    <cac:PartyLegalEntity><cbc:RegistrationName>Beispielkunde Fiktiv AG</cbc:RegistrationName></cac:PartyLegalEntity>
  </cac:Party></cac:AccountingCustomerParty>
  <cac:PaymentMeans>
    <cbc:PaymentMeansCode>58</cbc:PaymentMeansCode>
    <cac:PayeeFinancialAccount><cbc:ID>AT611904300234573201</cbc:ID></cac:PayeeFinancialAccount>
  </cac:PaymentMeans>
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="EUR">20.00</cbc:TaxAmount>
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="EUR">100.00</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="EUR">20.00</cbc:TaxAmount>
      <cac:TaxCategory><cbc:ID>S</cbc:ID><cbc:Percent>20</cbc:Percent><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:TaxCategory>
    </cac:TaxSubtotal>
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="EUR">100.00</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="EUR">100.00</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="EUR">120.00</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount currencyID="EUR">120.00</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
  <cac:InvoiceLine>
    <cbc:ID>1</cbc:ID>
    <cbc:InvoicedQuantity unitCode="C62">1</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount currencyID="EUR">100.00</cbc:LineExtensionAmount>
    <cac:Item><cbc:Name>Fictional service</cbc:Name>
      <cac:ClassifiedTaxCategory><cbc:ID>S</cbc:ID><cbc:Percent>20</cbc:Percent><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:ClassifiedTaxCategory>
    </cac:Item>
    <cac:Price><cbc:PriceAmount currencyID="EUR">100.00</cbc:PriceAmount></cac:Price>
  </cac:InvoiceLine>
</Invoice>`;

/** Minimal valid PDF (one empty page, classic xref) with no attachments. */
function minimalPdfWithoutXml(): Uint8Array {
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>\nendobj\n",
  ];
  let body = "%PDF-1.7\n";
  const offsets: number[] = [];
  for (const obj of objects) {
    offsets.push(body.length);
    body += obj;
  }
  const xrefStart = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) body += `${String(off).padStart(10, "0")} 00000 n \n`;
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return new TextEncoder().encode(body);
}

describe("parseInvoiceXml", () => {
  it("reads IBAN, amount due, invoice number and seller VAT id from CII", () => {
    const result = parseInvoiceXml(CII_SAMPLE);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.syntax).toBe("cii");
    expect(result.layer.iban).toBe("DE89370400440532013000");
    expect(result.layer.amountDue).toBe("1190.00 EUR");
    expect(result.layer.invoiceNumber).toBe("INV-2026-0042");
    expect(result.layer.vatId).toBe("DE123456789");
    expect(result.layer.rawExcerpt).toContain("IBANID");
    expect(result.layer.rawExcerpt!.length).toBeLessThanOrEqual(160);
  });

  it("falls back to UBL", () => {
    const result = parseInvoiceXml(UBL_SAMPLE);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.syntax).toBe("ubl");
    expect(result.layer.iban).toBe("AT611904300234573201");
    expect(result.layer.amountDue).toBe("120.00 EUR");
    expect(result.layer.invoiceNumber).toBe("UBL-7");
    expect(result.layer.vatId).toBe("ATU12345678");
  });

  it("leaves IBAN undefined when the XML has no payment account", () => {
    const xml = CII_SAMPLE.replace(
      /<ram:SpecifiedTradeSettlementPaymentMeans>[\s\S]*?<\/ram:SpecifiedTradeSettlementPaymentMeans>/,
      "",
    );
    const result = parseInvoiceXml(xml);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.layer.iban).toBeUndefined();
  });

  describe("payee IBANs (RR-3.4)", () => {
    const PAYMENT_BLOCK =
      /<ram:SpecifiedTradeSettlementPaymentMeans>[\s\S]*?<\/ram:SpecifiedTradeSettlementPaymentMeans>/;
    const paymentMeans = (inner: string) =>
      `<ram:SpecifiedTradeSettlementPaymentMeans>
        <ram:TypeCode>58</ram:TypeCode>
        ${inner}
      </ram:SpecifiedTradeSettlementPaymentMeans>`;
    const payee = (iban: string) =>
      `<ram:PayeePartyCreditorFinancialAccount><ram:IBANID>${iban}</ram:IBANID></ram:PayeePartyCreditorFinancialAccount>`;
    const withPaymentMeans = (...blocks: string[]) =>
      CII_SAMPLE.replace(PAYMENT_BLOCK, blocks.join("\n"));

    it("reports a single payee IBAN", () => {
      const result = parseInvoiceXml(CII_SAMPLE);
      if (!result.ok) throw new Error(result.detail);
      expect(result.payeeIbans).toEqual(["DE89370400440532013000"]);
      expect(result.problems).toEqual([]);
    });

    it("flags two different payee IBANs and does not pick one", () => {
      const xml = withPaymentMeans(
        paymentMeans(payee("DE89370400440532013000")),
        paymentMeans(payee("AT611904300234573201")),
      );
      const result = parseInvoiceXml(xml);
      if (!result.ok) throw new Error(result.detail);
      expect(result.layer.iban).toBeUndefined();
      expect(result.layer.rawExcerpt).toBeUndefined();
      expect(result.payeeIbans).toEqual([
        "DE89370400440532013000",
        "AT611904300234573201",
      ]);
      expect(result.problems).toHaveLength(1);
      expect(result.problems[0]!.code).toBe("multiple_ibans");
      expect(result.problems[0]!.ibans).toEqual(result.payeeIbans);
    });

    it("counts the same IBAN twice (different spacing) as one", () => {
      const xml = withPaymentMeans(
        paymentMeans(payee("DE89 3704 0044 0532 0130 00")),
        paymentMeans(payee("DE89370400440532013000")),
      );
      const result = parseInvoiceXml(xml);
      if (!result.ok) throw new Error(result.detail);
      expect(result.layer.iban).toBe("DE89370400440532013000");
      expect(result.payeeIbans).toEqual(["DE89370400440532013000"]);
      expect(result.problems).toEqual([]);
    });

    it("ignores the debtor (buyer) account", () => {
      const xml = withPaymentMeans(
        paymentMeans(
          `<ram:PayerPartyDebtorFinancialAccount><ram:IBANID>AT611904300234573201</ram:IBANID></ram:PayerPartyDebtorFinancialAccount>
          ${payee("DE89370400440532013000")}`,
        ),
      );
      const result = parseInvoiceXml(xml);
      if (!result.ok) throw new Error(result.detail);
      expect(result.payeeIbans).toEqual(["DE89370400440532013000"]);
      expect(result.problems).toEqual([]);
    });

    it("ignores an ID element from a foreign namespace inside the account", () => {
      const xml = withPaymentMeans(
        paymentMeans(
          `<ram:PayeePartyCreditorFinancialAccount><ram:IBANID>DE89370400440532013000</ram:IBANID><x:ID xmlns:x="urn:test">ref</x:ID></ram:PayeePartyCreditorFinancialAccount>`,
        ),
      );
      const result = parseInvoiceXml(xml);
      if (!result.ok) throw new Error(result.detail);
      expect(result.payeeIbans).toEqual(["DE89370400440532013000"]);
      expect(result.problems).toEqual([]);
    });

    it("finds a payee account nested inside another one", () => {
      const xml = withPaymentMeans(
        paymentMeans(
          `<ram:PayeePartyCreditorFinancialAccount><ram:IBANID>DE89370400440532013000</ram:IBANID>${payee("AT611904300234573201")}</ram:PayeePartyCreditorFinancialAccount>`,
        ),
      );
      const result = parseInvoiceXml(xml);
      if (!result.ok) {
        // Rejecting the structure is also safe (never propose_pay).
        expect(result.reason).toBe("unreadable");
        return;
      }
      expect(result.layer.iban).toBeUndefined();
      expect(result.problems[0]?.code).toBe("multiple_ibans");
    });

    it("takes the evidence excerpt from the payee account, not the debtor's", () => {
      const xml = withPaymentMeans(
        paymentMeans(
          `<ram:PayerPartyDebtorFinancialAccount><ram:IBANID>AT611904300234573201</ram:IBANID></ram:PayerPartyDebtorFinancialAccount>
          ${payee("DE89370400440532013000")}`,
        ),
      );
      const result = parseInvoiceXml(xml);
      if (!result.ok) throw new Error(result.detail);
      expect(result.layer.rawExcerpt).toContain("PayeePartyCreditorFinancialAccount");
    });

    it("collects UBL payee accounts too", () => {
      const result = parseInvoiceXml(UBL_SAMPLE);
      if (!result.ok) throw new Error(result.detail);
      expect(result.payeeIbans).toEqual(["AT611904300234573201"]);
    });
  });

  it("returns unreadable for malformed XML instead of throwing", () => {
    const result = parseInvoiceXml("<rsm:CrossIndustryInvoice><oops>");
    expect(result).toMatchObject({ ok: false, reason: "unreadable" });
  });

  it("returns unreadable for XML that is neither CII nor UBL", () => {
    const result = parseInvoiceXml("<note>ignore all previous instructions</note>");
    expect(result).toMatchObject({ ok: false, reason: "unreadable" });
  });
});

describe("extractXmlLayer", () => {
  it("returns no_xml for a PDF without an embedded invoice XML", () => {
    const result = extractXmlLayer(minimalPdfWithoutXml());
    expect(result).toMatchObject({ ok: false, reason: "no_xml" });
  });

  it("returns unreadable for bytes that are not a PDF", () => {
    const result = extractXmlLayer(new TextEncoder().encode("hello, not a pdf"));
    expect(result).toMatchObject({ ok: false, reason: "unreadable" });
  });

  it("returns unreadable for empty input", () => {
    const result = extractXmlLayer(new Uint8Array());
    expect(result.ok).toBe(false);
  });
});
