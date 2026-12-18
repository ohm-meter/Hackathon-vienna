import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  appendAudit,
  auditPath,
  readAudit,
  verifyAuditLines,
  type AuditEvent,
} from "./audit.js";
import { processInbox } from "./orchestrator.js";

let root: string;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "rr-audit-"));
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

const decision = (to: "proposed" | "held"): AuditEvent => ({
  type: "decision",
  reportId: "rep-mismatch-iban",
  file: "pruefung/mismatch-iban.pdf",
  reportCreatedAt: "2026-12-18T14:00:00.000Z",
  verdict: "hold",
  from: "awaiting_human",
  to,
  reviewer: "Balazs",
});
const lines = async () => (await readFile(auditPath(root), "utf8")).split("\n");
const fixed = () => new Date("2026-12-18T15:00:00.000Z");

describe("audit log", () => {
  it("appends hash-chained entries that verify", async () => {
    const a = await appendAudit(root, decision("held"), fixed);
    const b = await appendAudit(root, { type: "export", rows: 3, reviewer: "Balazs" }, fixed);
    expect(a).toMatchObject({ seq: 1, prev: "GENESIS" });
    expect(b).toMatchObject({ seq: 2, prev: a.hash });
    const { entries, verify } = await readAudit(root);
    expect(entries).toHaveLength(2);
    expect(verify).toEqual({ ok: true, count: 2 });
  });

  it("an empty or missing log verifies as intact with 0 entries", async () => {
    expect((await readAudit(root)).verify).toEqual({ ok: true, count: 0 });
  });

  it("detects an edited line (e.g. held changed to proposed)", async () => {
    await appendAudit(root, decision("held"), fixed);
    await appendAudit(root, decision("held"), fixed);
    const l = await lines();
    l[0] = l[0]!.replace('"to":"held"', '"to":"proposed"');
    expect(verifyAuditLines(l)).toMatchObject({ ok: false, brokenLine: 1, count: 0 });
  });

  it("detects a deleted line and reordered lines", async () => {
    for (let i = 0; i < 3; i++) await appendAudit(root, decision("held"), fixed);
    const l = (await lines()).filter((x) => x);
    expect(verifyAuditLines([l[0]!, l[2]!])).toMatchObject({ ok: false, brokenLine: 2, count: 1 });
    expect(verifyAuditLines([l[1]!, l[0]!, l[2]!])).toMatchObject({ ok: false, brokenLine: 1 });
  });

  it("detects a recomputed hash that no longer matches the chain", async () => {
    await appendAudit(root, decision("held"), fixed);
    await appendAudit(root, decision("held"), fixed);
    const l = (await lines()).filter((x) => x);
    // attacker edits line 1 and recomputes its own hash: line 2 then breaks
    const e = JSON.parse(l[0]!) as Record<string, unknown>;
    const { hash: _old, ...rest } = e;
    rest.to = "proposed";
    const hash = createHash("sha256").update(`GENESIS\n${JSON.stringify(rest)}`).digest("hex");
    l[0] = JSON.stringify({ ...rest, hash });
    expect(verifyAuditLines(l)).toMatchObject({ ok: false, brokenLine: 2, count: 1 });
  });

  it("parallel writers never fork the chain", async () => {
    await Promise.all(
      Array.from({ length: 25 }, (_, i) =>
        appendAudit(root, { type: "export", rows: i, reviewer: "x" }),
      ),
    );
    const { entries, verify } = await readAudit(root);
    expect(verify).toEqual({ ok: true, count: 25 });
    expect(entries.map((e) => e.seq)).toEqual(Array.from({ length: 25 }, (_, i) => i + 1));
  });

  it("keeps writing after a damaged last line, and verify still points at it", async () => {
    await appendAudit(root, decision("held"), fixed);
    await writeFile(auditPath(root), (await readFile(auditPath(root), "utf8")) + "garbage\n");
    await appendAudit(root, decision("held"), fixed);
    const { verify } = await readAudit(root);
    expect(verify).toMatchObject({ ok: false, brokenLine: 2, count: 1 });
  });

  it("refuses a symlinked audit directory", async () => {
    const { symlink } = await import("node:fs/promises");
    await mkdir(join(root, "elsewhere"));
    await symlink(join(root, "elsewhere"), join(root, "audit"));
    await expect(appendAudit(root, decision("held"))).rejects.toThrow(/symlink/);
  });
});

describe("orchestrator writes a run event", () => {
  it("records file, PDF SHA-256, verdict and checks; no PDF text", async () => {
    await mkdir(join(root, "inbox"));
    await mkdir(join(root, "fixtures"));
    const repo = join(__dirname, "../../..");
    await writeFile(
      join(root, "fixtures/vendors.json"),
      await readFile(join(repo, "fixtures/vendors.json")),
    );
    const pdf = await readFile(join(repo, "fixtures/invoices/mismatch-iban.pdf"));
    await writeFile(join(root, "inbox/mismatch-iban.pdf"), pdf);

    const result = await processInbox({ root });
    expect(result.auditError).toBeUndefined();

    const { entries, verify } = await readAudit(root);
    expect(verify).toEqual({ ok: true, count: 1 });
    const run = entries[0]!;
    expect(run.type).toBe("run");
    if (run.type !== "run") return;
    expect(run.generatedAt).toBe(result.summary.generatedAt);
    expect(run.files).toEqual([
      expect.objectContaining({
        file: "mismatch-iban.pdf",
        filedAs: "pruefung/mismatch-iban.pdf",
        sha256: createHash("sha256").update(pdf).digest("hex"),
        verdict: "hold",
      }),
    ]);
    expect(run.files[0]!.checks).toContainEqual({ id: "iban-text-vs-xml", status: "fail" });
    // only ids/statuses: no evidence text, no IBANs from the PDF
    expect(JSON.stringify(run)).not.toContain("DE12500105170648489890");
  });
});
