import {
  parseInspectionReport,
  type InspectionReport,
} from "@rr/shared";

/** Matches packages/agent Summary (docs/ENGINE.md). */
export type OutboxSummary = {
  processed: number;
  propose_pay: number;
  hold: number;
  unverifiable: number;
  awaiting_human: number;
  generatedAt: string;
  vendorsError?: string;
};

export type OutboxLoadOk = {
  ok: true;
  summary: OutboxSummary;
  reports: InspectionReport[];
};

export type OutboxLoadFail = {
  ok: false;
  reason:
    | "missing_summary"
    | "invalid_summary"
    | "no_reports"
    | "invalid_reports"
    | "incomplete_outbox"
    | "fetch_failed";
  detail?: string;
};

export type OutboxLoadResult = OutboxLoadOk | OutboxLoadFail;

const FAIL_COPY: Record<OutboxLoadFail["reason"], string> = {
  missing_summary:
    "Kein abgeschlossener Lauf: summary.json fehlt in outbox/reports.",
  invalid_summary: "summary.json ist ungültig — Oberfläche zeigt keinen Erfolg.",
  no_reports:
    "Lauf ohne gültige Berichte (rep-*.json). Keine bestandene Prüfung.",
  invalid_reports: "Berichte in outbox/reports konnten nicht gelesen werden.",
  incomplete_outbox:
    "Outbox unvollständig: Berichte und summary.json stimmen nicht überein.",
  fetch_failed: "Outbox nicht erreichbar. Zuerst pnpm agent:run ausführen.",
};

export function outboxFailMessage(result: OutboxLoadFail): string {
  return result.detail
    ? `${FAIL_COPY[result.reason]} (${result.detail})`
    : FAIL_COPY[result.reason];
}

