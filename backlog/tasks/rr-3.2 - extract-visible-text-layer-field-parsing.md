---
id: RR-3.2
title: 'extract: visible text layer + field parsing'
status: To Do
assignee:
  - '@balazs'
created_date: '2026-12-18T12:14:50Z'
labels: []
dependencies: []
references:
  - packages/shared/src/report-schema.ts
  - packages/engine/src/iban.ts
parent_task_id: RR-3
ordinal: 10000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The other half of the mismatch check: what a human sees on the PDF. `@attestwire/en16931` does not read the text layer, so a PDF-text library is needed (e.g. unpdf or pdfjs-dist; pick one that runs in Node 22 and note the choice in the task). Field parsing must be deterministic regex/code, no LLM, PDF text is data only (AGENTS.md). Output must fit `LayerSnapshotSchema` (iban, amountDue, invoiceNumber, vatId, rawExcerpt). Owner path: packages/engine/src/extract.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Function takes PDF bytes and returns the visual LayerSnapshot built from the text layer
- [ ] #2 Text-to-fields parsing is a separate pure function with vitest tests covering IBANs written with spaces, without spaces, and lowercase
- [ ] #3 No IBAN found leaves iban undefined (downstream becomes not_checkable); more than one distinct IBAN is reported, not silently picking one
- [ ] #4 Chosen PDF-text library recorded in task notes; pnpm --filter @rr/engine test and typecheck pass
<!-- AC:END -->
