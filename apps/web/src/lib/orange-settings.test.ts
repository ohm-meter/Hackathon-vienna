import { describe, expect, it } from "vitest";
import { DEFAULT_ORANGE_SETTINGS, loadOrangeSettings } from "./orange-settings";

describe("orange settings", () => {
  it("starts with USt-Id orange and ignores green or locked vendor-list keys", () => {
    expect(loadOrangeSettings(null)).toEqual(DEFAULT_ORANGE_SETTINGS);
    expect(
      loadOrangeSettings(
        JSON.stringify({ "vatid-text-vs-xml": "green", "vendor-list": "orange" }),
      ),
    ).toEqual({
      "vatid-text-vs-xml": "orange",
    });
    expect(
      loadOrangeSettings(JSON.stringify({ "vatid-text-vs-xml": "red" })),
    ).toEqual({
      "vatid-text-vs-xml": "red",
    });
  });
});
