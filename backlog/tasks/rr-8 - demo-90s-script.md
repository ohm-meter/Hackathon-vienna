---
id: RR-8
title: demo-90s-script
status: Done
assignee: []
created_date: '2026-12-18T12:05:01Z'
updated_date: '2026-12-18T13:17:30Z'
labels: []
dependencies: []
modified_files:
  - docs/DEMO-90s.md
ordinal: 8000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Finalize docs/DEMO-90s.md. Owner: Arnold.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 90s script ready for pitch
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Add clean-en16931-b.pdf copy. 2. Align DEMO-90s with real fixtures (INV numbers, 1190.00) and Orange-on-main. 3. Document UI fixture path vs live agent:run.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
clean-en16931-b.pdf added; DEMO-90s documents UI fixtures (2 propose + 1 hold) and live inbox path; Orange kept because rr-7-orange-settings is on main. pnpm check green. Also marked Done on main in 64cf070 after the pitch script landed in d6200cd.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
DEMO-90s matches the real repo: three fixture PDFs (clean, clean-b copy, mismatch), amounts/invoice numbers from engine, Orange references kept (on main). UI can demo the Summary without outbox via fixtures/reports. Verified: pnpm check green; docs list the same files as fixtures/invoices. No send and no payment.
<!-- SECTION:FINAL_SUMMARY:END -->
