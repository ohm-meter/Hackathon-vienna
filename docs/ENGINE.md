# Engine — `@rr/engine` (Owner: Balazs)

Deterministischer Prüfkern: PDF → zwei Ebenen (sichtbarer Text + eingebettetes XML) → Checks → Urteil. **Kein LLM**, PDF-/XML-Inhalt ist nur Daten (AGENTS.md).

## API

| Funktion | Datei | Zweck |
|----------|-------|-------|
| `extractInvoice(pdf)` | `src/extract/invoice.ts` | **Einstieg:** beide Ebenen auf einmal → `{ visual?, xml?, problems, notes }` (async, wirft nie) |
| `extractXmlLayer(pdf)` | `src/extract/xml.ts` | Factur-X/ZUGFeRD-XML aus dem PDF (`@attestwire/en16931`) → `{ ok, layer, payeeIbans, problems }` oder `{ ok: false, reason: "no_xml" \| "unreadable" }` |
| `parseInvoiceXml(xml)` | `src/extract/xml.ts` | dasselbe ab XML-String (CII, sonst UBL) |
| `extractVisibleLayer(pdf)` | `src/extract/text.ts` | Textebene (`unpdf`) → `{ ok, layer, ibanCandidates, problems }` oder `{ ok: false, reason: "pdf_unreadable" \| "no_text_layer" }` (async) |
| `parseVisibleText(text)` | `src/extract/text.ts` | dasselbe ab Text |
| `inspectLayers({ visual, xml, problems, vendors })` | `src/inspect.ts` | Ebenen + Lieferantenliste → `{ checks, verdict }` |
| `parseVendors(json)` | `src/inspect.ts` | prüft `fixtures/vendors.json` (wirft bei falschem Format) |
| `decideVerdict(checks)` | `src/verdict/decide.ts` | Urteil aus Checks |

Keine Extract-Funktion wirft: Unlesbares kommt als typisiertes Ergebnis zurück → Check `not_checkable`.

`amountDue` hat auf beiden Ebenen dasselbe Format: `"1190.00"` (Punkt, zwei Nachkommastellen, ohne Währung).

**Was als Befund zählt (Extract):**
- mehrere verschiedene IBANs sichtbar oder im XML → `multiple_ibans` → `hold`
- mehrere XML-Anhänge im PDF: alle werden gelesen; verschiedene IBANs → `hold`, ein unlesbarer Anhang → XML-Ebene fehlt → `unverifiable`
- Label „IBAN:“ mit unlesbarem Wert → sichtbare IBAN fehlt → `unverifiable`
- IBAN-Schreibweisen: Leerzeichen (auch mehrfach, auch in „DE 12“), Bindestrich, Zeilenumbruch, Kleinbuchstaben

## Checks

| id | fail wenn |
|----|-----------|
| `iban-unique-visual` / `iban-unique-xml` | mehr als eine verschiedene Zahlungs-IBAN auf einer Ebene (nur bei Befund) |
| `iban-text-vs-xml` | sichtbare IBAN ≠ XML-IBAN |
| `iban-mod97` | eine IBAN besteht ISO-13616-mod-97 nicht |
| `vatid-text-vs-xml` | sichtbare USt-ID ≠ XML-USt-ID (nur wenn beide vorhanden) |
| `amount-text-vs-xml` | sichtbarer Zahlbetrag ≠ XML-Zahlbetrag (auf den Cent; fehlt einer → `not_checkable`, blockiert allein nicht) |
| `vendor-list` | bekannter Lieferant (per USt-ID) mit anderer IBAN, oder IBAN gehört einem anderen Lieferanten |

`vendor-list` ist **nur** `pass`, wenn die USt-ID einen Lieferanten aus `vendors.json` trifft **und** dessen IBAN die XML-IBAN ist. Unbekannter Lieferant oder keine USt-ID → `not_checkable`.

## Urteil (`decideVerdict`)

1. irgendein `fail` → **`hold`**
2. jeder Kern-Check (`iban-text-vs-xml`, `iban-mod97`, `vendor-list`) genau einmal und `pass` → **`propose_pay`**
3. sonst → **`unverifiable`** (nie stillschweigend OK)

P1-Checks wie VIES blockieren nur, wenn sie `fail` sind.

## Was die Fixtures brauchen (RR-2, Arnold)

