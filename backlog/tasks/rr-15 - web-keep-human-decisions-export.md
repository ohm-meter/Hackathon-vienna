---
id: RR-15
title: 'web: keep human decisions + export'
status: To Do
assignee:
  - '@balazs'
created_date: '2026-12-18T14:19:34Z'
labels:
  - ux
dependencies: []
ordinal: 18000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Decisions (propose/hold) live only in React state, so a reload or a new run resets the desk. Persist in localStorage with a content fingerprint and add a CSV export as an audit trail. Still only humanStatus; nothing sent or paid.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A decision survives reload and a new watch run for the same unchanged file
- [ ] #2 A replaced file with different content (other IBAN/amount/invoice no.) starts at awaiting_human
- [ ] #3 Export downloads CSV: file, invoice, verdict, decision, decided at
- [ ] #4 Tests for key + store + CSV; pnpm check passes
<!-- AC:END -->
