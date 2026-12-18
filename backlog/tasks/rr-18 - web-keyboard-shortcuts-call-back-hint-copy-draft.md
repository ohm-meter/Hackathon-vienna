---
id: RR-18
title: 'web: keyboard shortcuts, call-back hint, copy draft'
status: Done
assignee:
  - '@balazs'
created_date: '2026-12-18T14:19:37Z'
updated_date: '2026-12-18T14:27:18Z'
labels:
  - ux
dependencies: []
ordinal: 21000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Small polish for the review desk.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 j/k select next/previous invoice, p proposes, h holds; ignored while typing in a field or with modifier keys
- [x] #2 Red invoices show: Lieferant unter bekannter Nummer zurückrufen, nicht die Nummer auf der Rechnung
- [x] #3 Copy button copies the draft supplier message only; nothing is sent
- [x] #4 Tests for the key mapping; pnpm check passes
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
lib/shortcuts.ts (j/k/p/h; ignored while typing, with modifiers, p/h not on key repeat), call-back hint on red, copy button for the draft. Review fix: copy state resets per draft so "Kopiert" never shows for the wrong invoice; missing clipboard API shows the fallback text.
<!-- SECTION:FINAL_SUMMARY:END -->
