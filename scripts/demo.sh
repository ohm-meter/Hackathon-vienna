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

# --- 3. Inbox: nur die drei Demo-PDFs (keine Soft-Fixtures) ---
DEMO_PDFS=(
  "fixtures/invoices/clean-en16931.pdf"
  "fixtures/invoices/clean-en16931-b.pdf"
  "fixtures/invoices/mismatch-iban.pdf"
)

for f in "${DEMO_PDFS[@]}"; do
  [[ -f "$f" ]] || die "Demo-PDF fehlt: $f"
done

mkdir -p inbox
rm -f inbox/*.pdf
cp \
  fixtures/invoices/clean-en16931.pdf \
  fixtures/invoices/clean-en16931-b.pdf \
  fixtures/invoices/mismatch-iban.pdf \
  inbox/
ok "Inbox: 3 Demo-PDFs (clean ×2, mismatch-iban)"

# --- 4. Orchestrator ---
info "pnpm agent:run …"
pnpm agent:run
ok "Orchestrator fertig — Reports unter outbox/reports/"

# --- 5. Checkliste + Web-UI ---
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
