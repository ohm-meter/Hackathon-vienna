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
