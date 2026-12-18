import type { CheckResult } from "@rr/shared";
import { describe, expect, it } from "vitest";
import { decideVerdict } from "./decide.js";

const pass = (id: string): CheckResult => ({
  id,
  status: "pass",
  evidence: "ok",
  layer: "system",
});
const corePass = [
  pass("iban-text-vs-xml"),
  pass("iban-mod97"),
  pass("vendor-list"),
];

describe("decideVerdict", () => {
  it("holds on any fail", () => {
    expect(
      decideVerdict([
        ...corePass,
        { id: "x", status: "fail", evidence: "mismatch", layer: "xml" },
      ]),
    ).toBe("hold");
  });

  it("proposes pay when all core checks pass", () => {
    expect(decideVerdict(corePass)).toBe("propose_pay");
  });

  it("is unverifiable when a core check is not_checkable", () => {
    expect(
      decideVerdict([
        pass("iban-text-vs-xml"),
        pass("iban-mod97"),
        {
          id: "vendor-list",
          status: "not_checkable",
          evidence: "unknown vendor",
          layer: "vendor",
        },
      ]),
    ).toBe("unverifiable");
  });

  it("is unverifiable when a core check is missing", () => {
    expect(decideVerdict([pass("iban-text-vs-xml")])).toBe("unverifiable");
  });

  it("does not block on a non-core not_checkable check (P1 VIES)", () => {
    expect(
      decideVerdict([
        ...corePass,
        {
          id: "vies-vat",
          status: "not_checkable",
          evidence: "VIES not in P0 scope",
          layer: "system",
        },
      ]),
    ).toBe("propose_pay");
  });

  it("is unverifiable when a core check is duplicated with a contradicting result", () => {
    expect(
      decideVerdict([
        ...corePass,
        {
          id: "vendor-list",
          status: "not_checkable",
          evidence: "dup",
          layer: "vendor",
        },
      ]),
    ).toBe("unverifiable");
  });
});