function isNonNegInt(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

export function parseOutboxSummary(data: unknown): OutboxSummary | null {
  if (typeof data !== "object" || data === null) return null;
  const row = data as Record<string, unknown>;
  if (
    !isNonNegInt(row.processed) ||
    !isNonNegInt(row.propose_pay) ||
    !isNonNegInt(row.hold) ||
    !isNonNegInt(row.unverifiable) ||
    !isNonNegInt(row.awaiting_human) ||
    typeof row.generatedAt !== "string"
  ) {
    return null;
  }
  const summary: OutboxSummary = {
    processed: row.processed,
    propose_pay: row.propose_pay,
    hold: row.hold,
    unverifiable: row.unverifiable,
    awaiting_human: row.awaiting_human,
    generatedAt: row.generatedAt,
  };
  if (typeof row.vendorsError === "string") {
    summary.vendorsError = row.vendorsError;
  }
  return summary;
}

/** True when every summary counter matches the parsed reports. */
export function summaryMatchesReports(
  summary: OutboxSummary,
  reports: InspectionReport[],
): boolean {
  if (summary.processed !== reports.length) return false;
  let propose_pay = 0;
  let hold = 0;
  let unverifiable = 0;
  let awaiting_human = 0;
  for (const report of reports) {
    if (report.verdict === "propose_pay") propose_pay += 1;
    else if (report.verdict === "hold") hold += 1;
    else unverifiable += 1;
    if (report.humanStatus === "awaiting_human") awaiting_human += 1;
  }
  return (
    summary.propose_pay === propose_pay &&
    summary.hold === hold &&
    summary.unverifiable === unverifiable &&
    summary.awaiting_human === awaiting_human
  );
}

/**
 * Build a live outbox payload from raw JSON files.
 * Requires summary.json (batch complete), every rep-*.json valid, and
 * summary counts matching the reports — never a partial “success”.
 */
export function buildOutboxPayload(input: {
  summaryRaw: unknown | null;
  reportRaws: unknown[];
}): OutboxLoadResult {
  if (input.summaryRaw === null || input.summaryRaw === undefined) {
    return { ok: false, reason: "missing_summary" };
  }
  const summary = parseOutboxSummary(input.summaryRaw);
  if (!summary) {
    return { ok: false, reason: "invalid_summary" };
  }

  if (input.reportRaws.length === 0) {
    return { ok: false, reason: "no_reports" };
  }

  const reports: InspectionReport[] = [];
  for (const raw of input.reportRaws) {
    try {
      reports.push(parseInspectionReport(raw));
    } catch {
      return { ok: false, reason: "invalid_reports" };
    }
  }

  if (!summaryMatchesReports(summary, reports)) {
    return {
      ok: false,
      reason: "incomplete_outbox",
      detail: `summary.processed=${summary.processed}, reports=${reports.length}`,
    };
  }

  reports.sort((a, b) => a.id.localeCompare(b.id));
  return { ok: true, summary, reports };
}

/** Same completed run: do not reset the desk or reopen the popup. */
export function sameOutboxBatch(
  previous: { generatedAt: string; reportIds: string[] } | null,
  next: { generatedAt: string; reportIds: string[] },
): boolean {
  if (!previous) return false;
  if (previous.generatedAt !== next.generatedAt) return false;
  if (previous.reportIds.length !== next.reportIds.length) return false;
  return previous.reportIds.every((id, index) => id === next.reportIds[index]);
}

/**
 * Same standing history list (id + createdAt). Polling must keep object
 * identity so Lupe/PDF does not remount and flash the page canvas white.
 */
export function sameHistoryList(
  previous: InspectionReport[],
  next: InspectionReport[],
): boolean {
  if (previous.length !== next.length) return false;
  return previous.every(
    (report, index) =>
      report.id === next[index]?.id &&
      report.createdAt === next[index]?.createdAt,
  );
}

/** Standing list. One unreadable file does not hide the others. Newest first. */
export function parseCheckedHistory(raws: unknown[]): InspectionReport[] {
  const reports: InspectionReport[] = [];
  for (const raw of raws) {
    try {
      reports.push(parseInspectionReport(raw));
    } catch {
      // skip
    }
  }
  reports.sort(
    (a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id),
  );
  return reports;
}

/** Browser fetch against the Vite outbox middleware. */
export async function fetchLiveOutbox(
  fetchImpl?: typeof fetch,
): Promise<OutboxLoadResult> {
  // Never pass unbound `fetch` as a default arg — calling it unbound drops
  // `this` / Window and throws in browsers (loader would always fetch_failed).
  const doFetch = fetchImpl ?? ((...args: Parameters<typeof fetch>) =>
    globalThis.fetch(...args));
  try {
    const res = await doFetch("/api/outbox");
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as OutboxLoadFail | null;
      if (body && body.ok === false && body.reason) return body;
      return {
        ok: false,
        reason: "fetch_failed",
        detail: `HTTP ${res.status}`,
      };
    }
    const body = (await res.json()) as unknown;
    if (
      typeof body === "object" &&
      body !== null &&
      "ok" in body &&
      (body as { ok: unknown }).ok === false
    ) {
      return body as OutboxLoadFail;
    }
    if (
      typeof body !== "object" ||
      body === null ||
      !("summary" in body) ||
      !("reports" in body)
    ) {
      return { ok: false, reason: "fetch_failed", detail: "unexpected payload" };
    }
    const { summary, reports } = body as {
      summary: unknown;
      reports: unknown[];
    };
    return buildOutboxPayload({
      summaryRaw: summary,
      reportRaws: Array.isArray(reports) ? reports : [],
    });
  } catch (err) {
    return {
      ok: false,
      reason: "fetch_failed",
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}

/** Reports kept after the live batch is replaced. Empty when the list is unreachable. */
export async function fetchCheckedHistory(
  fetchImpl?: typeof fetch,
): Promise<InspectionReport[]> {
  const doFetch = fetchImpl ?? ((...args: Parameters<typeof fetch>) =>
    globalThis.fetch(...args));
  try {
    const res = await doFetch("/api/outbox/history");
    if (!res.ok) return [];
    const body = (await res.json()) as { reports?: unknown };
    return parseCheckedHistory(Array.isArray(body.reports) ? body.reports : []);
  } catch {
    return [];
  }
}
