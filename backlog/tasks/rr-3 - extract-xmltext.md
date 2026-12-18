---
id: RR-3
title: extract xml+text
status: Done
assignee:
  - '@balazs'
created_date: '2026-12-18T12:04:58Z'
updated_date: '2026-12-18T13:07:25Z'
labels: []
dependencies:
  - RR-2
ordinal: 3000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Extract text layer + embedded Factur-X/ZUGFeRD XML via @attestwire/en16931. Owner: Balazs. packages/engine/src/extract
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Extract works on clean fixture PDF
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. RR-3.1 embedded XML layer (@attestwire/en16931 extractFacturX + parseCiiInvoice) → LayerSnapshot.
2. RR-3.2 visible text layer (PDF text lib) → LayerSnapshot via deterministic regex.
3. RR-3.3 extractInvoice(pdf) combines both layers; tested on fixtures/invoices/clean-en16931.pdf (needs RR-2).
3.1 and 3.2 run in parallel (one coding agent each); 3.3 after both. Parsing is pure (string in → snapshot out) so it is testable before fixtures exist.
<!-- SECTION:PLAN:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Done via RR-3.1 (XML layer), RR-3.2 (visible text), RR-3.3 (extractInvoice), RR-3.4 (multiple payee IBANs). Extraction works on fixtures/invoices/clean-en16931.pdf. Two review rounds (GPT code-reviewer) fixed. API documented in docs/ENGINE.md.
<!-- SECTION:FINAL_SUMMARY:END -->
