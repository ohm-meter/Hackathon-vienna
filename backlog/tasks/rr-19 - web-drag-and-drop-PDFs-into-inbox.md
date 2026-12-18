---
id: RR-19
title: 'web: drag and drop PDFs into inbox/'
status: To Do
assignee:
  - '@balazs'
created_date: '2026-12-18T14:19:37Z'
labels:
  - ux
dependencies: []
ordinal: 22000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Dropping a PDF on the page saves it into inbox/ so pnpm agent:watch picks it up. Write path from the browser: dev server only, strict checks. Separate commit so the team can drop it.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Dev-server endpoint accepts only .pdf with %PDF- header, max 20 MiB, safe plain file name; never overwrites an existing file
- [ ] #2 Rejections give a clear German message in the UI
- [ ] #3 Tests for the validation; pnpm check passes
<!-- AC:END -->
