# START — so legt ihr los

Repo: https://github.com/ohm-meter/Hackathon-vienna · Plan: [PLAN.md](PLAN.md) · Tools: [TOOLS.md](TOOLS.md)

## So führt ihr die Demo aus (zuerst)

Self-Serve für Team **und** Jury: **[docs/ABLAUF.md](docs/ABLAUF.md)**  
90s-Pitch: **[docs/DEMO-90s.md](docs/DEMO-90s.md)**

```bash
nvm use   # Node 22
pnpm install
rm -f inbox/*.pdf
cp fixtures/invoices/clean-en16931.pdf \
   fixtures/invoices/clean-en16931-b.pdf \
   fixtures/invoices/mismatch-iban.pdf \
   inbox/
pnpm agent:run
pnpm dev:web
```

→ `http://localhost:5173` · **2 Vorschlagen / 1 Anhalten** · Hold `INV-2026-0099` · Kein Pay, kein Send.

**Herdr lokal / Cloud / Vibe / Codex-Limits:** [docs/HERDR-SESSIONS.md](docs/HERDR-SESSIONS.md)

## 0. Alle (5 Minuten)

1. `git clone` / `git pull`
2. `TOOLS.md` befolgen (`node 22`, `pnpm 9`, `backlog.md@1.57.4`)
3. Sync-Check aus TOOLS.md → Versionen in den Team-Chat
4. `.env.local` nur lokal (Keys nie committen)
5. Grok Build: Repo als Workspace öffnen
6. In der Meta-Session: `backlog agent-instructions` ausführen / lesen
7. Board: `backlog board` oder `backlog task list`

**Regel:** Ein Worker-Agent = **eine** Backlog-Task. Keine Apify/Vision heute.

---

## Oliver — Meta + Lupe + Schema

Paste in Grok Build (Model: Grok 4.7 zum Planen, dann Composer 2.5 Worker):

```text
Du bist Oliver / Team-Meta. Repo Hackathon-vienna. Lies PLAN.md, TOOLS.md, AGENTS.md.
Runtime-Agenten = Code (kein LLM-Meta). Tasks über Backlog.md.
1) Kurz Planmodus (8 Zeilen), dann bauen.
2) Starte Worker (Composer 2.5), je EINE Backlog-Task:
   - schema + sample-hold (packages/shared) — vitest grün
   - lupe-ui (apps/web) gegen fixtures/reports/sample-hold.json
   - hitl-click + summary UI (kein Send)
3) backlog task list / board aktualisieren.
Du mergst nur apps/web/** nach pnpm check. Keine Apify/Vision.
```

---

## Balazs — Engine + Orchestrator

```text
Du bist Balazs. Ownership: packages/engine + packages/agent.
Lies PLAN.md. Nutze @attestwire/en16931. backlog agent-instructions.
Du mergst packages/** auf main nach pnpm check.
Worker (Composer 2.5), je eine Task:
1) extract xml+text
2) iban-mismatch + vendors.json check + Code-Verdict
3) meta.ts: inbox → outbox/reports + Summary
VIES erst P1. Runtime ohne LLM.
```

---

## Arnold — Fixtures + Demo + Copy

```text
Du bist Arnold. Fixtures, Copy, Demo. Kein Engine-Kern, kein main-Merge.
Lies PLAN.md. backlog agent-instructions.
Worker (Composer 2.5), je eine Task:
1) fixtures: clean + IBAN-mismatch PDF (erfunden) + vendors.json (2–3 Fake-IBANs)
2) UI-Strings: awaiting_human, nicht prüfbar, Ampel-Copy
3) docs/DEMO-90s.md Skript + docs/ABLAUF.md aktuell halten
Koordiniere Dateinamen mit Balazs (fixtures/invoices/).
```

---

## Sync

- **14:00 / 15:00 / 16:30 / 17:15** kurz
- Ab **17:15** nur kritische Fixes + Demo üben
- Submit: https://cursoraustria.com/submit
