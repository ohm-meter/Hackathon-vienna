# Demo-Ablage

PDFs hier hineinlegen. Der Ordner auf diesem Rechner:

`C:\Users\hito_\Desktop\PDF ray\inbox`

Danach prüft der Orchestrator automatisch, solange das hier läuft:

```bash
pnpm agent:watch
```

Die Berichte liegen danach in `outbox/reports/`. Nichts wird gesendet oder gezahlt.

Vorbereitete Rechnungen unter `fixtures/invoices/`:

- `mismatch-iban.pdf` — Hardstop, rot, IBAN stimmt nicht
- `soft-vat-mismatch.pdf` — Softstop, orange, nur die USt-Id stimmt nicht
- `clean-en16931.pdf` — Grün, Vorschlagen
