import { describe, expect, it } from "vitest";
import { auditBanner, auditRows, parseAuditPayload } from "./audit-view";

const payload = {
  verify: { ok: true, count: 3 },
  entries: [
    {
      type: "run", seq: 1, at: "2026-12-18T15:00:00.000Z", prev: "GENESIS", hash: "a",
      generatedAt: "2026-12-18T15:00:00.000Z",
      files: [
        { file: "mismatch-iban.pdf", filedAs: "pruefung/mismatch-iban.pdf", sha256: "0123456789abcdef", reportId: "rep-mismatch-iban", verdict: "hold", checks: [] },
        { file: "clean.pdf", sha256: "ffff", reportId: "rep-clean", verdict: "propose_pay", checks: [] },
      ],
    },
    {
      type: "decision", seq: 2, at: "2026-12-18T15:01:00.000Z", prev: "a", hash: "b",
      reportId: "rep-mismatch-iban", file: "pruefung/mismatch-iban.pdf", reportCreatedAt: "x",
      verdict: "hold", from: "awaiting_human", to: "proposed", reviewer: "",
    },
    { type: "export", seq: 3, at: "2026-12-18T15:02:00.000Z", prev: "b", hash: "c", rows: 1, reviewer: "Balazs" },
    { type: "weird", seq: 4, at: "x" },
  ],
};

describe("audit view", () => {
  it("parses entries and drops unknown ones", () => {
    const p = parseAuditPayload(payload)!;
    expect(p.entries.map((e) => e.type)).toEqual(["run", "decision", "export"]);
  });

  it("lists newest first with readable German rows", () => {
    const rows = auditRows(parseAuditPayload(payload)!.entries);
    expect(rows.map((r) => r.seq)).toEqual([3, 2, 1]);
    expect(rows[2]!.title).toBe("2 Dateien geprüft: 1 Vorschlagen, 1 Anhalten, 0 Nicht prüfbar");
    expect(rows[2]!.details[0]).toContain("abgelegt in pruefung/mismatch-iban.pdf");
    expect(rows[2]!.details[0]).toContain("SHA-256 0123456789ab…");
    expect(rows[1]!.title).toBe("mismatch-iban.pdf: Wartet auf Mensch → Vorgeschlagen");
    expect(rows[1]!.reviewer).toBe("ohne Namen");
  });

  it("flags a human proposal against the code verdict", () => {
    const rows = auditRows(parseAuditPayload(payload)!.entries);
    expect(rows.find((r) => r.kind === "Entscheidung")!.againstCode).toBe(true);
  });

  it("banner: intact, broken, and never 'intact' without a server check", () => {
    expect(auditBanner(parseAuditPayload(payload)).text).toBe(
      "Kette intakt bis Eintrag #3 — Anker notieren: nur damit fällt später ein gekürztes Ende auf.",
    );
    const anchored = parseAuditPayload({
      ...payload,
      verify: { ok: true, count: 3, lastHash: "abcdef0123456789ffff" },
    });
    expect(auditBanner(anchored).text).toContain("Anker abcdef012345…");
    const broken = parseAuditPayload({
      ...payload,
      verify: { ok: false, count: 1, brokenLine: 2, reason: "Inhalt wurde verändert" },
    });
    expect(auditBanner(broken)).toMatchObject({ tone: "broken" });
    expect(auditBanner(broken).text).toContain("Zeile 2");
    expect(auditBanner(null, "HTTP 500")).toMatchObject({ tone: "unknown" });
    expect(auditBanner(null).text).not.toMatch(/intakt/);
    expect(parseAuditPayload({ entries: [] })).toBeNull(); // no verify → no claim
  });
});
