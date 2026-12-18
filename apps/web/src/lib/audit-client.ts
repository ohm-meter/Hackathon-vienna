/**
 * RR-20/21: browser side of the audit log. Requests are validated again on
 * the server (apps/web/audit-api-plugin.ts); verdict and file are taken from
 * the report on disk there, never from the browser.
 */
import type { InspectionReport } from "@rr/shared";
import { CONFIGURABLE_CHECKS } from "./orange-settings";

export const REVIEWER_KEY = "rr-reviewer";
const STATUSES = ["awaiting_human", "proposed", "held", "dismissed"] as const;
type HumanStatus = (typeof STATUSES)[number];

export type DecisionRequest = {
  reportId: string;
  reportCreatedAt: string;
  from: HumanStatus;
  to: HumanStatus;
  reviewer: string;
};

/** Trimmed, no control characters, at most 60 characters. */
export function cleanReviewer(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 60);
}

/** Server-side validation of a decision request body. */
export function parseDecisionRequest(body: unknown): DecisionRequest | null {
  if (typeof body !== "object" || body === null) return null;
  const b = body as Record<string, unknown>;
  if (typeof b.reportId !== "string" || !/^rep-[a-z0-9-]{1,100}$/.test(b.reportId)) return null;
  if (typeof b.reportCreatedAt !== "string" || b.reportCreatedAt.length > 40) return null;
  if (!STATUSES.includes(b.from as HumanStatus) || !STATUSES.includes(b.to as HumanStatus)) {
    return null;
  }
  if (b.to !== "proposed" && b.to !== "held") return null;
  return {
    reportId: b.reportId,
    reportCreatedAt: b.reportCreatedAt,
    from: b.from as HumanStatus,
    to: b.to as HumanStatus,
    reviewer: cleanReviewer(b.reviewer),
  };
}

export function parseExportRequest(body: unknown): { rows: number; reviewer: string } | null {
  if (typeof body !== "object" || body === null) return null;
  const b = body as Record<string, unknown>;
  if (typeof b.rows !== "number" || !Number.isInteger(b.rows) || b.rows < 0 || b.rows > 100000) {
    return null;
  }
  return { rows: b.rows, reviewer: cleanReviewer(b.reviewer) };
}

const SOFTENABLE = new Set<string>(CONFIGURABLE_CHECKS.map((c) => c.id));

type LoggedEntry = { type: string; reportId?: string; reportCreatedAt?: string; to?: string };

/**
 * The status this exact report version has in the audit log: the `to` of
 * its last decision, else awaiting_human. The server uses this as `from`
 * (never the browser's claim), so the history has no gaps or forks.
 */
export function loggedStatus(
  report: { id: string; createdAt: string },
  entries: LoggedEntry[],
): HumanStatus {
  const last = [...entries]
    .reverse()
    .find(
      (e) =>
        e.type === "decision" &&
        e.reportId === report.id &&
        e.reportCreatedAt === report.createdAt,
    );
  return STATUSES.includes(last?.to as HumanStatus) ? (last!.to as HumanStatus) : "awaiting_human";
}

/**
 * Server-side rules for a decision, evaluated under the audit lock:
 * - no-op transitions (against the logged status) are refused
 * - proposing is refused when any failed check is locked red (same rule as
 *   the desk: only configurable checks may be softened to orange)
 */
export function decisionPrecondition(
  d: DecisionRequest,
  report: { id: string; createdAt: string; checks: { id: string; status: string }[] },
  entries: LoggedEntry[],
): string | null {
  if (d.to === "proposed") {
    const red = report.checks.some((c) => c.status === "fail" && !SOFTENABLE.has(c.id));
    if (red) return "red_cannot_be_proposed";
  }
  if (loggedStatus(report, entries) === d.to) return "no_change";
  return null;
}

export type PostResult = { ok: true } | { ok: false; reason: string };

async function post(path: string, body: unknown): Promise<PostResult> {
  try {
    const res = await globalThis.fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) return { ok: true };
    const data = (await res.json().catch(() => null)) as { reason?: unknown } | null;
    return { ok: false, reason: typeof data?.reason === "string" ? data.reason : `HTTP ${res.status}` };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.name : "network" };
  }
}

export function logDecision(
  report: InspectionReport,
  from: HumanStatus,
  to: HumanStatus,
  reviewer: string,
): Promise<PostResult> {
  return post("/api/audit/decision", {
    reportId: report.id,
    reportCreatedAt: report.createdAt,
    from,
    to,
    reviewer,
  } satisfies DecisionRequest);
}

export function logExport(rows: number, reviewer: string): Promise<PostResult> {
  return post("/api/audit/export", { rows, reviewer });
}
