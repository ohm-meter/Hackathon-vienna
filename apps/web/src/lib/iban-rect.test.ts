import { describe, expect, it } from "vitest";
import { findIbanRect, ibansDiffer, normalizeIban } from "./iban-rect";

describe("iban rect", () => {
  it("normalizes spacing", () => {
    expect(normalizeIban("de89 3704 0044 0532 0130 00")).toBe(
      "DE89370400440532013000",
    );
  });

  it("finds an IBAN split across glyphs on one line", () => {
    const rect = findIbanRect(
      [
        { str: "IBAN DE89 3704 ", x: 10, y: 40, width: 80, height: 12 },
        { str: "0044 0532 0130 00", x: 90, y: 41, width: 110, height: 12 },
        { str: "Betrag", x: 10, y: 80, width: 40, height: 12 },
      ],
      "DE89 3704 0044 0532 0130 00",
    );
    expect(rect).toEqual({ x: 10, y: 40, width: 190, height: 13 });
  });

  it("returns null when the IBAN is absent", () => {
    expect(
      findIbanRect(
        [{ str: "Rechnung 1", x: 0, y: 0, width: 20, height: 10 }],
        "DE12500105170648489890",
      ),
    ).toBeNull();
  });

  it("treats hyphenated and dotted copies as the same IBAN", () => {
    expect(normalizeIban("de89-3704-0044-0532-0130-00")).toBe(
      "DE89370400440532013000",
    );
    expect(
      ibansDiffer(
        "DE89-3704-0044-0532-0130-00",
        "DE89 3704 0044 0532 0130 00",
      ),
    ).toBe(false);
    expect(
      ibansDiffer("DE89.3704.0044.0532.0130.00", "DE89370400440532013000"),
    ).toBe(false);
    expect(
      findIbanRect(
        [
          {
            str: "IBAN DE89-3704-0044-0532-0130-00",
            x: 4,
            y: 8,
            width: 200,
            height: 12,
          },
        ],
        "DE89 3704 0044 0532 0130 00",
      ),
    ).toEqual({ x: 4, y: 8, width: 200, height: 12 });
  });

  it("treats the sample-hold pair as a mismatch", () => {
    expect(
      ibansDiffer(
        "DE89 3704 0044 0532 0130 00",
        "DE12500105170648489890",
      ),
    ).toBe(true);
    expect(ibansDiffer("DE89 3704", "de893704")).toBe(false);
  });
});
