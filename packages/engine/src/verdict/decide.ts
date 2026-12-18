import type { CheckResult, InspectionReport } from "@rr/shared";

/** Deterministic verdict — never an LLM. */
export function decideVerdict(
  checks: CheckResult[],
): InspectionReport["verdict"] {
  const hasFail = checks.some((c) => c.status === "fail");
  if (hasFail) return "hold";
  const criticalMissing = checks.every((c) => c.status === "not_checkable");
  if (criticalMissing) return "unverifiable";
  return "propose_pay";
}
