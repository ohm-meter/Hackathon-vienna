# Invoice fixtures (fictional only)

Factur-X-style PDFs: visible text plus embedded `factur-x.xml`. Seller is Lieferant GmbH Demo, USt-Id `DE123456789`. That pair is in `fixtures/vendors.json`.

- `clean-en16931.pdf` — `INV-2026-0042`. Visible IBAN and XML IBAN are both `DE89370400440532013000`. Verdict: `propose_pay`.
- `mismatch-iban.pdf` — `INV-2026-0099`. Visible IBAN is `DE89370400440532013000`, XML IBAN is `DE12500105170648489890`. Verdict: `hold`.

Both show the payment account as `IBAN:`.

Arnold owns this folder.
