import type { CheckResult, InspectionReport } from "@rr/shared";

/**
 * Checks without which we must not propose payment. If one of them could not
 * be run, the verdict is "unverifiable" — never a silent propose_pay
 * (AGENTS.md rule 3). Other checks (e.g. P1 VIES) only matter when they fail.
 */
export const CORE_CHECK_IDS = [
  "iban-text-vs-xml",
  "iban-mod97",
  "vendor-list",
] as const;

/** Deterministic verdict — never an LLM. */
export function decideVerdict(
  checks: CheckResult[],
): InspectionReport["verdict"] {
  if (checks.some((c) => c.status === "fail")) return "hold";
  // Each core check exactly once and passing; a duplicate or contradicting
  // result for the same id is never resolved in favour of paying.
  for (const id of CORE_CHECK_IDS) {
    const results = checks.filter((c) => c.id === id);
    if (results.length !== 1 || results[0]!.status !== "pass") {
      return "unverifiable";
    }
  }
  return "propose_pay";
}
