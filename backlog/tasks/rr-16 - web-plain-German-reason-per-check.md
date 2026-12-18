---
id: RR-16
title: 'web: plain German reason per check'
status: Done
assignee:
  - '@balazs'
created_date: '2026-12-18T14:19:35Z'
updated_date: '2026-12-18T14:27:18Z'
labels:
  - ux
dependencies: []
ordinal: 19000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Checks show the engine id and English evidence (e.g. "Visual VAT id … ≠ XML VAT id …"). Show one German sentence per check id/status with the real values, keep the English evidence as small detail.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Every check id the engine/agent emits has German text for fail, pass and not_checkable (unknown ids fall back safely)
- [x] #2 Values (IBANs, amounts, VAT ids) come from the report, never invented
- [x] #3 Tests; pnpm check passes
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
lib/check-reasons.ts: German sentence per check id/status, values only from the report layers; English evidence + id kept as detail. Test scans engine/agent sources so every emitted id has text. Review fix: vendor-list not_checkable wording now covers "IBAN listed but issuer not confirmed".
<!-- SECTION:FINAL_SUMMARY:END -->
