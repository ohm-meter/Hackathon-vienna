/**
 * Deterministic Meta-Orchestrator (no LLM).
 * inbox/*.pdf → extractInvoice → inspectLayers → InspectionReport
 * → outbox/reports/<id>.json + summary.json.
 * Green (propose_pay) is filed into ablage/. Hold and unverifiable go to
 * pruefung/. Nothing is sent or paid. Unverifiable is not filed as green.
 *
 * The agent only proposes: every report is awaiting_human, nothing is sent
 * or paid. One unreadable file never stops the run; it becomes an
 * "unverifiable" report with not_checkable evidence.
 */
import {
  lstat,
  mkdir,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { join } from "node:path";
import { appendAudit, fileSha256, type RunFile } from "./audit.js";
import {
  extractInvoice,
  inspectLayers,
  parseVendors,
  type ExtractedInvoice,
  type Vendor,
} from "@rr/engine";
import {
  parseInspectionReport,
  type CheckResult,
  type InspectionReport,
} from "@rr/shared";

export type Summary = {
  processed: number;
  propose_pay: number;
  hold: number;
  unverifiable: number;
  awaiting_human: number;
  generatedAt: string;
  /** Set when vendors.json could not be used (all vendor checks not_checkable). */
  vendorsError?: string;
};

export type ProcessOptions = {
  /** Repo root containing inbox/, outbox/reports/ and fixtures/vendors.json. */
  root: string;
  now?: () => Date;
};

export type ProcessResult = {
  reports: InspectionReport[];
  summary: Summary;
  /** Inbox file names moved into ablage/ or pruefung/ during this run. */
  movedFromInbox: string[];
  /** Set when the audit log could not be written (the run itself stands). */
  auditError?: string;
};

const MAX_EVIDENCE = 300;
/** P0 limit: bigger files are not parsed (memory), they become unverifiable. */
export const MAX_PDF_BYTES = 20 * 1024 * 1024;

export async function processInbox(opts: ProcessOptions): Promise<ProcessResult> {
  const now = opts.now ?? (() => new Date());
  const inboxDir = join(opts.root, "inbox");
  const outDir = join(opts.root, "outbox/reports");

  // Read the inbox FIRST: if it is missing or unreadable the run fails and the
  // previous reports stay, instead of an empty "successful" summary.
  const entries = await readdir(inboxDir, { withFileTypes: true });
  await prepareOutDir(opts.root, outDir);
  const historyDir = join(opts.root, "outbox/history");
  await prepareOutDir(opts.root, historyDir);
  await preparePlainDir(join(opts.root, "ablage"));
  await preparePlainDir(join(opts.root, "pruefung"));
  await clearOldReports(outDir);

  const { vendors, vendorsError } = await loadVendors(opts.root);

  const files = entries
    .filter((e) => e.isFile() && e.name.toLowerCase().endsWith(".pdf"))
    .map((e) => e.name)
    .sort();

  const usedIds = new Set<string>();
  const reports: InspectionReport[] = [];
  const movedFromInbox: string[] = [];
  const auditFiles: RunFile[] = [];
  for (const file of files) {
    const id = uniqueId(reportId(file), usedIds);
    const createdAt = now().toISOString();
    // RR-20: fingerprint before the file is filed away.
    const sha256 = await fileSha256(join(inboxDir, file)).catch(() => "unreadable");
    let report: InspectionReport;
    try {
      report = await inspectFile({
        id,
        file,
        path: join(inboxDir, file),
        vendors,
        vendorsError,
        createdAt,
      });
    } catch (err) {
      // Anything unexpected for ONE file must not stop the others.
      report = fallbackReport(id, file, createdAt, `inspection_failed: ${errMsg(err)}`);
    }
    const filed = await fileInvoice(opts.root, inboxDir, file, report.verdict);
    if (filed) {
      movedFromInbox.push(file);
      report = parseInspectionReport({ ...report, sourceFile: filed });
    }
    reports.push(report);
    auditFiles.push({
      file,
      ...(filed ? { filedAs: filed } : {}),
      sha256,
      reportId: id,
      verdict: report.verdict,
      checks: report.checks.map((c) => ({ id: c.id, status: c.status })),
    });
    // Write errors stay fatal: a report that is not on disk is not published.
    await writeJsonAtomic(join(outDir, `${id}.json`), report);
    // Kept after the live batch is replaced, so a later visit can still open it.
    await writeJsonReplace(join(historyDir, `${id}.json`), report);
  }

  const summary: Summary = {
    processed: reports.length,
    propose_pay: reports.filter((r) => r.verdict === "propose_pay").length,
    hold: reports.filter((r) => r.verdict === "hold").length,
    unverifiable: reports.filter((r) => r.verdict === "unverifiable").length,
    awaiting_human: reports.filter((r) => r.humanStatus === "awaiting_human")
      .length,
    generatedAt: now().toISOString(),
    ...(vendorsError ? { vendorsError } : {}),
  };
  // summary.json last: when it is there, the batch is complete.
  await writeJsonAtomic(join(outDir, "summary.json"), summary);

  // RR-20: one run event in the audit log. A failure is reported, but the
  // finished run stands (its reports are already on disk).
  let auditError: string | undefined;
  try {
    await appendAudit(
      opts.root,
      {
        type: "run",
        generatedAt: summary.generatedAt,
        files: auditFiles,
        ...(vendorsError ? { vendorsError } : {}),
      },
      now,
    );
  } catch (err) {
    auditError = `audit_failed: ${errMsg(err)}`;
  }
  return { reports, summary, movedFromInbox, ...(auditError ? { auditError } : {}) };
}

async function inspectFile(a: {
  id: string;
  file: string;
  path: string;
  vendors: Vendor[];
  vendorsError?: string;
  createdAt: string;
}): Promise<InspectionReport> {
  let extracted: ExtractedInvoice;
  const size = (await stat(a.path)).size;
  if (size > MAX_PDF_BYTES) {
    const detail = `${size} bytes > limit ${MAX_PDF_BYTES}`;
    extracted = {
      problems: [],
      notes: [
        { layer: "visual", reason: "file_too_large", detail },
        { layer: "xml", reason: "file_too_large", detail },
      ],
    };
  } else {
    extracted = await extractInvoice(await readFile(a.path));
  }

  const { checks, verdict } = inspectLayers({
    visual: extracted.visual,
    xml: extracted.xml,
    problems: extracted.problems,
    vendors: a.vendors,
  });
  const allChecks: CheckResult[] = [
    ...extracted.notes.map(
      (n): CheckResult => ({
        id: `extract-${n.layer}`,
        status: "not_checkable",
        evidence: clip(`${n.reason}: ${n.detail}`),
        layer: n.layer,
      }),
    ),
    ...(a.vendorsError
      ? [
          {
            id: "vendors-file",
            status: "not_checkable",
            evidence: clip(a.vendorsError),
            layer: "vendor",
          } satisfies CheckResult,
        ]
      : []),
    ...checks,
  ];

  const invoiceNumber =
    extracted.xml?.invoiceNumber ?? extracted.visual?.invoiceNumber;
  const report: InspectionReport = {
    id: a.id,
    sourceFile: `inbox/${a.file}`,
    verdict,
    humanStatus: "awaiting_human",
    checks: allChecks,
    layers: {
      ...(extracted.visual ? { visual: extracted.visual } : {}),
      ...(extracted.xml ? { xml: extracted.xml } : {}),
    },
    ...(verdict === "hold"
      ? { draftSupplierMessage: draftSupplierMessage(invoiceNumber) }
      : {}),
    summary: summarize(verdict, allChecks),
    createdAt: a.createdAt,
  };
  // Fail loudly if we ever drift from the shared schema.
  return parseInspectionReport(report);
}

function summarize(
  verdict: InspectionReport["verdict"],
  checks: CheckResult[],
): string {
  const fails = checks.filter((c) => c.status === "fail").map((c) => c.evidence);
  const missing = checks
    .filter((c) => c.status === "not_checkable")
    .map((c) => c.id);
  switch (verdict) {
    case "hold":
      return `Hold: ${fails.join("; ")}; awaiting human.`;
    case "unverifiable":
      return `Unverifiable: not checkable (${missing.join(", ")}); awaiting human.`;
    case "propose_pay":
      return "Propose pay: IBAN text = XML, mod-97 ok, known vendor IBAN; awaiting human.";
  }
}

/** Draft only — the agent never sends it (AGENTS.md rule 4). */
function draftSupplierMessage(invoiceNumber: string | undefined): string {
  const ref = invoiceNumber ? `Ihrer E-Rechnung ${invoiceNumber}` : "Ihrer E-Rechnung";
  return `Guten Tag, bei der Prüfung ${ref} stimmen die Zahlungsdaten (IBAN) nicht überein. Bitte bestätigen Sie Ihre Bankverbindung auf einem bekannten Kanal und senden Sie eine korrigierte Factur-X/ZUGFeRD-Datei. Diese Nachricht ist ein Entwurf und wurde nicht gesendet.`;
}

async function loadVendors(
  root: string,
): Promise<{ vendors: Vendor[]; vendorsError?: string }> {
  try {
    const raw = await readFile(join(root, "fixtures/vendors.json"), "utf8");
    return { vendors: parseVendors(JSON.parse(raw)) };
  } catch (err) {
    return { vendors: [], vendorsError: `vendors.json unusable: ${errMsg(err)}` };
  }
}

/** Minimal valid report when inspection itself failed for one file. */
function fallbackReport(
  id: string,
  file: string,
  createdAt: string,
  detail: string,
): InspectionReport {
  return parseInspectionReport({
    id,
    sourceFile: `inbox/${file}`,
    verdict: "unverifiable",
    humanStatus: "awaiting_human",
    checks: [
      { id: "inspection", status: "not_checkable", evidence: clip(detail), layer: "system" },
    ],
    layers: {},
    summary: "Unverifiable: inspection failed for this file; awaiting human.",
    createdAt,
  });
}

/**
 * outbox/ and outbox/reports/ must be real directories inside the repo, not
 * symlinks: cleanup deletes files there.
 */
async function prepareOutDir(root: string, outDir: string): Promise<void> {
  for (const dir of [join(root, "outbox"), outDir]) {
    await preparePlainDir(dir);
  }
}

/** A real directory, never a symlink. Created when missing. */
async function preparePlainDir(dir: string): Promise<void> {
  const info = await lstat(dir).catch((err: NodeJS.ErrnoException) => {
    if (err.code === "ENOENT") return undefined;
    throw err;
  });
  if (info?.isSymbolicLink()) {
    throw new Error(`Refusing to write: ${dir} is a symlink`);
  }
  if (!info) await mkdir(dir);
}

/**
 * Move one inbox PDF after the verdict. propose_pay → ablage/, everything
 * else (hold, including orange, and unverifiable) → pruefung/. An existing
 * file at the destination is left untouched.
 */
async function fileInvoice(
  root: string,
  inboxDir: string,
  file: string,
  verdict: InspectionReport["verdict"],
): Promise<string | undefined> {
  const folder = verdict === "propose_pay" ? "ablage" : "pruefung";
  const dir = join(root, folder);
  const destName = await uniqueFileName(dir, file);
  try {
    await rename(join(inboxDir, file), join(dir, destName));
  } catch {
    return undefined;
  }
  return `${folder}/${destName}`;
}

async function uniqueFileName(dir: string, file: string): Promise<string> {
  const dot = file.toLowerCase().lastIndexOf(".pdf");
  const stem = dot > 0 ? file.slice(0, dot) : file;
  const ext = dot > 0 ? file.slice(dot) : ".pdf";
  let name = file;
  for (let n = 2; ; n++) {
    try {
      await stat(join(dir, name));
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code === "ENOENT") return name;
      throw err;
    }
    name = `${stem}-${n}${ext}`;
  }
}

