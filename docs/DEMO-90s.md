# Demo 90 Sekunden

Sprechtext für die Bühne. Die Prüfstufe nicht umstellen: USt-Id und Lieferant bleiben Orange, die IBAN bleibt immer rot.

Die Übersicht zeigt eine grüne, eine orange und eine rote Rechnung. Rot ist ein Hardstop: „Zur Zahlung vorschlagen“ ist gesperrt. Vorschlagen geht nur bei Grün und Orange.

## Vorbereitung

`pnpm dev:web` lädt drei Berichte: `sample-propose.json`, `sample-hold.json`, `sample-orange.json`. Das Fenster öffnet auf der roten Rechnung.

Live, falls die Inbox gezeigt wird: `clean-en16931.pdf`, `soft-vat-mismatch.pdf`, `mismatch-iban.pdf` nach `inbox/` und `pnpm agent:run`.

## Sprechtext

**0:00–0:10**  
„Andere vergleichen PDF und XML. Wir prüfen eingehende Rechnungen. Der Mensch entscheidet. Gezahlt wird nie.“

**0:10–0:22**  
Das Fenster zeigt „Wird geprüft …“, dann Rot.  
„Rot. Die IBAN stimmt nicht. Hier gibt es keine Freigabe.“

**0:22–0:34**  
„Weiter zum Tisch.“ Auf die drei Lichter zeigen.  
„Eine grün, eine orange, eine rot.“

**0:34–1:08**  
Die orange Rechnung `INV-2026-0077` öffnen. Auf das Ausrufezeichen an der USt-Id zeigen.  
„Die IBAN stimmt. Die USt-Id nicht. Das ist Orange, zweite Prüfung. Die Lupe zeigt, was abweicht.“

**1:08–1:22**  
Bei Orange auf „Zur Zahlung vorschlagen“ klicken.  
„Nur hier darf jemand vorschlagen. Bei Rot nicht.“

**1:22–1:30**  
Den Hinweis zeigen.  
„Es geht nichts raus. Es wird nichts gezahlt.“

Stopp. Den Lieferanten-Entwurf nicht absenden.
