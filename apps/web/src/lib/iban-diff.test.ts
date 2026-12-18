import { describe, expect, it } from "vitest";
import { ibanDiff } from "./iban-diff";

const text = (row: { char: string }[][]) => row.map((g) => g.map((c) => c.char).join("")).join(" ");
const marks = (row: { differs: boolean }[][]) =>
  row.map((g) => g.map((c) => (c.differs ? "^" : ".")).join("")).join(" ");

describe("ibanDiff", () => {
  it("groups in fours and marks differing characters", () => {
    const d = ibanDiff("DE89 3704 0044 0532 0130 00", "DE12500105170648489890")!;
    expect(text(d.visual)).toBe("DE89 3704 0044 0532 0130 00");
    expect(text(d.xml)).toBe("DE12 5001 0517 0648 4898 90");
    expect(marks(d.visual).startsWith("..^^ ")).toBe(true);
  });

  it("marks only the changed digit", () => {
    const d = ibanDiff("DE89370400440532013000", "DE89370400440532013001")!;
    expect(marks(d.xml)).toBe(".... .... .... .... .... .^");
  });

  it("handles different lengths: extra characters are marked", () => {
    const d = ibanDiff("AT611904300234573201", "AT6119043002345732019")!;
    expect(marks(d.xml).endsWith("^")).toBe(true);
    expect(marks(d.visual)).not.toContain("^");
  });

  it("returns null when one is missing or both are the same (ignoring spaces and case)", () => {
    expect(ibanDiff(undefined, "DE89370400440532013000")).toBeNull();
    expect(ibanDiff("de89 3704 0044 0532 0130 00", "DE89370400440532013000")).toBeNull();
  });
});
