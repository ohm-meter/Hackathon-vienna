import sampleHold from "../../../../fixtures/reports/sample-hold.json";
import { parseInspectionReport, type CheckResult } from "@rr/shared";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { checkReason, KNOWN_CHECK_IDS } from "./check-reasons";

const hold = parseInspectionReport(sampleHold);
const check = (id: string, status: CheckResult["status"]): CheckResult => ({
  id, status, evidence: "x", layer: "xml",
});

describe("checkReason", () => {
  it("explains the IBAN mismatch with the report's own values", () => {
    const text = checkReason(check("iban-text-vs-xml", "fail"), hold);
    expect(text).toContain(hold.layers.visual!.iban!);
    expect(text).toContain(hold.layers.xml!.iban!);
    expect(text).toMatch(/^Die IBAN auf der Rechnung/);
  });

  it("never invents a value that is not in the report", () => {
    const bare = { ...hold, layers: {} };
    expect(checkReason(check("amount-text-vs-xml", "fail"), bare)).toBe(
      "Der Betrag auf der Rechnung ist ein anderer als in den Zahldaten (XML).",
    );
  });

  it("falls back safely for unknown check ids", () => {
    expect(checkReason(check("future-check", "not_checkable"), hold)).toMatch(/nie stillschweigend/);
  });

  it("has German text for every check id the engine and agent emit", () => {
    const root = join(__dirname, "../../../../packages");
    const ids = new Set<string>();
    const walk = (dir: string) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const p = join(dir, e.name);
        if (e.isDirectory() && e.name !== "node_modules") walk(p);
        else if (/\.ts$/.test(e.name) && !/\.test\.ts$/.test(e.name)) {
          const src = readFileSync(p, "utf8");
          for (const m of src.matchAll(/id(?::| =) "([a-z0-9-]+)"/g)) ids.add(m[1]!);
          if (/id: `extract-\$\{/.test(src)) ["extract-visual", "extract-xml"].forEach((i) => ids.add(i));
          if (/`iban-unique-\$\{/.test(src)) ["iban-unique-visual", "iban-unique-xml"].forEach((i) => ids.add(i));
        }
      }
    };
    walk(join(root, "engine/src"));
    walk(join(root, "agent/src"));
    expect(ids.size).toBeGreaterThanOrEqual(10); // the scan really found the ids
    const missing = [...ids].filter((id) => !KNOWN_CHECK_IDS.includes(id));
    expect(missing).toEqual([]);
  });
});
