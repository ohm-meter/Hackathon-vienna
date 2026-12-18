---
id: RR-3.4
title: 'extract: flag multiple payee IBANs in embedded XML'
status: Done
assignee:
  - '@balazs'
created_date: '2026-12-18T12:25:51Z'
updated_date: '2026-12-18T12:26:33Z'
labels: []
dependencies: []
parent_task_id: RR-3
ordinal: 12000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Found in RR-3.1 review: when the embedded XML has two payment-means blocks, @attestwire/en16931 keeps only the first payee IBAN and the second is silently dropped. A manipulated invoice could carry a second (attacker) account in the XML, so this must be visible, mirroring the visible-text side (multiple_ibans in text.ts). Only payee/creditor accounts count: the debtor (buyer) account used for direct debit is not a payee IBAN.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 parseInvoiceXml returns every distinct payee IBAN found in the XML (CII and UBL), not only the first
- [x] #2 Two or more distinct payee IBANs leave layer.iban undefined and return a multiple_ibans problem listing them
- [x] #3 A debtor/buyer account (CII PayerPartyDebtorFinancialAccount) is not counted as a payee IBAN
- [x] #4 vitest covers two different IBANs, the same IBAN twice, and a debtor account; pnpm check passes
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Walk the XML tree with the library parseXml; collect CII IBANID/ProprietaryID under PayeePartyCreditorFinancialAccount and UBL ID under PayeeFinancialAccount.
2. Normalize + dedupe; >1 distinct → iban undefined + multiple_ibans problem (same shape as text.ts).
3. Tests in xml.test.ts.
<!-- SECTION:PLAN:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
xml.ts walks the parsed XML (library parseXml) and collects every payee account: CII IBANID/ProprietaryID under PayeePartyCreditorFinancialAccount, UBL ID under PayeeFinancialAccount; debtor accounts ignored. Ok result now carries payeeIbans[] and problems[]; >1 distinct payee IBAN → layer.iban undefined + multiple_ibans (same shape as text.ts). 5 new tests (two IBANs, same IBAN twice, debtor account, UBL, single). pnpm check green, engine 35/35.
<!-- SECTION:FINAL_SUMMARY:END -->