/** Only our own generated files: rep-*.json and summary.json (files only). */
async function clearOldReports(outDir: string): Promise<void> {
  const entries = await readdir(outDir, { withFileTypes: true });
  await Promise.all(
    entries
      .filter(
        (e) =>
          e.isFile() &&
          ((e.name.startsWith("rep-") && e.name.endsWith(".json")) ||
            e.name === "summary.json"),
      )
      .map((e) => rm(join(outDir, e.name))),
  );
}

/** Readers (the web UI) never see half-written JSON. */
async function writeJsonAtomic(path: string, data: unknown): Promise<void> {
  const tmp = `${path}.${process.pid}.tmp`;
  await writeFile(tmp, JSON.stringify(data, null, 2), { flag: "wx" });
  await rename(tmp, path);
}

/** Like writeJsonAtomic, and replaces a file kept from an earlier run. */
async function writeJsonReplace(path: string, data: unknown): Promise<void> {
  const tmp = `${path}.${process.pid}.tmp`;
  await rm(tmp, { force: true });
  await writeFile(tmp, JSON.stringify(data, null, 2), { flag: "wx" });
  await rm(path, { force: true });
  await rename(tmp, path);
}

/** File-name-safe, deterministic id: "Rechnung 01.PDF" → "rep-rechnung-01". */
export function reportId(file: string): string {
  const slug = file
    .replace(/\.pdf$/i, "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `rep-${slug || "file"}`;
}

function uniqueId(base: string, used: Set<string>): string {
  let id = base;
  for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
  used.add(id);
  return id;
}

function errMsg(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function clip(s: string): string {
  return s.length > MAX_EVIDENCE ? `${s.slice(0, MAX_EVIDENCE - 1)}…` : s;
}
