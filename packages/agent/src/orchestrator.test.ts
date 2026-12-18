import {
  chmod,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  symlink,
  truncate,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  ciiInvoiceXml,
  makeInvoicePdf,
  visibleLines,
} from "@rr/engine/testing";
import { parseInspectionReport } from "@rr/shared";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { MAX_PDF_BYTES, processInbox, reportId } from "./orchestrator.js";

const KNOWN = "DE89370400440532013000";
const ATTACKER = "DE12500105170648489890";
const repoVendors = join(__dirname, "../../../fixtures/vendors.json");
const fixedNow = () => new Date("2026-12-18T13:00:00.000Z");

let root: string;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "rr-agent-"));
  await mkdir(join(root, "inbox"));
  await mkdir(join(root, "fixtures"));
  await writeFile(join(root, "fixtures/vendors.json"), await readFile(repoVendors));
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

const put = async (name: string, bytes: Uint8Array | string) =>
  writeFile(join(root, "inbox", name), bytes);
const invoice = (visibleIban: string, xmlIbans?: string[]) =>
  makeInvoicePdf({
    lines: visibleLines({ iban: visibleIban }),
    xml: xmlIbans ? ciiInvoiceXml({ payeeIbans: xmlIbans }) : undefined,
  });
const readJson = async (name: string) =>
  JSON.parse(await readFile(join(root, "outbox/reports", name), "utf8"));

describe("processInbox", () => {
  it("turns inbox PDFs into validated reports + summary.json", async () => {
    await put("clean-en16931.pdf", await invoice(KNOWN, [KNOWN]));
    await put("mismatch-iban.pdf", await invoice(KNOWN, [ATTACKER]));
    await put("notes.txt", "ignored");

    const { reports, summary } = await processInbox({ root, now: fixedNow });

    expect(reports.map((r) => [r.id, r.verdict])).toEqual([
      ["rep-clean-en16931", "propose_pay"],
      ["rep-mismatch-iban", "hold"],
    ]);
    for (const r of reports) {
      const onDisk = parseInspectionReport(await readJson(`${r.id}.json`));
      expect(onDisk.humanStatus).toBe("awaiting_human");
      const folder = r.verdict === "propose_pay" ? "ablage" : "pruefung";
      expect(onDisk.sourceFile).toBe(`${folder}/${r.id.slice(4)}.pdf`);
    }
    const hold = reports[1]!;
    expect(hold.draftSupplierMessage).toMatch(/nicht gesendet/);
    expect(hold.checks.find((c) => c.id === "iban-text-vs-xml")?.status).toBe("fail");
    expect(reports[0]!.draftSupplierMessage).toBeUndefined();

    expect(await readJson("summary.json")).toEqual({
      processed: 2,
      propose_pay: 1,
      hold: 1,
      unverifiable: 0,
      awaiting_human: 2,
      generatedAt: "2026-12-18T13:00:00.000Z",
    });
    expect(summary.processed).toBe(2);
    expect((await readdir(join(root, "inbox"))).sort()).toEqual(["notes.txt"]);
    expect(await readdir(join(root, "ablage"))).toEqual(["clean-en16931.pdf"]);
    expect(await readdir(join(root, "pruefung"))).toEqual(["mismatch-iban.pdf"]);
  });

  it("an unreadable PDF becomes an unverifiable report, the run continues", async () => {
    await put("a-broken.pdf", "this is not a pdf");
    await put("b-no-xml.pdf", await invoice(KNOWN));
    await put("c-clean.pdf", await invoice(KNOWN, [KNOWN]));

    const { reports } = await processInbox({ root, now: fixedNow });

    expect(reports.map((r) => r.verdict)).toEqual([
      "unverifiable",
      "unverifiable",
      "propose_pay",
    ]);
    const broken = reports[0]!;
    expect(broken.checks.filter((c) => c.id.startsWith("extract-")).map((c) => c.status))
      .toEqual(["not_checkable", "not_checkable"]);
    expect(reports[1]!.checks.find((c) => c.id === "extract-xml")?.evidence).toMatch(/^no_xml/);
  });

  it("a broken vendors.json never leads to propose_pay", async () => {
    await writeFile(join(root, "fixtures/vendors.json"), "{ not json");
    await put("clean.pdf", await invoice(KNOWN, [KNOWN]));

    const { reports, summary } = await processInbox({ root, now: fixedNow });

    expect(reports[0]!.verdict).toBe("unverifiable");
    expect(reports[0]!.checks.find((c) => c.id === "vendors-file")?.status).toBe("not_checkable");
    expect(summary.vendorsError).toMatch(/vendors.json unusable/);
  });

  it("removes reports of earlier runs and keeps foreign files", async () => {
    const out = join(root, "outbox/reports");
    await mkdir(out, { recursive: true });
    await writeFile(join(out, "rep-old.json"), "{}");
    await writeFile(join(out, ".gitkeep"), "");

    const { summary } = await processInbox({ root, now: fixedNow });

    expect(summary.processed).toBe(0);
    expect((await readdir(out)).sort()).toEqual([".gitkeep", "summary.json"]);
  });

  it("keeps a checked invoice after the live batch is replaced", async () => {
    await put("clean-en16931.pdf", await invoice(KNOWN, [KNOWN]));
    await processInbox({ root, now: fixedNow });
    expect(await readdir(join(root, "ablage"))).toEqual(["clean-en16931.pdf"]);

    await processInbox({ root, now: fixedNow });

    const history = JSON.parse(
      await readFile(join(root, "outbox/history/rep-clean-en16931.json"), "utf8"),
    );
    expect(history.id).toBe("rep-clean-en16931");
    expect(history.verdict).toBe("propose_pay");
    const live = await readdir(join(root, "outbox/reports"));
    expect(live.filter((name) => name.startsWith("rep-"))).toEqual([]);
  });

  it("gives unique, file-name-safe ids", async () => {
    await put("Rechnung 01.pdf", await invoice(KNOWN, [KNOWN]));
    await put("rechnung-01.PDF", await invoice(KNOWN, [KNOWN]));

    const { reports } = await processInbox({ root, now: fixedNow });

    expect(reports.map((r) => r.id).sort()).toEqual([
      "rep-rechnung-01",
      "rep-rechnung-01-2",
    ]);
  });
});

