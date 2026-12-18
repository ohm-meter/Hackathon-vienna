# Rechnung-Röntgen

Hackathon Vienna — E-Rechnung „Röntgen“: PDF-Fassungen vergleichen, IBAN-Mismatch finden, Inbox per Orchestrator abarbeiten, Mensch bestätigt.

**Team:** Oliver · Balazs · Arnold

## Abgabe / 90s-Demo (Copy-Paste)

Node **22**. Pitch: [docs/DEMO-90s.md](docs/DEMO-90s.md)

```bash
pnpm install
rm -f inbox/*.pdf && cp fixtures/invoices/*.pdf inbox/
pnpm agent:run
pnpm dev:web
```

Browser: `http://localhost:5173` → **2 Vorschlagen + 1 Anhalten**. Kein Pay, kein Send.

Submit: https://cursoraustria.com/submit

---

| Doc | Inhalt |
|-----|--------|
| [PLAN.md](PLAN.md) | Bauplan P0 |
| [START.md](START.md) | Startaufträge zum Kopieren |
| [TOOLS.md](TOOLS.md) | Versionen & Sync-Check |
| [AGENTS.md](AGENTS.md) | Agent-Regeln |
| [docs/ENGINE.md](docs/ENGINE.md) | Engine-API, Checks, Urteilsregeln |
| [docs/DEMO-90s.md](docs/DEMO-90s.md) | 90s-Pitch + Abgabe-Pfad |

```bash
pnpm check
```
