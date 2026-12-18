# Herdr lokal · Cloud · Vibe · Codex-Limits

Quellen: `~/.config/herdr-app/AGENTS.md` (von Herdr überschrieben),  
`~/.config/herdr-app/AGENTS.local.md` (Olivers Notizen),  
`~/Documents/ai-os/05 Betrieb/Tools/Herdr.md`.

## Zwei Programme

| Tool | Rolle |
|------|--------|
| **herdr-app** | Fenster: Spaces, Tabs, Layouts, Panels |
| **hc** (herdr-core) | Terminals & Agents — laufen weiter, wenn das Fenster zu ist |

Agents sind Terminals mit Status (`working` / `blocked` / `idle` / `done`).  
Sub-Agents: `hc run` mit Parent; ohne `--outlive-parent` sterben sie mit dem Starter.

## Codex — Limit beachten (Session-Info)

- Start immer **`codex --no-daemon`** (Herdr/+Menü macht das so). Ein gemeinsamer Daemon würde Sessions koppeln und mit der ersten beenden.
- Codex hat ein **eigenes Kontingent** (anderer Hersteller als Claude/Grok). Viele parallele Codex-Tabs fressen es schnell.
- Vorlagen, die Codex ziehen: `umsetzer-codex`, `design`, `zweitmeinung`.
- **Faustregel Hackathon:** höchstens **1–2 Codex-Sessions gleichzeitig**. Fleißarbeit → Cursor/`schnell` (Gemini Hydrogen) oder Grok/Composer. Review nach Codex → Claude-`reviewer`, nicht noch mehr Codex.
- Freigabedialoge von Codex beantwortet **Oliver**, nicht ein anderer Agent.
- Status: Codex meldet an Herdr; `hc wait` funktioniert.

## Vibe (EU / Cloud-Daten)

- Vorlage **`eu-daten`**: `vibe` mit aktivem Modell `mistral-large-4-0-3` (EU).
- Für Aufgaben mit **Kundendaten** / Daten, die nicht an US-APIs sollen.
- Keine weiteren Agenten aus Vibe starten; Ergebnis nach `.agent/eu-daten-*.md`, melden per `hc send`.
- Agenten-Liste lokal: `~/.vibe/agents/`.

## Cloud / andere Maschinen

- Remote: `hc machine ls`, Spaces mit `machine`, `hc run --on <machine> …`, `exec(…, { on: machine })`.
- Herdr teilt Layout und live Terminals zwischen Screens; Focus/Zoom lokal.
- SSH-Maschinen in Settings → Machines; Login-Hinweise mit `hc machine login <name>`.

## Vorlagen statt Rohmodell (`hc templates`)

| Vorlage | Wofür | Schonendes Kontingent |
|---------|--------|------------------------|
| `leitung` | planen/zerlegen | Claude Opus |
| `umsetzer` | Code | Claude Sonnet |
| `umsetzer-codex` | große Features, parallel | **Codex — Limit!** |
| `design` | UI/CSS/Bilder | **Codex — Limit!** |
| `schnell` | Lint/Tippfehler | Cursor Gemini Hydrogen (schont Codex) |
| `reviewer` / `zweitmeinung` | prüfen | Claude bzw. Codex sparsam |
| `eu-daten` | Kundendaten | **Vibe** |

Start: `hc run --bg --name <n> <vorlage> "<auftrag>"`  
Nicht das Modell raten — die Vorlage wählen.

## Git / Merge (Oliver)

- **Merge möglichst auto-committen** — nicht auf manuelle Bestätigung warten, wenn CI grün und keine Konflikte.
- PR mergen / Commit pushen, sobald prüfbar fertig; Rückfragen nur bei Konflikten, Secrets oder Scope-Änderung.
- Stacked/Feature-Branches: nach Merge lokal `git pull` und weitermachen.

## Session-Checkliste (kurz)

1. Space = Hackathon-vienna-Repo; ein Tab pro Agent-Rolle.
2. Vor `hc send`: `hc ls` → richtige Adresse / `where`.
3. Codex-Zähler im Kopf: wie viele laufen gerade?
4. Kundendaten? → nur `eu-daten` / Vibe.
5. Eigene Notizen nie in `AGENTS.md` (wird überschrieben) → `AGENTS.local.md`.
6. Merge: auto-commit, wenn grün — siehe oben.
