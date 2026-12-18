---
id: RR-3
title: extract xml+text
status: In Progress
assignee:
  - '@balazs'
created_date: '2026-12-18T12:04:58Z'
updated_date: '2026-12-18T12:14:49Z'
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
- [ ] #1 Extract works on clean fixture PDF
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. RR-3.1 embedded XML layer (@attestwire/en16931 extractFacturX + parseCiiInvoice) → LayerSnapshot.
2. RR-3.2 visible text layer (PDF text lib) → LayerSnapshot via deterministic regex.
3. RR-3.3 extractInvoice(pdf) combines both layers; tested on fixtures/invoices/clean-en16931.pdf (needs RR-2).
3.1 and 3.2 run in parallel (one coding agent each); 3.3 after both. Parsing is pure (string in → snapshot out) so it is testable before fixtures exist.
<!-- SECTION:PLAN:END -->
