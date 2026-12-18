import { describe, expect, it } from "vitest";
import { previewMark } from "./preview-mark";

describe("preview mark", () => {
  it("marks an IBAN mismatch in red and a VAT mismatch in orange", () => {
    expect(
      previewMark({
        layers: {
          visual: { iban: "DE89370400440532013000", vatId: "DE123456789" },
          xml: { iban: "DE12500105170648489890", vatId: "DE123456789" },
        },
      }),
    ).toEqual({ tone: "red", symbol: "!", needle: "DE89370400440532013000" });

    expect(
      previewMark({
        layers: {
          visual: { iban: "DE89370400440532013000", vatId: "DE999999999" },
          xml: { iban: "DE89370400440532013000", vatId: "DE123456789" },
        },
      }),
    ).toEqual({ tone: "orange", symbol: "!", needle: "DE999999999" });
  });
});
