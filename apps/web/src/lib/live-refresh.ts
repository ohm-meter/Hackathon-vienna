/**
 * RR-14: live refresh. The page polls /api/outbox every second (App.tsx);
 * this decides what a poll result does to the desk.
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
      /** Consecutive transient failures while refreshing. */
      failedPolls: number;
    }
  | { status: "empty"; fail: OutboxLoadFail };

/** Failures that are expected while a run is in progress. */
const TRANSIENT = new Set<OutboxLoadFail["reason"]>([
  "missing_summary",
  "incomplete_outbox",
  "fetch_failed",
]);

/**
 * A run takes a second or two. If the outbox stays incomplete longer than
 * this many polls (~8 s at the 1 s poll), the last complete run is no longer shown: a
 * stuck or broken run must never keep an old green desk on screen.
 */
export const MAX_TRANSIENT_POLLS = 8;

export function nextLoadState(current: LoadState, result: OutboxLoadResult): LoadState {
  if (result.ok) {
    if (
      current.status === "ready" &&
      !current.refreshing &&
      current.summary.generatedAt === result.summary.generatedAt
    ) {
      return current; // same run: keep identity, no re-render
    }
    return {
      status: "ready",
      bases: result.reports,
      summary: result.summary,
      refreshing: false,
      failedPolls: 0,
    };
  }
  if (
    current.status === "ready" &&
    TRANSIENT.has(result.reason) &&
    current.failedPolls + 1 < MAX_TRANSIENT_POLLS
  ) {
    return { ...current, refreshing: true, failedPolls: current.failedPolls + 1 };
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

/**
 * Selection survives a new run only for the same invoice: same file and same
 * content (see identityKey). Report ids are file-name slugs and can move to
 * another file when names collide, so they are not used for this.
 */
export function keepSelection(
  previousKey: string,
  reports: InspectionReport[],
  identity: (r: InspectionReport) => string,
): { key: string; kept: boolean } {
  if (reports.some((r) => identity(r) === previousKey)) return { key: previousKey, kept: true };
  const fallback = reports.find((r) => r.verdict === "hold") ?? reports[0];
  return { key: fallback ? identity(fallback) : "", kept: false };
}