- `clean-en16931.pdf`: dieselbe IBAN sichtbar und im XML, **Verkäufer-USt-ID sichtbar und im XML**, und genau dieses USt-ID+IBAN-Paar in `fixtures/vendors.json` — sonst wird die saubere Rechnung `unverifiable` statt `propose_pay`.
- `mismatch-iban.pdf`: sichtbar die bekannte IBAN, im XML eine andere (mod-97-gültig, z. B. `DE12500105170648489890`) → `hold`.
- IBAN auf dem PDF mit Label („IBAN:“) schreiben.

## Orchestrator — `@rr/agent` (RR-5)

```bash
pnpm agent:run     # inbox/*.pdf → outbox/reports/
```

- Pro PDF: `outbox/reports/rep-<dateiname>.json` (`InspectionReport`, gegen das Schema validiert). Id/Dateiname: klein, nur `a-z0-9-`, bei Kollision `-2`, `-3`.
- Zum Schluss `outbox/reports/summary.json`: `{ processed, propose_pay, hold, unverifiable, awaiting_human, generatedAt, vendorsError? }`. Liegt sie da, ist der Lauf komplett (Dateien werden atomar geschrieben).
- Jeder Report startet mit `humanStatus: "awaiting_human"`. Bei `hold` gibt es einen `draftSupplierMessage`-Entwurf — **wird nie gesendet**.
- Fehlende Ebenen stehen als `not_checkable`-Checks `extract-visual` / `extract-xml` im Report (Begründung in `evidence`).
- Ein kaputtes, zu großes (> 20 MiB) oder unlesbares PDF wird `unverifiable`; die anderen Dateien laufen weiter.
- Kaputte `vendors.json` → Check `vendors-file` `not_checkable`, alles `unverifiable` (nie Zahlung vorschlagen).
- Alte `rep-*.json` und `summary.json` werden zu Beginn gelöscht. Fehlt `inbox/` oder ist `outbox/reports` ein Symlink, bricht der Lauf ab, ohne etwas zu löschen.
- Kein Demo-Fallback mehr: leere Inbox → `processed: 0`. Für die UI ohne Inbox: `fixtures/reports/sample-{propose,propose-b,hold}.json` (Engine-Wahrheit aus einem echten `pnpm agent:run`).

### Watch-Modus (RR-12)

```bash
pnpm agent:watch   # läuft weiter; Ctrl-C beendet
```

- Erster Lauf sofort, danach ein neuer Lauf, sobald PDFs in `inbox/` dazukommen, ersetzt oder gelöscht werden (ca. 0,5 s nach dem letzten Dateiereignis — mehrere Dateien auf einmal = ein Lauf).
- Jeder Lauf verarbeitet die **ganze** Inbox und schreibt `summary.json` zuletzt → Berichte und Summary passen immer zusammen.
- Läufe überlappen nie; eine Änderung während eines Laufs löst genau einen Folgelauf aus.
- Die Web-UI lädt die Berichte beim Öffnen: nach „run done“ Seite neu laden.
- Demo: `pnpm agent:watch` in einem Terminal, `pnpm dev:web` im zweiten, dann PDFs in `inbox/` ziehen.

## Audit-Log (RR-20)

`audit/audit.jsonl` (gitignored): eine JSON-Zeile pro Ereignis, wird nur angehängt, nie umgeschrieben.

| Ereignis | Schreibt | Inhalt |
|---|---|---|
| `run` | Orchestrator, nach `summary.json` | je Datei: Name, abgelegt als (`ablage/…`/`pruefung/…`), **SHA-256 der PDF**, Report-Id, Urteil, Check-Ids mit Status |
| `decision` | Web-Dev-Server (`POST /api/audit/decision`) | Report-Id, Datei, Report-Zeitpunkt, **Urteil laut Report auf der Platte** (nie aus dem Browser), von → nach, Prüfer:in |
| `export` | Web-Dev-Server (`POST /api/audit/export`) | Zeilenzahl, Prüfer:in |

