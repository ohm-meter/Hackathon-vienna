# Orange-Prüfstufe

**Status: von der Gruppe freigegeben und in der Oberfläche eingebaut.**

Pro Browser legt die Prüfstufe fest, welche nicht-IBAN-Prüfung orange bleibt und welche für diesen Nutzer rot wird.

- Immer rot, nicht einstellbar: IBAN-Abweichung, ungültige IBAN, mehrere IBANs.
- Einstellbar, Voreinstellung Orange: abweichende USt-Id, Lieferant oder Konto passt nicht.
- Die Wahl ist nur Orange oder Rot. Nichts wird dadurch grün. Nicht prüfbar bleibt grau.
- Das Code-Urteil bleibt `hold`. Ein Klick ändert nur `humanStatus`. Kein Versand, keine Zahlung.
