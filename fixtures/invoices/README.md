# Invoice fixtures (fictional only)

Factur-X-style PDFs: visible text plus embedded `factur-x.xml`. Seller is Lieferant GmbH Demo, USt-Id `DE123456789`. That pair is in `fixtures/vendors.json`.

- `clean-en16931.pdf` — `INV-2026-0042`. Visible IBAN and XML IBAN are both `DE89370400440532013000`. Verdict: `propose_pay`.
- `clean-en16931-b.pdf` — same bytes as `clean-en16931.pdf` under a second name so the demo inbox can show two propose_pay results.
- `mismatch-iban.pdf` — `INV-2026-0099`. Visible IBAN is `DE89370400440532013000`, XML IBAN is `DE12500105170648489890`. Verdict: `hold`.

All show the payment account as `IBAN:`.

Engine-truth sample reports (tests / offline): `fixtures/reports/sample-propose.json`, `sample-propose-b.json`, `sample-hold.json`. The live UI reads `outbox/reports/` after `pnpm agent:run`.

Arnold owns this folder.
