/**
 * RR-14: live refresh. The page polls /api/outbox; this decides what a poll
 * result does to the desk.
 *
 * During an orchestrator run summary.json is removed first and written last,
 * so a poll in the middle sees `missing_summary` or `incomplete_outbox`.
 * Those must never blank a desk that shows a complete run: we keep the last
 * good run and mark it `refreshing`. A finished run without reports
 * (`no_reports`) or a broken summary replaces the desk — never a fake OK.
 */
import type { InspectionReport } from "@rr/shared";
import type { OutboxLoadFail, OutboxLoadResult, OutboxSummary } from "./outbox-reports";

export type LoadState =
  | { status: "loading" }
  | {
      status: "ready";
      bases: InspectionReport[];
      summary: OutboxSummary;
      /** A newer run is being written; showing the last complete one. */
      refreshing: boolean;
    }
  | { status: "empty"; fail: OutboxLoadFail };

/** Failures that are expected while a run is in progress. */
const TRANSIENT = new Set<OutboxLoadFail["reason"]>([
  "missing_summary",
  "incomplete_outbox",
  "fetch_failed",
]);

export const POLL_MS = 1500;

export function nextLoadState(current: LoadState, result: OutboxLoadResult): LoadState {
  if (result.ok) {
    if (
      current.status === "ready" &&
      !current.refreshing &&
      current.summary.generatedAt === result.summary.generatedAt
    ) {
      return current; // same run: keep identity, no re-render
    }
    return { status: "ready", bases: result.reports, summary: result.summary, refreshing: false };
  }
  if (current.status === "ready" && TRANSIENT.has(result.reason)) {
    return current.refreshing ? current : { ...current, refreshing: true };
  }
  if (
    current.status === "empty" &&
    current.fail.reason === result.reason &&
    current.fail.detail === result.detail
  ) {
    return current;
  }
  return { status: "empty", fail: result };
}

/** Keep the selection if it is still in the run, else prefer a hold. */
export function keepSelection(previousId: string, reports: InspectionReport[]): string {
  if (reports.some((r) => r.id === previousId)) return previousId;
  return reports.find((r) => r.verdict === "hold")?.id ?? reports[0]?.id ?? "";
}