describe("processInbox files the PDF", () => {
  it("puts green in ablage, orange and red and unverifiable in pruefung", async () => {
    const fixtures = join(__dirname, "../../../fixtures/invoices");
    for (const f of [
      "clean-en16931.pdf",
      "soft-vat-mismatch.pdf",
      "soft-vendor-iban.pdf",
      "mismatch-iban.pdf",
    ]) {
      await put(f, await readFile(join(fixtures, f)));
    }
    await put("broken.pdf", "not a pdf");
    await mkdir(join(root, "ablage"), { recursive: true });
    await writeFile(join(root, "ablage/clean-en16931.pdf"), "already filed");

    const { reports } = await processInbox({ root, now: fixedNow });

    expect(reports.map((r) => [r.id, r.sourceFile])).toEqual([
      ["rep-broken", "pruefung/broken.pdf"],
      ["rep-clean-en16931", "ablage/clean-en16931-2.pdf"],
      ["rep-mismatch-iban", "pruefung/mismatch-iban.pdf"],
      ["rep-soft-vat-mismatch", "pruefung/soft-vat-mismatch.pdf"],
      ["rep-soft-vendor-iban", "pruefung/soft-vendor-iban.pdf"],
    ]);
    expect(reports.filter((r) => r.verdict === "propose_pay").map((r) => r.id)).toEqual([
      "rep-clean-en16931",
    ]);
    const kept = await readFile(join(root, "ablage/clean-en16931.pdf"), "utf8");
    expect(kept).toBe("already filed");
    expect((await readdir(join(root, "inbox"))).filter((n) => n.endsWith(".pdf"))).toEqual([]);
  });
});

