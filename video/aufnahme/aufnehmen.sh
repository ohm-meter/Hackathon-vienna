#!/usr/bin/env bash
# Bildschirmfotos gegen die lokale App. Nie gegen Staging, Live oder einen Kundenserver.
# Blendet outbox/history für den Lauf aus und legt die Dateien danach zurück,
# damit die Übersicht die drei Beispieldateien der Live-Outbox zeigt.
# Das Audit-Log wird nach dem Lauf auf den Stand davor zurückgesetzt.
set -euo pipefail
cd "$(dirname "$0")/../.."

URL="${RECHNUNG_URL:-}"
if [[ ! "$URL" =~ ^http://127\.0\.0\.1:[0-9]+$ ]]; then
  echo "RECHNUNG_URL muss http://127.0.0.1:<port> sein" >&2
  exit 2
fi

HIST=outbox/history
mkdir -p "$HIST"
PARK=$(mktemp -d)
AUDIT=audit/audit.jsonl
AUDIT_PARK=$(mktemp)
if [[ -f "$AUDIT" ]]; then
  cp "$AUDIT" "$AUDIT_PARK"
fi
restore() {
  local f
  shopt -s nullglob
  for f in "$PARK"/*.json; do
    mv "$f" "$HIST"/
  done
  rmdir "$PARK" 2>/dev/null || true
  if [[ -s "$AUDIT_PARK" ]]; then
    mkdir -p audit
    cp "$AUDIT_PARK" "$AUDIT"
  fi
  rm -f "$AUDIT_PARK"
}
trap restore EXIT
shopt -s nullglob
files=("$HIST"/*.json)
if (( ${#files[@]} )); then
  mv "${files[@]}" "$PARK"/
fi

node video/aufnahme/aufnehmen.cjs video/assets/app
