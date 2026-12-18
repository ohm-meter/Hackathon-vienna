---
id: RR-17
title: 'web: highlight where the IBANs differ'
status: Done
assignee:
  - '@balazs'
created_date: '2026-12-18T14:19:36Z'
updated_date: '2026-12-18T14:27:18Z'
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
- [x] #1 Shown only when both IBANs exist and differ
- [x] #2 Grouping and per-character diff tested, including different lengths
- [x] #3 pnpm check passes
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
lib/iban-diff.ts + components/IbanDiff.tsx: both IBANs in groups of four, differing characters highlighted, only when both exist and differ. No review findings.
<!-- SECTION:FINAL_SUMMARY:END -->
