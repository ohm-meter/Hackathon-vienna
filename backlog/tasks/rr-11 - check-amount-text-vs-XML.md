---
id: RR-11
title: 'check: amount text vs XML'
status: Done
assignee:
  - '@balazs'
created_date: '2026-12-18T13:18:27Z'
updated_date: '2026-12-18T13:19:05Z'
labels: []
dependencies: []
references:
  - packages/engine/src/inspect.ts
  - docs/ENGINE.md
ordinal: 13000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Second manipulation type for the demo: the page shows one amount (what the clerk approves) while the embedded XML (what the ERP pays) carries another, e.g. 1.190,00 vs 11900.00. Both layers already extract amountDue in the same format ("1190.00"), so this is one more deterministic check in @rr/engine. Not a core check: a page without a readable amount must not make every real invoice unverifiable; only a proven difference matters.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Check amount-text-vs-xml fails when visible and XML amountDue differ, and inspectLayers then yields hold
- [x] #2 Equal amounts pass; a missing amount on either layer is not_checkable and does not change the verdict on its own
- [x] #3 Real fixtures unchanged: clean-en16931.pdf → propose_pay, mismatch-iban.pdf → hold
- [x] #4 docs/ENGINE.md lists the check; pnpm check passes
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. checkAmountTextVsXml in checks/iban-mismatch.ts (same style as checkVatIdTextVsXml): both present → compare as numbers to the cent; differ → fail; missing → not_checkable (non-core).
2. Add to inspectLayers. 3. Tests: inspect.test (equal, differ, missing) + generated PDF with 1.190,00 vs 11900.00 → hold. 4. docs/ENGINE.md checks table.
<!-- SECTION:PLAN:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
checkAmountTextVsXml (packages/engine/src/checks/iban-mismatch.ts), wired into inspectLayers: amounts compared in cents; different → fail → hold; missing → not_checkable (non-core, does not block). Tests: snapshot level + generated PDF (1.190,00 vs 11900.00 → hold); real fixtures unchanged. docs/ENGINE.md updated. pnpm check green (engine 78).
<!-- SECTION:FINAL_SUMMARY:END -->
