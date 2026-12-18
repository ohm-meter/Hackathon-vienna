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

export function decisionKey(report: InspectionReport): string {
  const file = report.sourceFile.split(/[\\/]/).pop() ?? report.sourceFile;
  const v = report.layers.visual ?? {};
  const x = report.layers.xml ?? {};
  return JSON.stringify([
    file,
    v.invoiceNumber ?? "", x.invoiceNumber ?? "",
    v.iban ?? "", x.iban ?? "",
    v.amountDue ?? "", x.amountDue ?? "",
    report.verdict,
  ]);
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
    const d = store[decisionKey(r)];
    return d ? { ...r, humanStatus: d.status } : r;
  });
}

export function recordDecision(
  store: DecisionStore,
  report: InspectionReport,
  status: InspectionReport["humanStatus"],
  now: Date,
): DecisionStore {
  return { ...store, [decisionKey(report)]: { status, decidedAt: now.toISOString() } };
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
    const d = store[decisionKey(r)];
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
