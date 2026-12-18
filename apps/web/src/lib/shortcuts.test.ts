import { describe, expect, it } from "vitest";
import { shortcutFor, stepSelection, type KeyLike } from "./shortcuts";

const key = (k: string, extra: Partial<KeyLike> = {}): KeyLike => ({
  key: k, altKey: false, ctrlKey: false, metaKey: false, target: { tagName: "BODY" }, ...extra,
});

describe("shortcutFor", () => {
  it("maps j/k/p/h", () => {
    expect(["j", "k", "p", "h"].map((k) => shortcutFor(key(k)))).toEqual([
      "next", "prev", "propose", "hold",
    ]);
  });
  it("ignores other keys, modifiers and typing", () => {
    expect(shortcutFor(key("x"))).toBeNull();
    expect(shortcutFor(key("p", { metaKey: true }))).toBeNull();
    expect(shortcutFor(key("h", { ctrlKey: true }))).toBeNull();
    expect(shortcutFor(key("j", { target: { tagName: "input" } }))).toBeNull();
    expect(shortcutFor(key("p", { target: { tagName: "DIV", isContentEditable: true } }))).toBeNull();
  });
  it("does not repeat decisions on a held key, but lets j/k repeat", () => {
    expect(shortcutFor(key("p", { repeat: true }))).toBeNull();
    expect(shortcutFor(key("j", { repeat: true }))).toBe("next");
  });
});

describe("stepSelection", () => {
  it("steps and wraps", () => {
    expect(stepSelection(["a", "b", "c"], "a", 1)).toBe("b");
    expect(stepSelection(["a", "b", "c"], "c", 1)).toBe("a");
    expect(stepSelection(["a", "b", "c"], "a", -1)).toBe("c");
    expect(stepSelection(["a"], "gone", 1)).toBe("a");
    expect(stepSelection([], "a", 1)).toBe("");
  });
});
