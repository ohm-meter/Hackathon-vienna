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

/**
 * Build a live outbox payload from raw JSON files.
 * Requires summary.json (batch complete) and at least one valid rep-*.json.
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

  const reports: InspectionReport[] = [];
  let anyInvalid = false;
  for (const raw of input.reportRaws) {
    try {
      reports.push(parseInspectionReport(raw));
    } catch {
      anyInvalid = true;
    }
  }

  if (reports.length === 0) {
    return {
      ok: false,
      reason: anyInvalid ? "invalid_reports" : "no_reports",
    };
  }

  reports.sort((a, b) => a.id.localeCompare(b.id));
  return { ok: true, summary, reports };
}

/** Browser fetch against the Vite outbox middleware. */
export async function fetchLiveOutbox(
  fetchImpl: typeof fetch = fetch,
): Promise<OutboxLoadResult> {
  try {
    const res = await fetchImpl("/api/outbox");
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
