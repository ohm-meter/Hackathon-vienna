# Demo 90 Sekunden

Sprechtext für die Bühne. Orange liegt auf `main` (Prüfstufe sichtbar). In den 90 Sekunden die Stufe nicht umstellen: USt-Id und Lieferant bleiben Orange, die IBAN-Zeilen bleiben „Immer rot“.

**Live-Pfad (RR-9):** `pnpm dev:web` liest `outbox/reports/` (`rep-*.json` + `summary.json`). Ohne gültigen Lauf zeigt die Oberfläche keinen Fake-Erfolg.

## Vorbereitung (Live-Pfad)

In `inbox/` liegen drei erfundene Dateien:

- `clean-en16931.pdf` — Rechnung `INV-2026-0042`, Lieferant GmbH Demo. Sichtbare IBAN und XML-IBAN sind `DE89370400440532013000`. Ampel: Grün, Vorschlagen.
- `clean-en16931-b.pdf` — Kopie derselben sauberen Rechnung unter zweitem Namen, damit die Übersicht zwei Vorschläge zählt.
- `mismatch-iban.pdf` — Rechnung `INV-2026-0099`. Sichtbar `DE89370400440532013000`, im XML `DE12500105170648489890`. Betrag `1190.00`. Ampel: Rot, Anhalten.

```bash
rm -f inbox/*.pdf
cp fixtures/invoices/*.pdf inbox/
pnpm agent:run
pnpm dev:web
```

Erwartung nach dem Lauf: 2× `propose_pay`, 1× `hold`. Hold `INV-2026-0099`: sichtbar `DE89370400440532013000`, XML `DE12500105170648489890`.

## Sprechtext

**0:00–0:12**  
„Andere vergleichen PDF und XML. Wir legen die Rechnung unter die Lupe. Der Orchestrator arbeitet die Inbox allein ab. Der Mensch entscheidet. Gezahlt wird nie.“

**0:12–0:22**  
Die drei Dateien in die Inbox legen (oder auf die bereits geladene Live-Outbox-Übersicht zeigen). Nichts weiter erklären.

**0:22–0:40**  
Auf die Übersicht zeigen.  
„Zwei zum Vorschlagen. Eine zum Anhalten: die IBAN.“

**0:40–1:12**  
Die angehaltene Rechnung in der Lupe öffnen (Hold-Bericht). Zuerst auf die sichtbare IBAN zeigen, dann auf die IBAN im XML.  
„Oben die IBAN, die ein Mensch liest. Unten eine andere, im XML. Eine USt-Id könnte orange sein, zweite Prüfung. Die IBAN stellt niemand um. Deshalb Rot. Anhalten.“

**1:12–1:30**  
Auf „Zur Zahlung vorschlagen“ klicken. Den Hinweis zeigen: kein Versand, keine Zahlung.  
„Der Klick ändert nur den Status. Es geht nichts raus. Es wird nichts gezahlt.“

Stopp. Nicht den Lieferanten-Entwurf absenden.

Pitch-Satz: siehe PLAN.md.

## Probelauf-Protokoll (RR-9)

Stand: Live-Outbox nach `pnpm agent:run` mit den drei Fixture-PDFs; UI über `pnpm dev:web`.

| Marke | Sichtbar |
|-------|----------|
| **0:22** | Live-Outbox-Meta (3 Dateien) und Übersicht: 2× Vorschlagen (grün), 1× Anhalten (rot); Hold `INV-2026-0099` vorausgewählt. |
| **0:40** | Lupe am Hold: sichtbar `DE89370400440532013000`, XML `DE12500105170648489890`, Flag „Abweichung“; HITL-Status „Wartet auf Mensch“. |
| **1:12** | Nach Klick „Zur Zahlung vorschlagen“: Status „Zur Zahlung vorgeschlagen“; Disclaimer „Kein Versand, keine Zahlung“; Lieferanten-Entwurf bleibt Text, nichts gesendet. |
