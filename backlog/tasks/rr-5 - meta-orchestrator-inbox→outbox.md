---
id: RR-5
title: meta-orchestrator inbox→outbox
status: Done
assignee:
  - '@balazs'
created_date: '2026-12-18T12:04:59Z'
updated_date: '2026-12-18T13:07:25Z'
labels: []
dependencies:
  - RR-3
  - RR-4
ordinal: 5000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Replace stub in packages/agent/src/meta.ts with real extract+checks. Owner: Balazs.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 inbox PDFs produce reports + summary.json
- [x] #2 A PDF that cannot be read yields an unverifiable report with not_checkable evidence; the run never crashes on one bad file
- [x] #3 Every report validates against InspectionReportSchema; humanStatus is awaiting_human; hold reports carry a draft supplier message that is never sent
- [x] #4 Report ids/file names are sanitized and unique; old reports from previous runs do not leak into summary.json
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. packages/agent/src/orchestrator.ts: processInbox({ root, now }) → reads inbox/*.pdf, extractInvoice + inspectLayers per file, builds + validates InspectionReport, writes outbox/reports/<id>.json + summary.json. Clears old rep-*.json first.
2. meta.ts becomes thin CLI over processInbox (no sample-hold fallback).
3. Broken vendors.json → empty vendor list → vendor-list not_checkable → unverifiable (never pay).
4. vitest with generated clean / mismatch / no-XML / garbage PDFs in a temp dir.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implemented packages/agent/src/orchestrator.ts (processInbox) + thin CLI meta.ts; sample-hold fallback removed (empty inbox → processed 0). Smoke run of `pnpm agent:run` with generated PDFs: clean → propose_pay, mismatch → hold. 11 vitest tests.
Code review (GPT code-reviewer) found 9 issues; fixed 1-7 with regression tests: second XML attachment with other IBAN → hold; "DE 12 …" IBANs and unreadable "IBAN:" labels; inbox read before clearing (missing inbox fails the run, old reports kept); 20 MiB limit; per-file fallback report; symlinked outbox refused; cleanup files-only + atomic writes, summary last. #8 (text hidden under shapes still read) documented as P0 limit in docs/ENGINE.md; #9 = real fixtures (RR-2).
Kept In Progress until the run on the real RR-2 fixture PDFs.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
processInbox (packages/agent/src/orchestrator.ts) + CLI `pnpm agent:run`: inbox/*.pdf → validated InspectionReports (awaiting_human, draft supplier message on hold, never sent) + summary.json. Real run on RR-2 fixtures: processed 2, propose_pay 1, hold 1. Hardened after review (fallback per file, 20 MiB limit, no cleanup on inbox failure, symlink refusal, atomic writes).
<!-- SECTION:FINAL_SUMMARY:END -->
