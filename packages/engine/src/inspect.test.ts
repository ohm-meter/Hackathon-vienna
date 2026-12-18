import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseInspectionReport } from "@rr/shared";
import { describe, expect, it } from "vitest";
import { inspectLayers, parseVendors } from "./inspect.js";

const root = join(__dirname, "../../..");
const vendors = parseVendors(
  JSON.parse(readFileSync(join(root, "fixtures/vendors.json"), "utf8")),
);

// Fictional demo vendor "Lieferant GmbH Demo" from fixtures/vendors.json.
const KNOWN_IBAN = "DE89370400440532013000";
const KNOWN_VAT = "DE123456789";
const ATTACKER_IBAN = "DE12500105170648489890"; // valid mod-97, not listed

const status = (r: ReturnType<typeof inspectLayers>, id: string) =>
  r.checks.find((c) => c.id === id)?.status;

describe("inspectLayers", () => {
  it("proposes pay for a clean invoice from a known vendor", () => {
    const r = inspectLayers({
      visual: { iban: "DE89 3704 0044 0532 0130 00", vatId: KNOWN_VAT, amountDue: "1190.00" },
      xml: { iban: KNOWN_IBAN, vatId: KNOWN_VAT, amountDue: "1190.00" },
      vendors,
    });
    expect(r.checks.every((c) => c.status === "pass")).toBe(true);
    expect(r.verdict).toBe("propose_pay");
  });

  it("holds the IBAN mismatch (same layers as sample-hold.json)", () => {
    const sample = parseInspectionReport(
      JSON.parse(
        readFileSync(join(root, "fixtures/reports/sample-hold.json"), "utf8"),
      ),
    );
    const r = inspectLayers({
      visual: sample.layers.visual,
      xml: sample.layers.xml,
      vendors,
    });
    expect(status(r, "iban-text-vs-xml")).toBe("fail");
    expect(status(r, "vendor-list")).toBe("fail");
    expect(r.verdict).toBe(sample.verdict);
    expect(r.verdict).toBe("hold");
  });

  it("holds when both layers carry the attacker IBAN for a known vendor", () => {
    const r = inspectLayers({
      visual: { iban: ATTACKER_IBAN, vatId: KNOWN_VAT },
      xml: { iban: ATTACKER_IBAN, vatId: KNOWN_VAT },
      vendors,
    });
    expect(status(r, "iban-text-vs-xml")).toBe("pass");
    expect(status(r, "vendor-list")).toBe("fail");
    expect(r.verdict).toBe("hold");
  });

  it("holds when a known vendor's VAT id comes with another vendor's IBAN", () => {
    const r = inspectLayers({
      visual: { iban: "AT611904300234573201" },
      xml: { iban: "AT611904300234573201", vatId: KNOWN_VAT },
      vendors,
    });
    expect(status(r, "vendor-list")).toBe("fail");
    expect(r.verdict).toBe("hold");
  });

  it("holds when an unknown VAT id uses a known vendor's IBAN", () => {
    const r = inspectLayers({
      visual: { iban: "AT611904300234573201" },
      xml: { iban: "AT611904300234573201", vatId: "DE999999999" },
      vendors,
    });
    const vendor = r.checks.find((c) => c.id === "vendor-list");
    expect(vendor?.status).toBe("fail");
    expect(vendor?.evidence).toMatch(/belongs to Musterhandel AT Demo/);
    expect(r.verdict).toBe("hold");
  });

  it.each(["visual", "xml"] as const)(
    "holds on multiple IBANs in the %s layer",
    (layer) => {
      const r = inspectLayers({
        visual: layer === "visual" ? { vatId: KNOWN_VAT } : { iban: KNOWN_IBAN },
        xml: layer === "xml" ? { vatId: KNOWN_VAT } : { iban: KNOWN_IBAN },
        problems: [
          { layer, code: "multiple_ibans", ibans: [KNOWN_IBAN, ATTACKER_IBAN] },
        ],
        vendors,
      });
      expect(status(r, `iban-unique-${layer}`)).toBe("fail");
      expect(r.verdict).toBe("hold");
    },
  );

  it("is unverifiable for an unknown vendor", () => {
    const r = inspectLayers({
      visual: { iban: ATTACKER_IBAN },
      xml: { iban: ATTACKER_IBAN, vatId: "ATU99999999" },
      vendors,
    });
    expect(status(r, "vendor-list")).toBe("not_checkable");
    expect(r.verdict).toBe("unverifiable");
  });

  it("is unverifiable, not propose_pay, when the XML layer is missing", () => {
    const r = inspectLayers({
      visual: { iban: KNOWN_IBAN, vatId: KNOWN_VAT },
      vendors,
    });
    expect(status(r, "iban-text-vs-xml")).toBe("not_checkable");
    expect(r.verdict).toBe("unverifiable");
  });

  it("holds on an IBAN that fails mod-97", () => {
    const r = inspectLayers({
      visual: { iban: "DE00370400440532013000" },
      xml: { iban: "DE00370400440532013000", vatId: KNOWN_VAT },
      vendors,
    });
    expect(status(r, "iban-mod97")).toBe("fail");
    expect(r.verdict).toBe("hold");
  });
});

describe("review regressions", () => {
  it("holds when visible and XML VAT ids name different vendors", () => {
    const r = inspectLayers({
      visual: { iban: "AT611904300234573201", vatId: KNOWN_VAT },
      xml: { iban: "AT611904300234573201", vatId: "ATU12345678" },
      vendors,
    });
    expect(status(r, "vatid-text-vs-xml")).toBe("fail");
    expect(r.verdict).toBe("hold");
  });

  it("is unverifiable when no VAT id ties a listed IBAN to the issuer", () => {
    const r = inspectLayers({
      visual: { iban: "AT611904300234573201" },
      xml: { iban: "AT611904300234573201" },
      vendors,
    });
    expect(status(r, "vendor-list")).toBe("not_checkable");
    expect(r.verdict).toBe("unverifiable");
  });
});

describe("amount text vs XML (RR-11)", () => {
  const layers = (visualAmount?: string, xmlAmount?: string) => ({
    visual: { iban: KNOWN_IBAN, vatId: KNOWN_VAT, amountDue: visualAmount },
    xml: { iban: KNOWN_IBAN, vatId: KNOWN_VAT, amountDue: xmlAmount },
    vendors,
  });

  it("holds when the page and the XML show different amounts", () => {
    const r = inspectLayers(layers("1190.00", "11900.00"));
    expect(status(r, "amount-text-vs-xml")).toBe("fail");
    expect(r.verdict).toBe("hold");
  });

  it("passes equal amounts, also written with one decimal", () => {
    const r = inspectLayers(layers("1190.5", "1190.50"));
    expect(status(r, "amount-text-vs-xml")).toBe("pass");
    expect(r.verdict).toBe("propose_pay");
  });

  it("a missing amount is not_checkable but does not block on its own", () => {
    const r = inspectLayers(layers(undefined, "1190.00"));
    expect(status(r, "amount-text-vs-xml")).toBe("not_checkable");
    expect(r.verdict).toBe("propose_pay");
  });
});

describe("parseVendors", () => {
  it("reads fixtures/vendors.json", () => {
    expect(vendors.length).toBeGreaterThanOrEqual(2);
  });
  it("rejects a malformed file", () => {
    expect(() => parseVendors({})).toThrow(/array/);
    expect(() => parseVendors([{ name: "x" }])).toThrow(/iban/);
  });
});
