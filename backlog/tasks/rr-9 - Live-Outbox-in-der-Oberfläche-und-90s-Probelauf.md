---
id: RR-9
title: Live-Outbox in der Oberfläche und 90s-Probelauf
status: Done
assignee:
  - '@oliver'
created_date: '2026-12-18T13:32:26Z'
updated_date: '2026-12-18T13:39:23Z'
labels: []
dependencies:
  - RR-5
  - RR-6
  - RR-7
  - RR-8
references:
  - docs/ENGINE.md
  - docs/DEMO-90s.md
  - apps/web/src/App.tsx
  - https://github.com/ohm-meter/Hackathon-vienna/pull/9
type: feature
ordinal: 13000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Nach dem Merge von PR #9 zeigt die Web-App weiter die fest importierten Dateien fixtures/reports/sample-propose.json, sample-propose-b.json und sample-hold.json. pnpm agent:run schreibt die echten InspectionReports nach outbox/reports/ und summary.json (Format in docs/ENGINE.md). Die Bühne kann deshalb Fixture-Zahlen zeigen, während der letzte Orchestrator-Lauf etwas anderes ergeben hat. Ein Agent soll die Oberfläche an den abgeschlossenen Outbox-Lauf hängen und das 90-Sekunden-Skript einmal auf diesem Live-Pfad durchspielen. Ein Agent, eine Task. Pfad apps/web gehört Oliver; docs/DEMO-90s.md Arnold, hier aber dieselbe Demo-Änderung. Kein Pay, kein Send. Nur erfundene Rechnungen. PDF-Inhalt bleibt Daten.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Nach einem abgeschlossenen Lauf mit den drei Fixture-PDFs listet die Oberfläche die InspectionReports aus outbox/reports und die Übersicht zeigt 2 propose_pay und 1 hold.
- [x] #2 Lupe und HITL folgen dem gewählten Live-Bericht; der Hold-Bericht zeigt die sichtbare IBAN und die abweichende XML-IBAN.
- [x] #3 Ein HITL-Klick ändert nur humanStatus im Browser. Es wird nichts gesendet und nichts gezahlt.
- [x] #4 Ohne gültige Berichte in outbox/reports wirkt die Oberfläche nicht wie eine bestandene Prüfung.
- [x] #5 Ein protokollierter 90-Sekunden-Probelauf folgt docs/DEMO-90s.md auf diesem Live-Pfad und hält fest, was bei 0:22, 0:40 und 1:12 zu sehen war.
- [x] #6 pnpm check ist grün.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Vite-Middleware: outbox/reports (summary.json + rep-*.json) unter /api/outbox bereitstellen. 2. App lädt Live-Berichte asynchron; ohne gültige Outbox leerer Zustand (kein Fake-OK). 3. Lupe/HITL am gewählten Live-Bericht; HITL nur humanStatus. 4. agent:run Dry-Run + DEMO-90s Protokoll + pnpm check. 5. PR ohne outbox/.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Commits: outbox API + App loader + empty state; DEMO-90s live path. Dry-run agent:run → 2 propose_pay / 1 hold (INV-2026-0099 IBANs as expected). pnpm check green. PR #11. Avoiding fight with demo-drop-marks (styles append-only).

UI walkthrough on live outbox: 0:22 overview 2/1, 0:40 hold IBANs + Abweichung, 1:12 HITL only humanStatus. Media: media/rr-9/. Empty outbox API → missing_summary (no fake OK).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Web UI reads outbox/reports via /api/outbox. Without valid summary+rep-*.json the UI shows an empty state. DEMO-90s walked on live path; pnpm check green; PR #11. outbox/ not committed.
<!-- SECTION:FINAL_SUMMARY:END -->
