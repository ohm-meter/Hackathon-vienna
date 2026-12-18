---
id: RR-21
title: audit view in the web app
status: Done
assignee:
  - '@balazs'
created_date: '2026-12-18T14:58:52Z'
updated_date: '2026-12-18T15:20:34Z'
labels:
  - audit
  - ux
dependencies:
  - RR-20
ordinal: 24000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A second view next to the review desk that shows the audit log newest first and whether the hash chain is intact. Reviewer name field in the desk so decisions are attributed.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Header switch between Prüftisch and Audit-Log
- [x] #2 Audit view lists runs, decisions and exports newest first with time, reviewer, invoice, verdict and change
- [x] #3 Banner shows "Kette intakt (N Einträge)" or the first broken entry; never claims intact when the check failed
- [x] #4 Reviewer name field (kept in the browser) is sent with each decision; empty name is logged as such
- [x] #5 Tests for the view logic; pnpm check passes
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Follow-up after first use: "Neu prüfen" gave no visible feedback when nothing changed → now "Kette jetzt prüfen" with "Prüfe …" and the time of the last check; the desk shows under which reviewer name a decision is logged (orange hint when empty). TOOLS.md: port 5173 taken by another Vite app → Vite uses the next port.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Header switch Prüftisch/Audit-Log and reviewer name field (browser-kept, sent with decisions, empty logged as "ohne Namen"). components/AuditView.tsx + lib/audit-view.ts: runs/decisions/exports newest first, proposal against the code verdict flagged, banner from the server verify only ("Kette intakt bis Eintrag #N · Anker …" or first broken line; unknown when the check failed). Desk keys inactive in the audit view. Review fixes: anchor shown with advice to note it; decisions only applied after the audit log accepted them; broken current run blocks decisions even when history is shown; polling one request at a time with timeout.
<!-- SECTION:FINAL_SUMMARY:END -->
