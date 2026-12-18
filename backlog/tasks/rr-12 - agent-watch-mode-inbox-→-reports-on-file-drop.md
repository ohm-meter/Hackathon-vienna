---
id: RR-12
title: 'agent: watch mode (inbox → reports on file drop)'
status: Done
assignee:
  - '@balazs'
created_date: '2026-12-18T13:51:09Z'
updated_date: '2026-12-18T13:53:04Z'
labels: []
dependencies: []
ordinal: 15000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Demo moment: drop a PDF into inbox/ during the pitch and the reports update without typing a command. The live UI (PR #11, RR-9) trusts a run only when summary.json matches the rep-*.json files, so every watch run must re-process the whole inbox and finish with summary.json, and runs must never overlap. Files still being copied must not be read half-written. Deterministic, no LLM, no send/pay (AGENTS.md).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `pnpm agent:watch` runs once at start, then re-runs processInbox after PDFs are added, replaced or removed in inbox/, printing the summary each time
- [x] #2 Bursts of file events are coalesced (debounce) and runs never overlap; a change during a run triggers exactly one follow-up run
- [x] #3 After each run summary.json matches the reports (processed = number of rep-*.json); Ctrl-C stops the watcher cleanly
- [x] #4 vitest covers add, remove, burst coalescing and no overlap; docs/ENGINE.md documents the command; pnpm check passes
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. packages/agent/src/watch.ts: watchInbox({ root, debounceMs, onRun, onError }) using node:fs watch on inbox/; initial run; debounce bursts; single-flight (a change during a run sets a "dirty" flag → exactly one follow-up run); stop() closes the watcher and waits for the current run.
2. Debounce also covers files being copied (events keep arriving until the copy is done).
3. CLI packages/agent/src/watch-cli.ts + scripts `agent:watch` (agent + root); SIGINT/SIGTERM → stop.
4. vitest with a temp root: initial run, add, remove, burst → coalesced, no overlap (counter of concurrent runs). 5. docs/ENGINE.md.
<!-- SECTION:PLAN:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
watchInbox (packages/agent/src/watch.ts) + `pnpm agent:watch`: initial run, then re-runs processInbox over the whole inbox on PDF add/replace/remove; 500 ms debounce coalesces bursts; single flight with one follow-up run for changes mid-run; SIGINT/SIGTERM wait for the current run. 5 vitest tests (add/remove, burst, no overlap, follow-up, non-PDF ignored, stop), stable over repeated runs. Real smoke test: one run per drop, summary.json consistent after Ctrl-C. docs/ENGINE.md updated.
<!-- SECTION:FINAL_SUMMARY:END -->
