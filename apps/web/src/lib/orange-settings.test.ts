import { describe, expect, it } from "vitest";
import { DEFAULT_ORANGE_SETTINGS, loadOrangeSettings } from "./orange-settings";

describe("orange settings", () => {
  it("starts on orange and ignores a green stance", () => {
    expect(loadOrangeSettings(null)).toEqual(DEFAULT_ORANGE_SETTINGS);
    expect(
      loadOrangeSettings(
        JSON.stringify({ "vatid-text-vs-xml": "green", "vendor-list": "red" }),
      ),
    ).toEqual({
      "vatid-text-vs-xml": "orange",
      "vendor-list": "red",
    });
  });
});
