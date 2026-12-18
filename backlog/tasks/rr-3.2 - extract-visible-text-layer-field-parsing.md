---
id: RR-3.2
title: 'extract: visible text layer + field parsing'
status: Done
assignee:
  - '@balazs'
created_date: '2026-12-18T12:14:50Z'
updated_date: '2026-12-18T12:34:31Z'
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
- [x] #1 Function takes PDF bytes and returns the visual LayerSnapshot built from the text layer
- [x] #2 Text-to-fields parsing is a separate pure function with vitest tests covering IBANs written with spaces, without spaces, and lowercase
- [x] #3 No IBAN found leaves iban undefined (downstream becomes not_checkable); more than one distinct IBAN is reported, not silently picking one
- [x] #4 Chosen PDF-text library recorded in task notes; pnpm --filter @rr/engine test and typecheck pass
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. packages/engine/src/extract/text.ts: pure parseVisibleText(text) -> { layer: LayerSnapshot, ibanCandidates, problems } using deterministic regex (label-anchored for amount/invoice no/VAT id; IBAN scan of compact/grouped/lowercase forms, bounded by country-specific length, prefer mod-97-valid).
2. Multiple distinct IBANs -> layer.iban undefined + problem 'multiple_ibans' with candidates; same IBAN twice counts once.
3. extractVisibleLayer(bytes) via unpdf getDocumentProxy+extractText(mergePages) -> { ok:true, layer, ... } | { ok:false, reason, detail }, never throws; empty text -> ok:false no_text.
4. text.test.ts: German/Austrian/English fictional invoice text, spaced/compact/lowercase IBAN, none, two distinct, duplicate; garbage bytes -> ok:false.
5. Run engine test + typecheck.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
PDF-text library pre-selected and installed: unpdf (pdf.js wrapper, Node-friendly), added to @rr/engine before agents started to avoid parallel lockfile edits.

Implemented packages/engine/src/extract/text.ts (+ text.test.ts, 18 tests). PDF-text library: unpdf (getDocumentProxy + extractText mergePages; uses pdf.js serverless build, Node 22).
- parseVisibleText(text) is pure regex: IBAN scan handles grouped/compact/lowercase, trims to ISO country length (or longest mod-97-valid prefix for unknown countries) and only cuts at token boundaries, so trailing BIC/digits are not swallowed. Mod-97-valid candidates preferred; invalid ones only kept when labelled 'IBAN' (then reported as iban_invalid_checksum).
- >1 distinct normalized IBAN: layer.iban undefined + problem multiple_ibans (ibans listed) + ibanCandidates. None: iban undefined + no_iban.
- amountDue normalized to dot decimal ('1440.00'); 'Zahlbetrag/zu zahlen/Amount due' preferred over 'Gesamtbetrag/Total'. vatId spaces stripped, uppercased. First labelled value wins for invoice no / VAT id (buyer VAT id after seller's is not distinguished).
- extractVisibleLayer(bytes) never throws: ok:false reason pdf_unreadable | no_text_layer (image-only scan).
- Engine test (30/30) and typecheck pass. Happy path tested with an in-memory minimal PDF; real fixture PDFs left for RR-3.3.

Post-review (RR-4 session): IBAN separators widened (multi-space, tab, newline, hyphen), labelled invalid IBANs kept next to valid ones, numeric-BBAN rule for DE/AT/… , parse guarded in extractVisibleLayer. See RR-4 notes.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added packages/engine/src/extract/text.ts: parseVisibleText (pure regex → visual LayerSnapshot + ibanCandidates + problems) and extractVisibleLayer (unpdf, async, never throws; pdf_unreadable | no_text_layer). IBANs: spaced/compact/lowercase/NBSP, trimmed to country length, mod-97 preferred; multiple distinct IBANs → iban undefined + multiple_ibans problem; none → no_iban. 18 vitest tests incl. an in-memory one-page PDF. pnpm check green. Risks: first labelled VAT id wins (buyer VAT could be picked); untested on real fixture PDFs (RR-3.3).
<!-- SECTION:FINAL_SUMMARY:END -->
