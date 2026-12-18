# Invoice fixtures (fictional only)

Factur-X-style PDFs: visible text plus embedded `factur-x.xml`. Seller is Lieferant GmbH Demo, USt-Id `DE123456789`. That pair is in `fixtures/vendors.json`.

- `clean-en16931.pdf` — `INV-2026-0042`. Visible IBAN and XML IBAN are both `DE89370400440532013000`. Verdict: `propose_pay`.
- `clean-en16931-b.pdf` — same bytes as `clean-en16931.pdf` under a second name so the demo inbox can show two propose_pay results.
- `mismatch-iban.pdf` — `INV-2026-0099`. Visible IBAN is `DE89370400440532013000`, XML IBAN is `DE12500105170648489890`. Hard stop, red.
- `soft-vat-mismatch.pdf` — `INV-2026-0077`. Same IBAN on both layers. Visible VAT `DE999999999`, XML VAT `DE123456789`. Soft stop, orange.
- `soft-vendor-iban.pdf` — `INV-2026-0088`. USt-Id `DE123456789` on both layers. Visible IBAN and XML IBAN are both `AT611904300234573201` (Musterhandel AT Demo), not the known account of Lieferant GmbH Demo. Soft stop, orange.

All show the payment account as `IBAN:`.

Matching engine-truth reports for the UI: `fixtures/reports/sample-propose.json`, `sample-hold.json`, `sample-orange.json`.

Arnold owns this folder.
