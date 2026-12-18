---
id: RR-7
title: hitl-click + summary UI
status: Done
assignee:
  - '@oliver'
created_date: '2026-12-18T12:05:00Z'
updated_date: '2026-12-18T12:37:47Z'
labels: []
dependencies: []
ordinal: 7000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
HITL buttons + dashboard summary; no send/pay. Owner: Oliver + Arnold copy.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Click only changes humanStatus
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Add a pure human-status transition: propose and hold change only humanStatus.
2. Show a summary of verdict counts and the human decision. Counts for the code verdict stay put when the person clicks.
3. Wire the two existing buttons to that transition. No fetch, mailto, or send.
4. Unit-test the transition and the summary, then click both buttons in the browser and confirm no network call.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
nextHumanStatus / withHumanDecision change only humanStatus. Summary counts keep the code verdict (sample-hold stays 1 hold) while the human line moves from awaiting_human to proposed to held. Browser: both clicks, verdict stayed hold, no request, no mailto, no form. Mobile width 390 has no horizontal overflow. pnpm check exit 0. Web vitest: 7 passed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
HITL buttons call a pure status transition and the summary shows verdict counts separately from the human decision. A click updates humanStatus only. Verified by unit tests and in the browser, with no network send.
<!-- SECTION:FINAL_SUMMARY:END -->
