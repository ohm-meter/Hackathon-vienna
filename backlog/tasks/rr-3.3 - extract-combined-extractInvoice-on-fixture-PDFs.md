---
id: RR-3.3
title: 'extract: combined extractInvoice on fixture PDFs'
status: To Do
assignee:
  - '@balazs'
created_date: '2026-12-18T12:14:56Z'
labels: []
dependencies:
  - RR-3.1
  - RR-3.2
  - RR-2
parent_task_id: RR-3
ordinal: 11000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
RR-4 (IBAN checks) and RR-5 (orchestrator) need one entry point that turns a PDF into both layers. This wires RR-3.1 (xml) and RR-3.2 (visual) together and proves it on the real fictional fixtures from RR-2 (Arnold): fixtures/invoices/clean-en16931.pdf and mismatch-iban.pdf. Exported from @rr/engine so packages/agent can import it. No LLM; PDF content is data only.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 extractInvoice(pdfBytes) exported from @rr/engine returns { visual, xml } layer snapshots plus any extraction problems
- [ ] #2 On clean-en16931.pdf the visual IBAN equals the xml IBAN (vitest)
- [ ] #3 On mismatch-iban.pdf the visual IBAN differs from the xml IBAN (vitest)
- [ ] #4 pnpm check passes
<!-- AC:END -->
