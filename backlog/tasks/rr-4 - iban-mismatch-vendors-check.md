---
id: RR-4
title: iban-mismatch + vendors check
status: To Do
assignee:
  - '@balazs'
created_date: '2026-12-18T12:04:58Z'
updated_date: '2026-12-18T12:26:33Z'
labels: []
dependencies:
  - RR-3
ordinal: 4000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Wire checkIbanTextVsXml + vendor list + decideVerdict. Owner: Balazs.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 mismatch fixture yields hold
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
From RR-3.2/RR-3.4: both extract layers can return a multiple_ibans problem (layer.iban then undefined). With today's decideVerdict that only yields not_checkable checks → "unverifiable", not "hold". A second payee IBAN is the fraud signal, so map multiple_ibans (visual or xml) to a FAIL check → hold.
<!-- SECTION:NOTES:END -->
