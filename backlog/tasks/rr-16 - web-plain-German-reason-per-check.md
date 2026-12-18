---
id: RR-16
title: 'web: plain German reason per check'
status: To Do
assignee:
  - '@balazs'
created_date: '2026-12-18T14:19:35Z'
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
- [ ] #1 Every check id the engine/agent emits has German text for fail, pass and not_checkable (unknown ids fall back safely)
- [ ] #2 Values (IBANs, amounts, VAT ids) come from the report, never invented
- [ ] #3 Tests; pnpm check passes
<!-- AC:END -->