- **Hash-Kette:** jede Zeile hat `prev` (Hash der vorigen Zeile, erste: `GENESIS`) und `hash` = SHA-256(prev + Zeile ohne `hash`). Ändern, Löschen oder Vertauschen einer Zeile bricht die Kette.
- **Prüfen:** `pnpm auditlog:verify` → `OK: N Einträge` + **Anker** (letzter Hash) oder `GEBROCHEN in Zeile k: …` (Exit 1).
- **Anker notieren:** Die Kette zeigt Änderungen, Löschungen in der Mitte und Vertauschungen. Dass am **Ende** Zeilen fehlen, sieht sie allein nicht — dafür den Anker (Nummer + Hash) festhalten (Screenshot, Export, Chat) und später vergleichen. Die Audit-Ansicht zeigt ihn an.
- **Sperre:** Agent und Dev-Server schreiben über `audit/.lock` (`<pid>:<token>`) nacheinander; die Kette verzweigt nie. Eine Sperre wird nie nach Alter übernommen, nur wenn ihr Prozess nicht mehr läuft. Hängt sie nach 5 s noch, schlägt der Eintrag sichtbar fehl.
- **Regeln für Entscheidungen (Server, unter der Sperre):** kein Wechsel ohne Änderung; „Vorschlagen“ ist verboten, sobald eine fest rote Prüfung fehlschlägt (nur einstellbare Prüfungen dürfen orange werden — wie am Prüftisch); `von` muss der zuletzt protokollierte Status genau dieser Berichtsversion sein. Sonst `409`.
- **Nicht drin:** PDF-Text, Evidence-Texte, IBANs aus der PDF. Nur Namen, Hashes, Urteile, Check-Status, menschliche Entscheidungen.
- **Prüfer:in** ist selbst eingetragen (kein Login) — die Kette beweist Reihenfolge und Unverändertheit, nicht die Identität.

### In der Oberfläche (RR-21)

- **Prüfer:in** (Feld oben rechts, bleibt im Browser): wird mit jeder Entscheidung und jedem Export ins Audit-Log geschrieben. Unter den Entscheidungs-Knöpfen steht, unter welchem Namen eingetragen wird; ohne Namen in Orange „ohne Namen“.
- **Audit-Log** (Umschalter oben): alle Läufe, Entscheidungen und Exporte, neueste zuerst; ein Vorschlag gegen das Code-Urteil ist markiert. Das Banner zeigt „Kette intakt bis Eintrag #N · Anker …“ oder die erste gebrochene Zeile.
- Die Ansicht prüft die Kette alle 3 Sekunden neu; **„Kette jetzt prüfen“** prüft sofort und zeigt die Uhrzeit der letzten Prüfung.
- Eine Entscheidung zählt erst, wenn das Audit-Log sie angenommen hat. Sonst bleibt der Status unverändert und oben steht der Grund (z. B. „Rot kann nicht vorgeschlagen werden“).
- **Grenze:** wer Schreibzugriff hat, kann die Datei komplett neu schreiben (alle Hashes neu berechnet) oder hinten kürzen. Das fällt nur gegen einen woanders festgehaltenen Anker auf. Kein Ersatz für ein manipulationssicheres Archiv; für P0 ausreichend.
- Schlägt das Schreiben fehl, bleibt der Lauf gültig; CLI meldet `WARNING: audit_failed…`, die Oberfläche „⚠ Audit-Eintrag fehlgeschlagen“.

## Tests ohne echte Fixtures

`@rr/engine/testing` (nur Tests, `pdf-lib` ist devDependency) erzeugt fiktive Factur-X-artige PDFs: `makeInvoicePdf`, `ciiInvoiceXml`, `visibleLines`.

## Attack gallery (RR-10)

`fixtures/attacks/` — fünf erfundene Angriffe, je ein Trick, alle → `hold`: Betrag manipuliert, zweites XML im PDF, zusätzliche „DE 12 …“-IBAN, Lieferant vertauscht, saubere Fälschung (beide Ebenen Angreifer-IBAN). Details und erwarteter Check: `fixtures/attacks/README.md`. Neu erzeugen: `pnpm fixtures:attacks` (byte-identisch; ein Test prüft, dass die Dateien aktuell sind).

```bash
cp fixtures/invoices/*.pdf fixtures/attacks/*.pdf inbox/ && pnpm agent:run
# → processed 7, propose_pay 1, hold 6
```

## Grenzen (P0)

- „Sichtbar“ heißt: Textebene des PDFs. Text, der z. B. unter einem weißen Rechteck liegt, wird trotzdem gelesen — echte Sichtprüfung bräuchte Rendering/Vision (heute gestrichen).
- Kein VIES, keine QR-Ebene (P1).

## Abnahme auf den Fixtures

`fixtures/invoices/clean-en16931.pdf` → `propose_pay`, `mismatch-iban.pdf` → `hold` — als vitest in Engine und Agent festgehalten. Demo:

```bash
cp fixtures/invoices/*.pdf inbox/ && pnpm agent:run
```
