---
id: RR-20
title: 'audit log: append-only, hash-chained'
status: Done
assignee:
  - '@balazs'
created_date: '2026-12-18T14:58:51Z'
updated_date: '2026-12-18T15:10:01Z'
labels:
  - audit
dependencies: []
ordinal: 23000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Today nobody can answer "who released invoice 0099, when, and what did the code say then?": reports are rewritten each run and decisions live in one browser. Add one append-only file audit/audit.jsonl. Events: run (orchestrator: file, SHA-256 of the PDF, verdict, checks), decision (dev server: invoice, verdict at that moment, from → to, reviewer name), export. Each line carries the SHA-256 of the previous line, so editing or deleting a line breaks the chain. Only records: nothing is sent or paid; PDF text never goes in. Reviewer names are self-declared (no login).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Every orchestrator run appends one run event with file, PDF SHA-256, verdict and check statuses
- [x] #2 Every human decision appends a decision event; the server takes verdict and file from the report on disk, not from the browser
- [x] #3 Lines are hash-chained; `pnpm auditlog:verify` reports OK or the first broken line and exits non-zero
- [x] #4 Concurrent writers (agent + dev server) never interleave or fork the chain (lock)
- [x] #5 Write endpoint uses the same local-only same-origin rules as the drop zone; audit/ is gitignored
- [x] #6 Tests; docs/ENGINE.md; pnpm check passes
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Review round (GPT, 8 findings, all fixed): no age-based lock stealing (pid-based, owner-only release); server-side rules under the lock (no red proposal, no no-op, from = last logged status); anchor (last hash) for tail-truncation, limits documented; newline repair; O_NOFOLLOW. Live test: 2 runs + 20 parallel decisions/exports → chain intact (14 entries).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
packages/agent/src/audit.ts: append-only audit/audit.jsonl, SHA-256 hash chain (prev + entry), lock file for agent + dev server, verify names the first broken line; `pnpm auditlog:verify`. Orchestrator appends one run event (file, filed-as, PDF SHA-256, verdict, check statuses; no PDF text) after summary.json; failure → auditError, run stands. apps/web/audit-api-plugin.ts (dev only): GET /api/audit, POST decision/export with the RR-19 local same-origin rules; decision file/verdict/createdAt read from the report on disk, stale report version → 409. Desk logs every changed decision and each export; failed writes shown. Live-tested: endpoints incl. forged verdict, stale/unknown/traversal ids, cross-site and rebinding host; tampering one line makes verify fail at that line. docs/ENGINE.md.
<!-- SECTION:FINAL_SUMMARY:END -->
