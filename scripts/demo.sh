#!/usr/bin/env bash
# Demo-Start für Team & Jury — siehe docs/ABLAUF.md
# Start: ./scripts/demo.sh   (vom Repo-Root)
# Stopp Web-UI: Ctrl+C
set -euo pipefail

# Physikalischer Pfad (Symlinks auflösen) — sonst scheitert cwd-Vergleich mit /proc
_REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
if ROOT="$(readlink -f "$_REPO_DIR" 2>/dev/null)" && [[ -n "$ROOT" ]]; then
  :
else
  ROOT="$_REPO_DIR" # macOS: oft kein readlink -f; pwd -P reicht
fi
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

# Portables cwd eines Prozesses: Linux /proc, sonst lsof (macOS), sonst leer
proc_cwd() {
  local pid="$1" cwd=""
  if [[ -e "/proc/$pid/cwd" ]]; then
    cwd="$(readlink -f "/proc/$pid/cwd" 2>/dev/null || true)"
  elif command -v lsof >/dev/null 2>&1; then
    cwd="$(lsof -a -p "$pid" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p' | head -1)"
  fi
  printf '%s' "$cwd"
}

# Atomarer Repo-Lock via mkdir (Linux + macOS, kein flock nötig).
# PID in der Lockdir: nach Absturz / Ctrl+C greift der nächste Start den stale Lock.
LOCKDIR="$ROOT/.demo.lock.d"
acquire_demo_lock() {
  if mkdir "$LOCKDIR" 2>/dev/null; then
    echo $$ >"$LOCKDIR/pid"
    return 0
  fi
  local old
  old="$(cat "$LOCKDIR/pid" 2>/dev/null || true)"
  if [[ -n "$old" ]] && kill -0 "$old" 2>/dev/null; then
    return 1
  fi
  rm -rf "$LOCKDIR"
  mkdir "$LOCKDIR" || return 1
  echo $$ >"$LOCKDIR/pid"
  return 0
}

# --- 0. Exklusivität zuerst (vor install / Inbox) ---
if ! acquire_demo_lock; then
  die "Demo läuft bereits in diesem Repo (.demo.lock.d).
  Anderes Terminal: Ctrl+C, dann erneut: ./scripts/demo.sh"
fi
ok "Demo-Lock gehalten (.demo.lock.d)"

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

# --- 3. Orchestrator nur in diesem Checkout (echte Runner, nicht Editor/git) ---
# Match: node/tsx/pnpm bzw. tsx/dist/cli.mjs + watch-cli|meta|agent:watch|agent:run
if [[ ! -e /proc/self/cwd ]] && ! command -v lsof >/dev/null 2>&1; then
  echo "⚠ Prozess-Scan eingeschränkt (kein /proc, kein lsof) — nur Commandline mit Repo-Pfad. Demo-Lock greift trotzdem." >&2
fi
conflict_lines=""
while read -r pid args; do
  [[ -z "${pid:-}" ]] && continue
  [[ "$pid" == "$$" ]] && continue
  cwd="$(proc_cwd "$pid")"
  in_repo=0
  if [[ -n "$cwd" && ( "$cwd" == "$ROOT" || "$cwd" == "$ROOT"/* ) ]]; then
    in_repo=1
  elif [[ "$args" == *"$ROOT"* ]]; then
    # Fallback ohne cwd-Info: Commandline nennt diesen Checkout
    in_repo=1
  fi
  if [[ "$in_repo" -eq 1 ]]; then
    conflict_lines+="${pid} ${args}"$'\n'
  fi
done < <(
  ps -eo pid=,args= 2>/dev/null | grep -E \
    -- '(^|/)(node|tsx|pnpm)([[:space:]]|/).*(watch-cli\.ts|src/meta\.ts|agent:watch|agent:run)|tsx/dist/cli\.mjs.*(watch-cli\.ts|src/meta\.ts)' \
    || true
)

if [[ -n "$conflict_lines" ]]; then
  printf '%s' "$conflict_lines" >&2
  die "Orchestrator läuft bereits in diesem Repo (agent:watch oder agent:run).
  Bitte im anderen Terminal stoppen (Ctrl+C), dann erneut: ./scripts/demo.sh
  Parallelbetrieb würde Inbox/Outbox überschreiben und die Ampel verfälschen."
fi
ok "Kein paralleler Orchestrator in diesem Checkout"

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
# exec behält PID → Lockdir-PID bleibt gültig bis Ctrl+C
exec pnpm dev:web
