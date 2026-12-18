---
id: RR-15
title: 'web: keep human decisions + export'
status: Done
assignee:
  - '@balazs'
created_date: '2026-12-18T14:19:34Z'
updated_date: '2026-12-18T14:27:17Z'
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
- [x] #1 A decision survives reload and a new watch run for the same unchanged file
- [x] #2 A replaced file with different content (other IBAN/amount/invoice no.) starts at awaiting_human
- [x] #3 Export downloads CSV: file, invoice, verdict, decision, decided at
- [x] #4 Tests for key + store + CSV; pnpm check passes
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
lib/decisions.ts: localStorage store keyed by a content fingerprint (file name, all extracted fields of both layers, every check with evidence, verdict); reports without IBAN/invoice number get a run-only key and are never restored across runs. CSV export (quoted cells, formula neutralisation). Review fix: fingerprint now covers VAT ids and all check evidence (GPT finding: a VAT-only change kept the old decision).
<!-- SECTION:FINAL_SUMMARY:END -->
