---
id: RR-21
title: audit view in the web app
status: In Progress
assignee:
  - '@balazs'
created_date: '2026-12-18T14:58:52Z'
updated_date: '2026-12-18T15:04:16Z'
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
- [ ] #1 Header switch between Prüftisch and Audit-Log
- [ ] #2 Audit view lists runs, decisions and exports newest first with time, reviewer, invoice, verdict and change
- [ ] #3 Banner shows "Kette intakt (N Einträge)" or the first broken entry; never claims intact when the check failed
- [ ] #4 Reviewer name field (kept in the browser) is sent with each decision; empty name is logged as such
- [ ] #5 Tests for the view logic; pnpm check passes
<!-- AC:END -->
