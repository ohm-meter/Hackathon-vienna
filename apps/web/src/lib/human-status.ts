import type { InspectionReport } from "@rr/shared";
import {
  DEFAULT_ORANGE_SETTINGS,
  LOCKED_RED_CHECKS,
  type ConfigurableCheckId,
  type OrangeSettings,
} from "./orange-settings";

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

export const VERDICT_HINT: Record<InspectionReport["verdict"], string> = {
  propose_pay: "Grün. IBAN und Lieferant stimmen. Nur ein Vorschlag, keine Zahlung.",
  hold: "Rot. Eine Prüfung ist für diese Einstellung kritisch.",
  unverifiable: "Grau. Nicht prüfbar. Was wir nicht prüfen, wird nie stillschweigend freigegeben.",
};

export const ORANGE_LABEL = "Zweite Prüfung";
export const ORANGE_HINT =
  "Orange. Für diese Einstellung keine kritische Prüfung. Zweite Prüfung, keine Freigabe.";

export type AmpelTone = "green" | "orange" | "red" | "gray";

const LOCKED_RED_IDS = new Set<string>(LOCKED_RED_CHECKS.map((check) => check.id));

function stanceFor(
  id: string,
  settings: OrangeSettings,
): "locked-red" | "red" | "orange" | "other" {
  if (LOCKED_RED_IDS.has(id)) return "locked-red";
  if (id in settings) return settings[id as ConfigurableCheckId];
  return "other";
}

/** Settings recolor a hold. They cannot turn a report green or hide an IBAN failure. */
export function ampelTone(
  report: Pick<InspectionReport, "verdict" | "checks">,
  settings: OrangeSettings = DEFAULT_ORANGE_SETTINGS,
): AmpelTone {
  if (report.verdict === "propose_pay") return "green";
  if (report.verdict === "unverifiable") return "gray";
  const failed = report.checks.filter((check) => check.status === "fail");
  if (failed.length === 0) return "red";
  const softened = failed.every((check) => stanceFor(check.id, settings) === "orange");
  return softened ? "orange" : "red";
}

/** Same words as the Ampel: soft VAT hold → „Zweite Prüfung“, not „Anhalten“. */
export function ampelLabel(
  report: Pick<InspectionReport, "verdict" | "checks">,
  settings: OrangeSettings = DEFAULT_ORANGE_SETTINGS,
): string {
  return ampelTone(report, settings) === "orange"
    ? ORANGE_LABEL
    : VERDICT_LABEL[report.verdict];
}

export function ampelHint(
  report: Pick<InspectionReport, "verdict" | "checks">,
  settings: OrangeSettings = DEFAULT_ORANGE_SETTINGS,
): string {
  return ampelTone(report, settings) === "orange"
    ? ORANGE_HINT
    : VERDICT_HINT[report.verdict];
}

export function countAmpel(
  reports: Pick<InspectionReport, "verdict" | "checks">[],
  settings: OrangeSettings = DEFAULT_ORANGE_SETTINGS,
): Record<AmpelTone, number> {
  const counts: Record<AmpelTone, number> = { green: 0, orange: 0, red: 0, gray: 0 };
  for (const report of reports) counts[ampelTone(report, settings)] += 1;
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

/** Popup line after a batch. One invoice keeps the singular. */
export function checkedHeading(count: number): string {
  if (count === 1) return "1 Rechnung geprüft";
  return `${count} Rechnungen geprüft`;
}

/** Red is a hard stop. Orange and green may still be proposed; nothing is sent. */
export function canPropose(tone: AmpelTone): boolean {
  return tone !== "red";
}
