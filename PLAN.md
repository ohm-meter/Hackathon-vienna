# Rechnung-Röntgen — Hackathon-Bauplan (P0)

Team-Repo: https://github.com/ohm-meter/Hackathon-vienna  
Event: Grok Build Hackathon Vienna · Submit bis 18:00 → https://cursoraustria.com/submit

## Pitch (ein Satz)

Andere vergleichen PDF↔XML. Wir zeigen es **unter der Lupe** und lassen einen **Orchestrator die Inbox allein** abarbeiten — Mensch bestätigt, zahlt nie. Was wir nicht prüfen, heißt **nicht prüfbar**.

## Grill-Entscheidungen (verbindlich)

| ID | Entscheidung |
|----|----------------|
| Q1 | Runtime = **deterministischer Orchestrator** (Module Meta/HITL/Worker). Kein LLM-Meta. Vision nur P1 wenn Gateway grün. |
| Q2 | Demo-Minimum: Extract + IBAN-Mismatch + Lupe + HITL + Summary. |
| Q3 | Schema-Fixture zuerst; parallel Lupe vs. Engine. |
| Q4 | Kill heute: Apify, Vision-Live, veraPDF, PAC, Signatur, Review-Fabrik vor 15:00. |
| Q5 | **Balazs** mergt `packages/**` auf `main`; Oliver `apps/web` + Final. |
| Q6 | Mini-`vendors.json` (2–3 Fake-IBANs) in P0. |
| Board | **[Backlog.md](https://github.com/MrLesk/Backlog.md)** (`backlog.md@1.57.4`) |

## P0 (muss ~15:00 grün sein)

1. Shared `InspectionReport`-Schema + `fixtures/reports/sample-hold.json`
2. 1 saubere + 1 manipulierte (IBAN-Mismatch) erfundene Factur-X/ZUGFeRD-PDF
3. Extract: Textlage + embedded XML (`@attestwire/en16931`)
4. Check: IBAN Text ↔ XML (+ MOD-97) + `vendors.json`
5. Meta-Orchestrator: `inbox/` → Worker → `outbox/reports/` + Summary
6. HITL: `awaiting_human` → Klick vorschlagen/anhalten (kein Send/Pay)
7. Lupe: PDF + Highlight Mismatch
8. Backlog.md + `pnpm check`

## P1 (nur nach E2E)

VIES (`not_checkable` bei Ausfall), MwSt/Reverse Charge, QR, weitere Verstecke, Vision wenn Gateway, minimaler Hook.

## Kill heute

Apify, veraPDF, PAC, Signatur, PDF/UA-Automatik, 4er-Review-Fabrik vor 15:00, zweites Task-Board.

## Architektur

```
inbox PDFs → MetaOrchestrator (Code)
                ├─ Worker Extract
                └─ Worker IbanMismatch (+ vendors)
                        ↓
                 Code Verdict → InspectionReport
                        ↓
            HITL UI (awaiting_human) + Lupe (Beweis)
```

Runtime-„Agenten“ = **Code-Rollen**. Build-Zeit = Grok-Build-Worker (Composer 2.5), Meta plant mit Grok 4.7.

## Team

| Person | Ownership | Merge |
|--------|-----------|-------|
| Oliver | Schema, `apps/web` Lupe+HITL, Backlog-Meta | `apps/web/**`, Final |
| Balazs | `packages/engine`, `packages/agent` | `packages/**` → main |
| Arnold | Fixtures, Copy, Demo-Skript | Feature-Branches only |

## Modelle

| Arbeit | Modell |
|--------|--------|
| Planen (Build) | Grok 4.7 |
| Worker bauen | Composer 2.5 |
| Review bei Blocker | Grok 4.7 |
| Runtime P0 | kein LLM |
| Vision P1 | gpt-4o am Event-Gateway |

## Demo 90 s

1. 3 PDFs in Inbox  
2. Orchestrator → Summary (2 vorschlagen, 1 hold: IBAN)  
3. Hold in Lupe: XML-IBAN ≠ sichtbare IBAN  
4. Mensch klickt — Agent zahlt/sendet nie  

## Zeitplan

| Zeit | Fokus |
|------|--------|
| jetzt–~13:45 | Skeleton (done), Schema, Fixtures, Backlog-Tasks |
| bis 15:00 | Extract+IBAN+Orchestrator \|\| Lupe+HITL |
| **15:00** | E2E auf main |
| 15:00–17:15 | nur Demo-Blocker; max. ein P1 |
| **17:15–18:00** | üben + Submit |

## Abnahme P0

- Schema validiert sample-hold  
- `pnpm check` grün  
- Orchestrator: PDFs → Reports + Summary  
- IBAN-Mismatch → `hold`  
- Lupe zeigt Mismatch  
- HITL-Klick ohne Netz-Send  
- Keine Secrets im Repo  

## Startaufträge

Siehe [START.md](START.md) und [TOOLS.md](TOOLS.md).
