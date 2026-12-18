#!/usr/bin/env bash
# Demo-Start für Team & Jury — siehe docs/ABLAUF.md
# Start: ./scripts/demo.sh   (vom Repo-Root)
# Stopp Web-UI: Ctrl+C
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

die() {
  echo "✖ $*" >&2
  exit 1
}

info() {
  echo "→ $*"
}

ok() {
  echo "✓ $*"
}

# --- 1. Toolchain ---
if ! command -v node >/dev/null 2>&1; then
  die "Node fehlt. Bitte Node 22 installieren: nvm install 22 && nvm use 22"
fi

NODE_MAJOR="$(node -p "process.versions.node.split('.')[0]")"
if [[ "$NODE_MAJOR" != "22" ]]; then
  die "Node $(node -v) — erwartet Node 22. Hinweis: nvm use 22 (oder nvm use im Repo)"
fi
ok "Node $(node -v)"

if ! command -v pnpm >/dev/null 2>&1; then
  die "pnpm fehlt. Hinweis: corepack enable && corepack prepare pnpm@9.15.0 --activate"
fi
ok "pnpm $(pnpm -v)"

# --- 2. Install (idempotent) ---
info "pnpm install …"
pnpm install
ok "Abhängigkeiten bereit"

# --- 3. Kein paralleler Watch/Run (sonst Race auf outbox/reports) ---
# Jury-One-Shot: fail-closed statt konkurrierender Schreibzugriffe.
conflict_lines="$(
  ps -eo pid=,args= 2>/dev/null | grep -E \
    -- '[t]sx[[:space:]].*(watch-cli\.ts|src/meta\.ts)|[p]npm[[:space:]].*agent:(watch|run)' \
    || true
)"
if [[ -n "$conflict_lines" ]]; then
  echo "$conflict_lines" >&2
  die "Orchestrator läuft bereits (agent:watch oder agent:run).
  Bitte im anderen Terminal stoppen (Ctrl+C), dann erneut: ./scripts/demo.sh
  Parallelbetrieb würde Inbox/Outbox überschreiben und die Ampel verfälschen."
fi
ok "Kein paralleler agent:watch / agent:run"

# --- 4. Inbox: nur die drei Demo-PDFs (keine Soft-Fixtures) ---
DEMO_PDFS=(
  "fixtures/invoices/clean-en16931.pdf"
  "fixtures/invoices/clean-en16931-b.pdf"
  "fixtures/invoices/mismatch-iban.pdf"
)

for f in "${DEMO_PDFS[@]}"; do
  [[ -f "$f" ]] || die "Demo-PDF fehlt: $f"
done

mkdir -p inbox outbox/reports
rm -f inbox/*.pdf
# Alte Reports weg — UI soll nur den exklusiven Demo-Lauf sehen
rm -f outbox/reports/rep-*.json outbox/reports/summary.json
cp \
  fixtures/invoices/clean-en16931.pdf \
  fixtures/invoices/clean-en16931-b.pdf \
  fixtures/invoices/mismatch-iban.pdf \
  inbox/
ok "Inbox: 3 Demo-PDFs (clean ×2, mismatch-iban); Outbox geleert"

# --- 5. Orchestrator (exklusiv) ---
info "pnpm agent:run …"
pnpm agent:run
ok "Orchestrator fertig — Reports unter outbox/reports/"

# --- 6. Checkliste + Web-UI ---
cat <<'EOF'

════════════════════════════════════════
 Demo bereit — Checkliste UI
════════════════════════════════════════
  • Ampel: 2× Vorschlagen + 1× Anhalten
  • Hold:  INV-2026-0099 (mismatch-iban)
  • Lupe:  sichtbare IBAN ≠ XML-IBAN
  • HITL:  Status ändern — kein Pay, kein Send

  Browser:  http://localhost:5173
  Stopp:    Ctrl+C in diesem Terminal
════════════════════════════════════════

EOF

info "Starte Web-UI (pnpm dev:web) …"
exec pnpm dev:web
