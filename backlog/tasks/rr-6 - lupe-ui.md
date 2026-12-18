---
id: RR-6
title: lupe-ui
status: Done
assignee:
  - '@oliver'
created_date: '2026-12-18T12:04:59Z'
updated_date: '2026-12-18T12:34:52Z'
labels: []
dependencies: []
ordinal: 6000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
PDF render + magnifier overlay bound to InspectionReport. Owner: Oliver. apps/web
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Mismatch IBANs visible under lupe
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Build a one-page PDF from InspectionReport.layers.visual so the visible IBAN is on the page.
2. Render that PDF with pdfjs on a canvas and locate the IBAN from text positions.
3. Park a magnifier on that line: zoom shows the visible IBAN, the lens readout shows the XML IBAN.
4. Unit-test the PDF bytes and the rectangle finder, then check the page in the browser.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Lupe renders a one-page PDF built from layers.visual, finds the IBAN via pdfjs text positions, and parks a magnifier on that line. The readout under the glass shows the visual IBAN and the XML IBAN. Browser check (desktop 1280 and mobile 390): both IBANs and Abweichung are fully readable, the lens contains page ink, moving the pointer moves the glass, no horizontal overflow. pnpm check exit 0. Web vitest: 5 passed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The Lupe draws the visual invoice layer as a PDF, magnifies the highlighted IBAN, and shows the mismatch against the XML IBAN. No send or pay path. Verified with vitest and in the browser on desktop and mobile.
<!-- SECTION:FINAL_SUMMARY:END -->
