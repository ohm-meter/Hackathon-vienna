# TOOLS.md — gleicher Stand für alle drei

## Pflicht

| Tool | Version | Check |
|------|---------|-------|
| Node | **22.x** | `node -v` → v22.… |
| pnpm | **9.x** | `pnpm -v` |
| Git | beliebig aktuell | `git --version` |
| Backlog.md | **1.57.4** | `backlog --version` |

```bash
# Node via nvm empfohlen — im Repo liest `nvm use` die .nvmrc (22)
nvm use

# pnpm
corepack enable && corepack prepare pnpm@9.15.0 --activate
# oder: npm i -g pnpm@9

# Backlog.md — WICHTIG: Package heißt backlog.md (nicht „backlog“)
npm i -g backlog.md@1.57.4
backlog --version   # → 1.57.4
```

Einmalig im Repo (schon initialisiert, falls nicht):

```bash
cd Hackathon-vienna
git pull
npx backlog.md@1.57.4 init "Rechnung-Roentgen" --defaults
```

Vorsicht: `npx backlog` ist ein **anderes** npm-Paket.

## Sync-Check (alle gleich?)

```bash
node -v && pnpm -v && backlog --version && git rev-parse --short HEAD && test -f PLAN.md && test -f AGENTS.md && echo OK
```

Vergleicht die `HEAD`-Ausgabe im Team-Chat. Danach ändert niemand TOOLS/Skills ohne Ansage.

## Wenn es hakt

**`zsh: command not found: nvm`** — nvm ist installiert, wird aber nicht geladen. Einmalig in `~/.zshrc` eintragen:

```bash
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
```

Dann `source ~/.zshrc` (oder neues Terminal), im Repo `nvm use`. Optional Standard setzen: `nvm alias default 22`.

**`npm install` → `EALLOWREMOTE` / veraltete Pakete wie `eslint@4`** — falsches Werkzeug: das Repo ist ein pnpm-Workspace, npm liest `node_modules/.pnpm` falsch. Das Repo stoppt npm/yarn jetzt sofort (`preinstall`, `scripts/check-toolchain.mjs`), ohne `node_modules` anzufassen. Richtig:

```bash
nvm use && pnpm install && pnpm check
```

**`⚠ Node 2x — the team uses Node 22`** — nur Warnung, Installation läuft weiter. `nvm use` im Repo angleichen.

**`pnpm: command not found`** — pnpm hängt an der Node-Version: nach `nvm use` erneut `npm i -g pnpm@9` (einmal pro Node-Version).

**Seite zeigt eine andere App / `/api/…` liefert 401** — Port 5173 ist schon belegt (z. B. von einem anderen Vite-Projekt). Vite nimmt dann still den nächsten freien Port. Die richtige Adresse steht im Terminal von `pnpm dev:web` unter `Local:` (z. B. `http://localhost:5174`). Belegung prüfen: `lsof -nP -iTCP:5173 -sTCP:LISTEN`.

## Secrets (nie committen)

Datei `.env.local` (gitignored), Vorlage `.env.example`:

```bash
# optional / später
OPENAI_BASE_URL=http://10.12.3.120/v1
OPENAI_API_KEY=
VISION_MODEL=gpt-4o
# APIFY_TOKEN=   # heute kill — nicht nutzen
```

## Repo

```bash
git clone https://github.com/ohm-meter/Hackathon-vienna.git
cd Hackathon-vienna
pnpm install
pnpm check
```

## Modelle in Grok Build

- Meta/Plan: **Grok 4.7**
- Worker bauen: **Composer 2.5**
- Review (nur Blocker): **Grok 4.7**

Einstellung: Model Picker in der Agent-Session.

## Was nicht installieren (heute)

Apify-CLI, veraPDF, PAC, Java/Spring, Extra-MCP nur für Tasks.
