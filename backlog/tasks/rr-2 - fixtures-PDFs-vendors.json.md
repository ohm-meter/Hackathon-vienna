---
id: RR-2
title: fixtures PDFs + vendors.json
status: To Do
assignee: []
created_date: '2026-12-18T12:04:57Z'
updated_date: '2026-12-18T12:34:31Z'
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
- [ ] #1 Two PDFs present
- [ ] #2 vendors.json has 2+ IBANs
<!-- AC:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @balazs
created: 2026-12-18T12:34:31Z

---

Engine requirements for the fixtures (details: docs/ENGINE.md): clean PDF needs the seller VAT id visible AND in the XML, and that VAT id + IBAN pair must be in fixtures/vendors.json, otherwise the clean invoice is "unverifiable" instead of propose_pay. Write the visible IBAN with an "IBAN:" label.

---
<!-- COMMENTS:END -->
