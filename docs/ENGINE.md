# Engine — `@rr/engine` (Owner: Balazs)

Deterministischer Prüfkern: PDF → zwei Ebenen (sichtbarer Text + eingebettetes XML) → Checks → Urteil. **Kein LLM**, PDF-/XML-Inhalt ist nur Daten (AGENTS.md).

## API

| Funktion | Datei | Zweck |
|----------|-------|-------|
| `extractXmlLayer(pdf)` | `src/extract/xml.ts` | Factur-X/ZUGFeRD-XML aus dem PDF (`@attestwire/en16931`) → `{ ok, layer, payeeIbans, problems }` oder `{ ok: false, reason: "no_xml" \| "unreadable" }` |
| `parseInvoiceXml(xml)` | `src/extract/xml.ts` | dasselbe ab XML-String (CII, sonst UBL) |
| `extractVisibleLayer(pdf)` | `src/extract/text.ts` | Textebene (`unpdf`) → `{ ok, layer, ibanCandidates, problems }` oder `{ ok: false, reason: "pdf_unreadable" \| "no_text_layer" }` (async) |
| `parseVisibleText(text)` | `src/extract/text.ts` | dasselbe ab Text |
| `inspectLayers({ visual, xml, problems, vendors })` | `src/inspect.ts` | Ebenen + Lieferantenliste → `{ checks, verdict }` |
| `parseVendors(json)` | `src/inspect.ts` | prüft `fixtures/vendors.json` (wirft bei falschem Format) |
| `decideVerdict(checks)` | `src/verdict/decide.ts` | Urteil aus Checks |

Keine Extract-Funktion wirft: Unlesbares kommt als typisiertes Ergebnis zurück → Check `not_checkable`.

## Checks

| id | fail wenn |
|----|-----------|
| `iban-unique-visual` / `iban-unique-xml` | mehr als eine verschiedene Zahlungs-IBAN auf einer Ebene (nur bei Befund) |
| `iban-text-vs-xml` | sichtbare IBAN ≠ XML-IBAN |
| `iban-mod97` | eine IBAN besteht ISO-13616-mod-97 nicht |
| `vatid-text-vs-xml` | sichtbare USt-ID ≠ XML-USt-ID (nur wenn beide vorhanden) |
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

## Offen

- RR-3.3: `extractInvoice(pdf)` verbindet beide Ebenen und testet auf den Fixture-PDFs. Betragsformate angleichen (XML `"1190.00 EUR"`, Text `"1190.00"`).
- RR-5: Orchestrator `packages/agent/src/meta.ts` nutzt `extractInvoice` + `inspectLayers` und schreibt die `InspectionReport`s.
