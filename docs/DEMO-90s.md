# Demo 90 Sekunden

Sprechtext für die Bühne. Vorher die Inbox leeren. Die Prüfstufe ist sichtbar, wird in den 90 Sekunden aber nicht umgestellt: USt-Id und Lieferant stehen auf Orange, die IBAN-Zeilen bleiben „Immer rot“.

## Vorbereitung

In `inbox/` liegen drei erfundene Dateien:

- `clean-en16931.pdf` — Rechnung `INV-2026-0042`, Lieferant GmbH Demo. Sichtbare IBAN und XML-IBAN sind `DE89370400440532013000`. Ampel: Grün, Vorschlagen.
- `clean-en16931-b.pdf` — dieselbe saubere Rechnung unter einem zweiten Namen, damit die Übersicht zwei Vorschläge zählt.
- `mismatch-iban.pdf` — Rechnung `INV-2026-0099`. Sichtbar `DE89370400440532013000`, im XML `DE12500105170648489890`. Ampel: Rot, Anhalten.

## Sprechtext

**0:00–0:12**  
„Andere vergleichen PDF und XML. Wir legen die Rechnung unter die Lupe. Der Orchestrator arbeitet die Inbox allein ab. Der Mensch entscheidet. Gezahlt wird nie.“

**0:12–0:22**  
Die drei Dateien in die Inbox legen. Nichts weiter erklären.

**0:22–0:40**  
Auf die Übersicht zeigen.  
„Zwei zum Vorschlagen. Eine zum Anhalten: die IBAN.“

**0:40–1:12**  
Die angehaltene Rechnung in der Lupe öffnen. Zuerst auf die sichtbare IBAN zeigen, dann auf die IBAN im XML.  
„Oben die IBAN, die ein Mensch liest. Unten eine andere, im XML. Eine USt-Id könnte orange sein, zweite Prüfung. Die IBAN stellt niemand um. Deshalb Rot. Anhalten.“

**1:12–1:30**  
Auf „Zur Zahlung vorschlagen“ klicken. Den Hinweis zeigen: kein Versand, keine Zahlung.  
„Der Klick ändert nur den Status. Es geht nichts raus. Es wird nichts gezahlt.“

Stopp. Nicht den Lieferanten-Entwurf absenden.
