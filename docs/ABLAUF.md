# Demo-Ablauf — Self-Serve (Jury & Team)

Ohne Vorwissen von Clone bis Lupe. Kein Pay, kein Send. Nur erfundene Rechnungen.

**Ein Befehl (nach Clone + Node 22):** `./scripts/demo.sh` — installiert, bereitet die Inbox vor, startet Orchestrator und Web-UI. Stopp: Ctrl+C.  
**90s-Pitch (Bühne):** [DEMO-90s.md](DEMO-90s.md)

---

## 1. Voraussetzungen

| Tool | Version | Check |
|------|---------|-------|
| Node | **22.x** (via nvm) | `node -v` → `v22.…` |
| pnpm | **9.15.0** (via corepack) | `pnpm -v` → `9.15.0` |
| Git | aktuell | `git --version` |

```bash
# Node 22
nvm install 22
nvm use 22

# pnpm 9.15
corepack enable && corepack prepare pnpm@9.15.0 --activate

# Repo
git clone https://github.com/ohm-meter/Hackathon-vienna.git
cd Hackathon-vienna
nvm use   # liest .nvmrc → 22
```

Mehr Troubleshooting: [TOOLS.md](../TOOLS.md). Secrets nur in `.env.local` (optional, Demo braucht keine Keys) — nie committen.

---

## 2. Installieren

```bash
pnpm install
```

Erwartung: Workspace installiert ohne Fehler. Optional danach: `pnpm check` (Typecheck + Tests).

---

## 3. Inbox aus Fixtures vorbereiten

Nur die **drei Demo-PDFs** (sonst ändern Soft-/Extra-Fixtures die Ampel-Zahlen):

```bash
rm -f inbox/*.pdf
cp fixtures/invoices/clean-en16931.pdf \
   fixtures/invoices/clean-en16931-b.pdf \
   fixtures/invoices/mismatch-iban.pdf \
   inbox/
ls inbox/
```

Erwartung in `inbox/`:

- `clean-en16931.pdf` — sauber, `INV-2026-0042` → Vorschlagen
- `clean-en16931-b.pdf` — gleiche saubere Rechnung, zweiter Name → zweites Vorschlagen
- `mismatch-iban.pdf` — IBAN-Mismatch, `INV-2026-0099` → Anhalten

---

## 4. Orchestrator laufen lassen

```bash
pnpm agent:run
```

**Erfolg sieht so aus:**

- Console: Lauf beendet ohne Abbruch
- Dateien unter `outbox/reports/`:
  - `rep-clean-en16931.json`
  - `rep-clean-en16931-b.json`
  - `rep-mismatch-iban.json`
  - `summary.json` zuletzt geschrieben

Kurz prüfen:

```bash
ls outbox/reports/
# summary.json lesen — erwartet u. a.:
#   processed: 3, propose_pay: 2, hold: 1, awaiting_human: 3
```

Ohne gültige `summary.json` + `rep-*.json` zeigt die UI **keinen** Fake-Erfolg.

---

## 5. Web-UI starten

```bash
pnpm dev:web
```

Browser öffnen: **http://localhost:5173**

Die Oberfläche liest die Live-Outbox (`outbox/reports/`).

---

## 6. Was in der UI zu sehen ist

1. Übersicht / Ampel: **2 Vorschlagen** + **1 Anhalten** (Code-Urteil).
2. Hold vorausgewählt bzw. auswählen: Rechnung **`INV-2026-0099`** (Datei `mismatch-iban`).
3. Human-Zeile startet mit „Wartet auf Mensch“ für alle drei.

---

## 7. Lupe — IBAN-Beweis

Am Hold `INV-2026-0099`:

| Lage | IBAN |
|------|------|
| Sichtbar (Textlage / Mensch liest) | `DE89370400440532013000` |
| XML (eingebettet) | `DE12500105170648489890` |

Flag / Check: Abweichung (`iban-text-vs-xml`). Ampel **Rot**, Urteil **Anhalten**.

---

## 8. HITL-Buttons

- „Zur Zahlung vorschlagen“ / „Anhalten“ ändern **nur** `humanStatus`.
- Code-Urteil (`propose_pay` / `hold`) bleibt unverändert.
- **Kein** Zahlungsaufruf, **kein** Versand, Lieferanten-Entwurf wird **nicht** gesendet.
- Disclaimer in der UI: kein Versand, keine Zahlung.

---

## 9. Optional: Orange-Prüfstufe (Einstellungen)

In den Einstellungen (Orange / Prüfstufe):

- **Einstellbar:** nur **USt-Id** (`vatid-text-vs-xml`) — Orange = „zweite Prüfung“.
- **Immer rot (gesperrt):** IBAN-Checks und **Lieferantenliste** (`vendor-list`).

Stand: beabsichtigtes Verhalten; Umsetzung in [PR #14](https://github.com/ohm-meter/Hackathon-vienna/pull/14) (noch offen — auf `main` ggf. noch alte Orange-Einstellung für vendor-list). Nichts wird durch die Stufe „grün“.

---

## 10. 90-Sekunden-Pitch

Sprechtext und Marken für die Bühne: **[docs/DEMO-90s.md](DEMO-90s.md)**.

---

## Fertig — Checkliste Jury

Ihr seid durch, wenn:

- [ ] `pnpm install` + Inbox mit den **drei** Demo-PDFs
- [ ] `pnpm agent:run` → `outbox/reports/summary.json` mit **2× propose_pay, 1× hold**
- [ ] `pnpm dev:web` → `http://localhost:5173` zeigt **2 Vorschlagen / 1 Anhalten**
- [ ] Hold **`INV-2026-0099`**: sichtbare IBAN ≠ XML-IBAN (Werte oben)
- [ ] HITL-Klick ändert nur den Menschen-Status — **nichts** wird gezahlt oder gesendet
- [ ] Optional: Orange nur USt-Id; IBAN + vendor-list bleiben rot (nach PR #14)

Submit: https://cursoraustria.com/submit
