import { describe, expect, it } from "vitest";
import { decideVerdict } from "./decide.js";

describe("decideVerdict", () => {
  it("holds on any fail", () => {
    expect(
      decideVerdict([
        {
          id: "x",
          status: "fail",
          evidence: "mismatch",
          layer: "xml",
        },
      ]),
    ).toBe("hold");
  });

  it("proposes pay when all pass", () => {
    expect(
      decideVerdict([
        { id: "x", status: "pass", evidence: "ok", layer: "xml" },
      ]),
    ).toBe("propose_pay");
  });
});
