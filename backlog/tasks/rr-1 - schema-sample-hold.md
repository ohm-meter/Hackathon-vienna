---
id: RR-1
title: schema + sample-hold
status: Done
assignee:
  - '@oliver'
created_date: '2026-12-18T12:04:56Z'
updated_date: '2026-12-18T12:15:14Z'
labels: []
dependencies: []
ordinal: 1000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Zod InspectionReport + fixtures/reports/sample-hold.json; vitest green. Owner: Oliver. Path: packages/shared.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Schema validates sample-hold
- [x] #2 pnpm --filter @rr/shared test passes
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Read the existing Zod InspectionReport schema and fixtures/reports/sample-hold.json.
2. Run pnpm --filter @rr/shared test and the shared typecheck.
3. Change the schema or fixture only if validation fails.
4. Record the test evidence and finish the task.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Schema and fixture were already on main (packages/shared/src/report-schema.ts, fixtures/reports/sample-hold.json). pnpm --filter @rr/shared test: 1 passed. pnpm --filter @rr/shared typecheck: exit 0. pnpm check: exit 0 (shared, web, engine, agent). No schema change required.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
InspectionReport (Zod) validates fixtures/reports/sample-hold.json: verdict hold, humanStatus awaiting_human, visual IBAN ≠ XML IBAN. Shared vitest and pnpm check are green. The schema and fixture were already in the skeleton; this task records that verification.
<!-- SECTION:FINAL_SUMMARY:END -->
