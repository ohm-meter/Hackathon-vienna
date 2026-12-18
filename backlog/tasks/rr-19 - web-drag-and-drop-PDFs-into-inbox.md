---
id: RR-19
title: 'web: drag and drop PDFs into inbox/'
status: Done
assignee:
  - '@balazs'
created_date: '2026-12-18T14:19:37Z'
updated_date: '2026-12-18T14:27:18Z'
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
- [x] #1 Dev-server endpoint accepts only .pdf with %PDF- header, max 20 MiB, safe plain file name; never overwrites an existing file
- [x] #2 Rejections give a clear German message in the UI
- [x] #3 Tests for the validation; pnpm check passes
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Dev-server-only POST /api/inbox (inbox-upload-plugin.ts) + drop overlay. Checks: plain .pdf name, %PDF- header, 20 MiB streamed limit, same-origin + application/pdf, never overwrites (temp .tmp + hard link). Review fix: Host and Origin must be localhost/127.0.0.1/[::1] over http, since the middleware runs before Vite host check (DNS rebinding). Verified end to end with curl: 201 for new files; exists, bad_name, not_pdf, forbidden (cross-site, text/plain), too_large rejected; watch run picked up the files.
<!-- SECTION:FINAL_SUMMARY:END -->
