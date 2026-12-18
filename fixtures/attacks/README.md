# Attack gallery (fictional only)

Manipulierte, **erfundene** Rechnungen — je ein Trick. Alle müssen `hold` ergeben.
Erzeugt mit `pnpm fixtures:attacks` (deterministisch, Quelle: `packages/agent/src/attack-gallery.ts`).
Owner: Balazs (RR-10). Die Demo-Rechnungen von Arnold liegen in `fixtures/invoices/`.

| Datei | Angriff | Trick | Erwartet |
|-------|---------|-------|----------|
| `01-amount-mismatch.pdf` | Betrag manipuliert | Auf dem PDF stehen 1.190,00 EUR, im XML (das die Buchhaltung bezahlt) 11.900,00 EUR. | `hold` (`amount-text-vs-xml` = fail) |
| `02-second-xml-attachment.pdf` | Zweites XML im PDF | factur-x.xml ist korrekt, ein zweiter Anhang zugferd-invoice.xml nennt die Angreifer-IBAN — je nach Software wird der falsche gelesen. | `hold` (`iban-unique-xml` = fail) |
| `03-extra-visible-iban.pdf` | Neue Bankverbindung im Kleingedruckten | Unter der echten IBAN steht „Neue Bankverbindung ab sofort“ mit der Angreifer-IBAN, getarnt als „DE 12 …“. | `hold` (`iban-unique-visual` = fail) |
| `04-vendor-identity-swap.pdf` | Lieferant vertauscht | Das PDF zeigt die USt-ID von Lieferant GmbH, das XML die eines anderen Lieferanten samt dessen (echter) IBAN. | `hold` (`vatid-text-vs-xml` = fail) |
| `05-consistent-forgery.pdf` | Saubere Fälschung | PDF und XML sind sich einig — beide mit der Angreifer-IBAN. Nur die Lieferantenliste weiß, dass Lieferant GmbH ein anderes Konto hat. | `hold` (`vendor-list` = fail) |

Demo:

```bash
cp fixtures/attacks/*.pdf inbox/ && pnpm agent:run
```
