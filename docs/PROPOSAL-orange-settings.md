# Entwurf — Orange als einstellbare Prüfstufe

**Status: nicht von der Gruppe bestätigt. Nicht verifiziert. Nicht umsetzen.**

Orange ist in diesem Entwurf keine feste Fehlerklasse. Es ist eine Spanne von Prüfungen, die für manche Nutzer kritisch sind und für andere nicht. Die Einstellung würde festlegen, wo eine Prüfung rot wird und wo sie orange bleibt.

## Was die Gruppe noch entscheiden müsste

- Welche Checks überhaupt in der Spanne liegen. Kandidaten, ohne Festlegung: abweichende USt-Id, unbekannter Lieferant, Betragsformat. IBAN-Abweichung, ungültige IBAN und mehrere IBANs sind in der Skizze rot und stehen nicht zur Wahl.
- Ob die Einstellung pro Nutzer, pro Firma oder nur für die Demo gilt.
- Ob Orange das Code-Urteil `hold` lässt. Ein Klick darf weiter nur `humanStatus` ändern. Kein Versand, keine Zahlung.
- Ob „für mich unkritisch“ erlaubt ist. Ungeprüft bleibt **nicht prüfbar** (grau) und wird nie grün.

## Was dieser Branch heute zeigt

Die Oberfläche färbt einen `hold` orange, wenn kein IBAN-Check fehlschlägt, und sonst rot. Das ist eine sichtbare Skizze der Ampel, keine bestätigte Regel und keine Einstellung. Engine, Schema und `vendors.json` sind dafür nicht geändert.
