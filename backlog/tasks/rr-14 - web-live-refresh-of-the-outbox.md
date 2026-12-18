---
id: RR-14
title: 'web: live refresh of the outbox'
status: Done
assignee:
  - '@balazs'
created_date: '2026-12-18T14:19:33Z'
updated_date: '2026-12-18T14:27:17Z'
labels:
  - ux
dependencies: []
ordinal: 17000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
With pnpm agent:watch the reports change while the page is open, but the UI loads them only once, so the presenter must reload and loses the human decisions. Poll a cheap version endpoint and reload the reports only when a new complete run is in. apps/web is Oliver's: branch + PR.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 New run in outbox/reports shows up in the open page within ~2 s without reload
- [x] #2 A poll during a run (summary.json missing or mismatched) never blanks the desk; last good run stays
- [x] #3 Selected invoice stays selected when it is still in the new run
- [x] #4 Tests for the refresh decision logic; pnpm check passes
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Poll /api/outbox every 1.5 s (no new endpoint needed: the payload is small). Pure nextLoadState(): new complete run → replace; transient mid-run failures (missing_summary, incomplete_outbox, fetch_failed) keep the last good run with a "neuer Lauf läuft" marker; finished bad runs (no_reports, invalid_*) replace the desk. keepSelection() keeps the selected invoice.
<!-- SECTION:PLAN:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Polls /api/outbox every 1.5 s (no extra endpoint needed). lib/live-refresh.ts: new complete run replaces the desk; mid-run failures keep the last complete run marked "neuer Lauf läuft" for at most 8 polls (~12 s), then the desk shows the failure (review fix: a stuck run must not keep a green desk). Selection follows the invoice identity (file + content), not the report id; if a new run moves the selection, p/h are blocked until the reviewer picks an invoice (review fix: id collision could redirect a key press). Verified live with pnpm agent:watch + vite dev.
<!-- SECTION:FINAL_SUMMARY:END -->
