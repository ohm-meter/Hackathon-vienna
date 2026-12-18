/**
 * RR-15: human decisions survive reloads and new runs.
 *
 * Keyed by file name + a fingerprint of what was checked (invoice numbers,
 * IBANs, amounts of both layers). A replaced file with other content gets a
 * new key and starts at awaiting_human — a decision never carries over to a
 * different invoice. Only humanStatus is stored; nothing is sent or paid.
 */
import type { InspectionReport } from "@rr/shared";

export const DECISIONS_KEY = "rr-human-decisions";

export type Decision = {
  status: InspectionReport["humanStatus"];
  decidedAt: string;
};
export type DecisionStore = Record<string, Decision>;

const STATUSES = new Set(["awaiting_human", "proposed", "held", "dismissed"]);

/**
 * Content fingerprint: file name, every extracted field of both layers
 * (IBANs, amounts, invoice numbers, VAT ids, excerpts) and every check with
 * its evidence. Any change in what was checked gives a new key.
 * Null when the report has too little identity (no IBAN and no invoice
 * number on either layer, e.g. an unreadable PDF): such decisions are never
 * restored from storage across runs.
 */
export function decisionKey(report: InspectionReport): string | null {
  const v = report.layers.visual ?? {};
  const x = report.layers.xml ?? {};
  if (!v.iban && !x.iban && !v.invoiceNumber && !x.invoiceNumber) return null;
  const file = report.sourceFile.split(/[\\/]/).pop() ?? report.sourceFile;
  const layer = (l: typeof v) =>
    [l.invoiceNumber, l.iban, l.amountDue, l.vatId, l.rawExcerpt].map((f) => f ?? "");
  return JSON.stringify([
    file,
    layer(v),
    layer(x),
    report.verdict,
    report.checks.map((c) => [c.id, c.status, c.evidence]),
  ]);
}

/**
 * Identity used for decisions and selection. Reports without enough
 * identity get a key that is only valid for this run (createdAt).
 */
export function identityKey(report: InspectionReport): string {
  return decisionKey(report) ?? JSON.stringify(["run-only", report.sourceFile, report.createdAt]);
}

/** Tolerant parse: anything malformed is dropped, never trusted. */
export function loadDecisions(raw: string | null): DecisionStore {
  if (!raw) return {};
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return {};
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) return {};
  const out: DecisionStore = {};
  for (const [key, value] of Object.entries(data)) {
    const d = value as Partial<Decision> | null;
    if (
      d && typeof d === "object" &&
      typeof d.status === "string" && STATUSES.has(d.status) &&
      typeof d.decidedAt === "string"
    ) {
      out[key] = { status: d.status, decidedAt: d.decidedAt };
    }
  }
  return out;
}

export function applyDecisions(
  reports: InspectionReport[],
  store: DecisionStore,
): InspectionReport[] {
  return reports.map((r) => {
    const d = store[identityKey(r)];
    return d ? { ...r, humanStatus: d.status } : r;
  });
}

export function recordDecision(
  store: DecisionStore,
  report: InspectionReport,
  status: InspectionReport["humanStatus"],
  now: Date,
): DecisionStore {
  return { ...store, [identityKey(report)]: { status, decidedAt: now.toISOString() } };
}

function csvCell(value: string): string {
  // Quote always; neutralise spreadsheet formulas (=, +, -, @ at the start).
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** Audit trail for the current run: one row per invoice. */
export function decisionsCsv(reports: InspectionReport[], store: DecisionStore): string {
  const header = ["Datei", "Rechnung", "Urteil (Code)", "Entscheidung (Mensch)", "Entschieden am"];
  const rows = reports.map((r) => {
    const d = store[identityKey(r)];
    return [
      r.sourceFile.split(/[\\/]/).pop() ?? r.sourceFile,
      r.layers.visual?.invoiceNumber ?? r.layers.xml?.invoiceNumber ?? "",
      r.verdict,
      d?.status ?? r.humanStatus,
      d?.decidedAt ?? "",
    ];
  });
  return [header, ...rows].map((row) => row.map(csvCell).join(";")).join("\r\n") + "\r\n";
}
