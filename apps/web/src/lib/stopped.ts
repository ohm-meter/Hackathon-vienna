import type { InspectionReport } from "@rr/shared";
import { ampelTone } from "./human-status";
import type { OrangeSettings } from "./orange-settings";

/** What the desk has stopped from being paid: count and sum (showcase counter). */
export type StoppedTotal = {
  count: number;
  /** Sum in cents of the invoices with a readable amount. */
  cents: number;
  /** Stopped invoices without a readable amount (not in the sum). */
  unknownAmount: number;
};

/**
 * An invoice counts as stopped when the code holds it red (it cannot be
 * proposed) or a human held it. The amount is the one the payment would use:
 * the XML layer (what the ERP pays from), else the printed one.
 */
export function stoppedTotal(
  reports: InspectionReport[],
  settings: OrangeSettings,
): StoppedTotal {
  let count = 0;
  let cents = 0;
  let unknownAmount = 0;
  for (const report of reports) {
    const stopped = report.humanStatus === "held" || ampelTone(report, settings) === "red";
    if (!stopped || report.humanStatus === "proposed") continue;
    count++;
    const value = toCents(report.layers.xml?.amountDue ?? report.layers.visual?.amountDue);
    if (value === null) unknownAmount++;
    else cents += value;
  }
  return { count, cents, unknownAmount };
}

/** "1190.00" → 119000; anything else → null (never guessed). */
export function toCents(amount: string | undefined): number | null {
  if (!amount) return null;
  const m = /^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(amount.trim());
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] ?? "0").padEnd(2, "0"));
}

export function formatEuro(cents: number): string {
  return new Intl.NumberFormat("de-AT", { style: "currency", currency: "EUR" }).format(
    cents / 100,
  );
}
