---
id: RR-2
title: fixtures PDFs + vendors.json
status: Done
assignee: []
created_date: '2026-12-18T12:04:57Z'
updated_date: '2026-12-18T13:07:24Z'
labels: []
dependencies: []
ordinal: 2000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
clean + mismatch-iban PDFs (fictional) under fixtures/invoices; vendors.json already has 3 demos — verify. Owner: Arnold.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Two PDFs present
- [x] #2 vendors.json has 2+ IBANs
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Merged into main by @balazs from feature/rr-2-fixtures (Arnold, 1edcc9d). Verified with the engine: clean-en16931.pdf → propose_pay, mismatch-iban.pdf → hold (vitest in packages/engine/src/extract/invoice.test.ts and packages/agent/src/orchestrator.test.ts).
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @balazs
created: 2026-12-18T12:34:31Z

---

Engine requirements for the fixtures (details: docs/ENGINE.md): clean PDF needs the seller VAT id visible AND in the XML, and that VAT id + IBAN pair must be in fixtures/vendors.json, otherwise the clean invoice is "unverifiable" instead of propose_pay. Write the visible IBAN with an "IBAN:" label.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Two fictional Factur-X-style PDFs (visible text + embedded factur-x.xml, seller Lieferant GmbH Demo DE123456789): clean (both IBANs DE89…) and mismatch (XML IBAN DE12…). vendors.json has 3 demo vendors. Both give the expected verdicts end to end.
<!-- SECTION:FINAL_SUMMARY:END -->
