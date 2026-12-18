/**
 * Deterministic Meta-Orchestrator (no LLM).
 * P0 stub: copies sample-hold when inbox empty of processable PDFs;
 * Balazs wires real extract + checks.
 */
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseInspectionReport, type InspectionReport } from "@rr/shared";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");

async function main() {
  const inboxDir = join(root, "inbox");
  const outDir = join(root, "outbox/reports");
  await mkdir(outDir, { recursive: true });

  const files = (await readdir(inboxDir)).filter((f) =>
    f.toLowerCase().endsWith(".pdf"),
  );

  const reports: InspectionReport[] = [];

  if (files.length === 0) {
    const sample = parseInspectionReport(
      JSON.parse(
        await readFile(join(root, "fixtures/reports/sample-hold.json"), "utf8"),
      ),
    );
    reports.push(sample);
    await writeFile(
      join(outDir, `${sample.id}.json`),
      JSON.stringify(sample, null, 2),
    );
  } else {
    // Placeholder until extract workers land: emit hold stub per PDF name
    for (const file of files) {
      const sample = parseInspectionReport(
        JSON.parse(
          await readFile(
            join(root, "fixtures/reports/sample-hold.json"),
            "utf8",
          ),
        ),
      );
      const report: InspectionReport = {
        ...sample,
        id: `rep-${basename(file, ".pdf")}`,
        sourceFile: `inbox/${file}`,
        summary: `Stub report for ${file} — wire extract/iban workers`,
      };
      reports.push(report);
      await writeFile(
        join(outDir, `${report.id}.json`),
        JSON.stringify(report, null, 2),
      );
    }
  }

  const holds = reports.filter((r) => r.verdict === "hold").length;
  const proposes = reports.filter((r) => r.verdict === "propose_pay").length;
  const summary = {
    processed: reports.length,
    propose_pay: proposes,
    hold: holds,
    unverifiable: reports.filter((r) => r.verdict === "unverifiable").length,
    awaiting_human: reports.filter((r) => r.humanStatus === "awaiting_human")
      .length,
  };
  await writeFile(
    join(outDir, "summary.json"),
    JSON.stringify(summary, null, 2),
  );
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
