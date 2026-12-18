---
id: RR-17
title: 'web: highlight where the IBANs differ'
status: To Do
assignee:
  - '@balazs'
created_date: '2026-12-18T14:19:36Z'
labels:
  - ux
dependencies: []
ordinal: 20000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
When page IBAN and XML IBAN differ, show both in groups of four, one above the other, with differing characters highlighted, readable from the back of the room.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Shown only when both IBANs exist and differ
- [ ] #2 Grouping and per-character diff tested, including different lengths
- [ ] #3 pnpm check passes
<!-- AC:END -->
