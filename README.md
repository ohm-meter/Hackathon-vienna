# Rechnung-Röntgen

Hackathon Vienna — E-Rechnung „Röntgen“: PDF-Fassungen vergleichen, IBAN-Mismatch finden, Inbox per Orchestrator abarbeiten, Mensch bestätigt.

**Team:** Oliver · Balazs · Arnold

## So führt ihr die Demo aus

Vollständiger Self-Serve-Pfad (Voraussetzungen → Lupe → Checkliste): **[docs/ABLAUF.md](docs/ABLAUF.md)**  
90s-Pitch (Bühne): **[docs/DEMO-90s.md](docs/DEMO-90s.md)**

```bash
# Ein Befehl (Node 22 + pnpm vorausgesetzt):
./scripts/demo.sh
# Stopp Web-UI: Ctrl+C  ·  Details: docs/ABLAUF.md
```

Manuell (gleicher Pfad wie das Script):

```bash
nvm use                                    # Node 22
corepack enable && corepack prepare pnpm@9.15.0 --activate
pnpm install
rm -f inbox/*.pdf
cp fixtures/invoices/clean-en16931.pdf \
   fixtures/invoices/clean-en16931-b.pdf \
   fixtures/invoices/mismatch-iban.pdf \
   inbox/
pnpm agent:run
pnpm dev:web
```

Browser: `http://localhost:5173` → **2 Vorschlagen + 1 Anhalten**, Hold `INV-2026-0099`. Kein Pay, kein Send.

Submit: https://cursoraustria.com/submit

---

| Doc | Inhalt |
|-----|--------|
| [docs/ABLAUF.md](docs/ABLAUF.md) | **Jury/Team: Demo end-to-end** |
| [docs/DEMO-90s.md](docs/DEMO-90s.md) | 90s-Pitch + Probelauf |
| [PLAN.md](PLAN.md) | Bauplan P0 |
| [START.md](START.md) | Startaufträge Team |
| [TOOLS.md](TOOLS.md) | Versionen & Sync-Check |
| [AGENTS.md](AGENTS.md) | Agent-Regeln |
| [docs/ENGINE.md](docs/ENGINE.md) | Engine-API, Checks, Urteilsregeln |
| [docs/prueftisch-design.md](docs/prueftisch-design.md) | Farben und Schrift am Prüftisch |

```bash
pnpm check
```
