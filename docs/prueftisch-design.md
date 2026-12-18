# Prüftisch — Farben und Schrift

Kurze Rollen für die Oberfläche. Die Ampel bleibt die Marke. Keine Palette und keine Schrift aus einer fremden Refero-Seite.

Quelle der Muster, nicht der Werte: Contra (Seite und Entscheidung nebeneinander), Aboard (Liste mit gewählter Zeile), Kitchen (Status als ruhige Marke), Cortea (helles Blatt, Mono nur an den Werten).

Umsetzung: `apps/web/src/styles.css`.

## Rollen

| Token | Wert | Nur hier |
| --- | --- | --- |
| `--paper` | `#f7f4ee` | Das Rechnungsblatt und die Lupe, weil die Lupe dasselbe Blatt zeigt. |
| `--desk` | `#d9d3c7` | Die Unterlage um das Blatt. |
| `--propose` | `#3d9b8f` | Das Wort „Vorschlagen“ (Zählkarte, Zeile, Urteil) und der gefüllte Knopf „Zur Zahlung vorschlagen“. |
| `--critical` | `#e07a5f` | Kritische Abweichung: Anhalten, fehlgeschlagene Prüfung, IBAN-Rahmen, „Abweichung“, „Immer rot“. |
| `--review` | `#e39b3b` | Zweite Prüfung. Sonst nirgends. |
| `--muted` | `#9aa89a` | Nicht prüfbar, Hinweise, menschliche Wartezeile. |
| Mono | IBM Plex Mono | IBAN und Dateiname. Rechnungsnummer und Fließtext bleiben in IBM Plex Sans. |

## Nicht

- Türkis als Verlauf, Lupenring, Auswahl der Zeile oder „OK“. Die gewählte Zeile ist hell gerahmt. „OK“ ist die normale Schriftfarbe.
- Rot für einen leeren Lauf. Ohne gültige Berichte bleibt der Rand grau.
- Mono für Befehle, Entwürfe oder die Rechnungsnummer.
- Eine zweite gefüllte Farbe neben „Zur Zahlung vorschlagen“. „Anhalten“ bleibt ein Rahmen.
