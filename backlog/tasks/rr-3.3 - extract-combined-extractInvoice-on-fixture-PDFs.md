---
id: RR-3.3
title: 'extract: combined extractInvoice on fixture PDFs'
status: Done
assignee:
  - '@balazs'
created_date: '2026-12-18T12:14:56Z'
updated_date: '2026-12-18T13:07:25Z'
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
- [x] #1 extractInvoice(pdfBytes) exported from @rr/engine returns { visual, xml } layer snapshots plus any extraction problems
- [x] #2 On clean-en16931.pdf the visual IBAN equals the xml IBAN (vitest)
- [x] #3 On mismatch-iban.pdf the visual IBAN differs from the xml IBAN (vitest)
- [x] #4 pnpm check passes
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. extractInvoice(pdf) in src/extract/invoice.ts: runs extractVisibleLayer + extractXmlLayer, returns { visual?, xml?, problems (multiple_ibans per layer), notes (why a layer is missing) }; never throws.
2. Export once from engine index (single LayerSnapshot type), unify amountDue format to "1190.00" on both layers.
3. Test with generated Factur-X-style PDFs (pdf-lib, dev-only helper src/testing/invoice-pdf.ts). Fixture-PDF ACs wait for RR-2.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Review notes from RR-3.1/3.2 (for the combining step):
- Amount formats differ: xml amountDue is "1190.00 EUR", visual amountDue is "1190.00" (no currency). Normalize to one format before any amount comparison.
- xml.ts and text.ts both export a type named LayerSnapshot; `export *` of both from engine index.ts will clash — export it once (ideally from @rr/shared) and import it in both.
- Neither xml.ts nor text.ts is exported from packages/engine/src/index.ts yet.
- extractXmlLayer is sync, extractVisibleLayer is async → extractInvoice is async.

extractInvoice in src/extract/invoice.ts (exported from @rr/engine), single LayerSnapshot export, amountDue "1190.00" on both layers. Reads all embedded *.xml attachments (pdf.js) and compares their payee IBANs. Tested end-to-end on generated Factur-X-style PDFs (@rr/engine/testing, pdf-lib devDependency): clean → propose_pay, mismatch → hold, second XML attachment → hold, no XML / garbage → unverifiable. AC #2/#3 still wait for the real RR-2 fixture PDFs.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
extractInvoice(pdf) in packages/engine/src/extract/invoice.ts reads both layers (and every embedded XML attachment), never throws. Verified on the real RR-2 fixtures: clean → visual = XML IBAN, mismatch → they differ. pnpm check green (engine 74, agent 12, web 8).
<!-- SECTION:FINAL_SUMMARY:END -->
