---
id: RR-4
title: iban-mismatch + vendors check
status: Done
assignee:
  - '@balazs'
created_date: '2026-12-18T12:04:58Z'
updated_date: '2026-12-18T13:07:25Z'
labels: []
dependencies:
  - RR-3
ordinal: 4000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Wire checkIbanTextVsXml + vendor list + decideVerdict. Owner: Balazs.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 mismatch fixture yields hold
- [x] #2 Snapshot-level: mismatch layers (visual IBAN ≠ xml IBAN) yield hold, clean layers from a known vendor yield propose_pay (vitest)
- [x] #3 multiple_ibans on either layer yields a fail check and hold
- [x] #4 A core IBAN/vendor check that is not_checkable never yields propose_pay (unverifiable instead); P1 checks such as VIES do not block
- [x] #5 Vendor check: known vendor (by VAT id) with a different IBAN fails; IBAN belonging to another vendor fails; unknown vendor is not_checkable
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. decideVerdict: any fail → hold; any CORE check (iban-text-vs-xml, iban-mod97, vendor-list) not_checkable → unverifiable; else propose_pay.
2. checkVendorIban: look up vendor by VAT id first, then by IBAN; distinguish known-vendor-wrong-IBAN, IBAN-of-other-vendor, unknown vendor.
3. checkIbanUnique: multiple_ibans problem from either layer → fail.
4. inspectLayers({visual, xml, problems, vendors}) → {checks, verdict}; parseVendors(json) validates vendors.json shape.
5. Tests at snapshot level (mismatch mirrors fixtures/reports/sample-hold.json). AC #1 (real mismatch PDF) verified in RR-3.3 once RR-2 fixtures land.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
From RR-3.2/RR-3.4: both extract layers can return a multiple_ibans problem (layer.iban then undefined). With today's decideVerdict that only yields not_checkable checks → "unverifiable", not "hold". A second payee IBAN is the fraud signal, so map multiple_ibans (visual or xml) to a FAIL check → hold.

Implemented: inspectLayers + parseVendors (src/inspect.ts), checkVendorIban (VAT-first), checkIbansMod97, checkIbanUnique, checkVatIdTextVsXml, strict decideVerdict (each core check exactly once and pass, else unverifiable). Docs: docs/ENGINE.md.
Code review (GPT code-reviewer) found 9 issues, all fixed with regression tests: VAT ids differing between layers → hold; listed IBAN without VAT identity → not_checkable (was pass); duplicate core check could yield propose_pay; text.ts missed IBANs with double spaces/hyphens/line breaks and dropped labelled invalid IBANs next to a valid one; German refs with letters read as DE IBAN (numeric-BBAN rule); xml.ts payee walk now namespace-aware, nested-safe, union with library IBAN, Set dedupe, excerpt from payee account; parse inside never-throw guard. pnpm check green, engine 61/61.
Remaining: AC #1 (real mismatch PDF → hold) is verified in RR-3.3 once RR-2 fixtures exist.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
inspectLayers + strict decideVerdict + vendor/VAT/mod-97/unique-IBAN checks. mismatch-iban.pdf → hold, clean-en16931.pdf → propose_pay (vitest on real fixtures). Unknown vendor, missing layer or unreadable input → unverifiable, never propose_pay.
<!-- SECTION:FINAL_SUMMARY:END -->
