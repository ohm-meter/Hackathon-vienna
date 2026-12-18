import type { InspectionReport } from "@rr/shared";

export type HumanAction = "propose" | "hold";

export type SummaryCounts = {
  total: number;
  propose_pay: number;
  hold: number;
  unverifiable: number;
  awaiting_human: number;
  proposed: number;
  held: number;
  dismissed: number;
};

const EMPTY: SummaryCounts = {
  total: 0,
  propose_pay: 0,
  hold: 0,
  unverifiable: 0,
  awaiting_human: 0,
  proposed: 0,
  held: 0,
  dismissed: 0,
};

export const HUMAN_STATUS_LABEL: Record<InspectionReport["humanStatus"], string> = {
  awaiting_human: "Wartet auf Mensch",
  proposed: "Vorgeschlagen",
  held: "Angehalten",
  dismissed: "Verworfen",
};

export const VERDICT_LABEL: Record<InspectionReport["verdict"], string> = {
  propose_pay: "Vorschlagen",
  hold: "Anhalten",
  unverifiable: "Nicht prüfbar",
};

/** One line under the traffic-light verdict. Click handlers must not use this. */
export const VERDICT_HINT: Record<InspectionReport["verdict"], string> = {
  propose_pay: "Grün. IBAN und Lieferant stimmen. Nur ein Vorschlag, keine Zahlung.",
  hold: "Rot. Die sichtbare IBAN und die IBAN im XML weichen ab.",
  unverifiable: "Grau. Nicht prüfbar. Was wir nicht prüfen, wird nie stillschweigend freigegeben.",
};

export const ORANGE_LABEL = "Zweite Prüfung";
export const ORANGE_HINT =
  "Orange. Kein kritischer IBAN-Fehler. Zweite Prüfung, bevor jemand entscheidet.";

export type AmpelTone = "green" | "orange" | "red" | "gray";

/**
 * Sketch only. The group has not confirmed which checks are critical.
 * A customizable orange range is described in docs/PROPOSAL-orange-settings.md
 * and is not a setting, not an engine verdict, and not verified.
 * Until that decision, IBAN failures stay red and any other failure is orange.
 */
const CRITICAL_CHECK_IDS = new Set([
  "iban-text-vs-xml",
  "iban-mod97",
  "iban-unique-visual",
  "iban-unique-xml",
]);

export function ampelTone(report: Pick<InspectionReport, "verdict" | "checks">): AmpelTone {
  if (report.verdict === "propose_pay") return "green";
  if (report.verdict === "unverifiable") return "gray";
  const failed = report.checks.filter((check) => check.status === "fail");
  const critical = failed.some((check) => CRITICAL_CHECK_IDS.has(check.id));
  if (failed.length > 0 && !critical) return "orange";
  return "red";
}

export function countAmpel(reports: Pick<InspectionReport, "verdict" | "checks">[]): Record<AmpelTone, number> {
  const counts: Record<AmpelTone, number> = { green: 0, orange: 0, red: 0, gray: 0 };
  for (const report of reports) counts[ampelTone(report)] += 1;
  return counts;
}

/** The only HITL transition. It cannot change the code verdict. */
export function nextHumanStatus(action: HumanAction): InspectionReport["humanStatus"] {
  return action === "propose" ? "proposed" : "held";
}

export function withHumanDecision(
  report: InspectionReport,
  action: HumanAction,
): InspectionReport {
  return { ...report, humanStatus: nextHumanStatus(action) };
}

export function summarize(
  reports: Pick<InspectionReport, "verdict" | "humanStatus">[],
): SummaryCounts {
  const counts = { ...EMPTY };
  for (const report of reports) {
    counts.total += 1;
    counts[report.verdict] += 1;
    counts[report.humanStatus] += 1;
  }
  return counts;
}