describe("processInbox — review regressions RR-5", () => {
  it("a missing inbox fails the run and keeps the previous reports", async () => {
    const out = join(root, "outbox/reports");
    await mkdir(out, { recursive: true });
    await writeFile(join(out, "rep-previous.json"), "{}");
    await rm(join(root, "inbox"), { recursive: true });

    await expect(processInbox({ root, now: fixedNow })).rejects.toThrow(/ENOENT/);
    expect(await readdir(out)).toEqual(["rep-previous.json"]);
  });

  it("an oversized PDF is unverifiable and the next file is still processed", async () => {
    await put("a-huge.pdf", "");
    await truncate(join(root, "inbox/a-huge.pdf"), MAX_PDF_BYTES + 1);
    await put("b-clean.pdf", await invoice(KNOWN, [KNOWN]));

    const { reports } = await processInbox({ root, now: fixedNow });

    expect(reports.map((r) => r.verdict)).toEqual(["unverifiable", "propose_pay"]);
    expect(reports[0]!.checks[0]!.evidence).toMatch(/^file_too_large/);
  });

  it.skipIf(process.platform === "win32" || process.getuid?.() === 0)(
    "a file that cannot be read gets a fallback report, the run continues",
    async () => {
      await put("a-locked.pdf", await invoice(KNOWN, [KNOWN]));
      await chmod(join(root, "inbox/a-locked.pdf"), 0o000);
      await put("b-clean.pdf", await invoice(KNOWN, [KNOWN]));

      const { reports } = await processInbox({ root, now: fixedNow });

      expect(reports.map((r) => r.verdict)).toEqual(["unverifiable", "propose_pay"]);
      expect(reports[0]!.checks[0]!.id).toBe("inspection");
      parseInspectionReport(await readJson("rep-a-locked.json"));
    },
  );

  it.skipIf(process.platform === "win32")("refuses a symlinked output directory", async () => {
    const elsewhere = join(root, "elsewhere");
    await mkdir(elsewhere);
    await writeFile(join(elsewhere, "rep-keep.json"), "{}");
    await mkdir(join(root, "outbox"));
    await symlink(elsewhere, join(root, "outbox/reports"));

    await expect(processInbox({ root, now: fixedNow })).rejects.toThrow(/symlink/);
    expect(await readdir(elsewhere)).toEqual(["rep-keep.json"]);
  });

  it("leaves a directory named like a report alone", async () => {
    const out = join(root, "outbox/reports");
    await mkdir(join(out, "rep-dir.json"), { recursive: true });

    const { summary } = await processInbox({ root, now: fixedNow });

    expect(summary.processed).toBe(0);
    expect((await readdir(out)).sort()).toEqual(["rep-dir.json", "summary.json"]);
  });
});

describe("processInbox on the real RR-2 fixtures", () => {
  it("clean → propose_pay, mismatch → hold, summary counts both", async () => {
    const fixtures = join(__dirname, "../../../fixtures/invoices");
    for (const f of ["clean-en16931.pdf", "mismatch-iban.pdf"]) {
      await put(f, await readFile(join(fixtures, f)));
    }

    const { reports, summary } = await processInbox({ root, now: fixedNow });

    expect(reports.map((r) => [r.id, r.verdict])).toEqual([
      ["rep-clean-en16931", "propose_pay"],
      ["rep-mismatch-iban", "hold"],
    ]);
    expect(reports[1]!.draftSupplierMessage).toMatch(/INV-2026-0099/);
    expect(summary).toMatchObject({ processed: 2, propose_pay: 1, hold: 1, unverifiable: 0 });
  });
});

describe("reportId", () => {
  it("cannot escape the output directory", () => {
    expect(reportId("../../etc/passwd.pdf")).toBe("rep-etc-passwd");
    expect(reportId(".pdf")).toBe("rep-file");
  });
});
