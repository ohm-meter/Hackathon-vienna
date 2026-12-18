import { describe, expect, it } from "vitest";
import { ibansEqual, isValidIbanMod97, normalizeIban } from "./iban.js";

describe("iban", () => {
  it("validates known example IBANs", () => {
    expect(isValidIbanMod97("DE89 3704 0044 0532 0130 00")).toBe(true);
    expect(isValidIbanMod97("DE12500105170648489890")).toBe(true);
    expect(isValidIbanMod97("DE00")).toBe(false);
  });

  it("compares normalized", () => {
    expect(
      ibansEqual("DE89 3704 0044 0532 0130 00", "DE89370400440532013000"),
    ).toBe(true);
    expect(normalizeIban("at61 1904 3002 3457 3201")).toBe(
      "AT611904300234573201",
    );
  });
});
