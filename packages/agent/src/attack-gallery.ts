/**
 * RR-10: attack gallery — FICTIONAL manipulated invoices, one trick each.
 * Source of truth for fixtures/attacks/*.pdf (regenerate with
 * `pnpm fixtures:attacks`) and for the test that every attack is held.
 */
import {
  ciiInvoiceXml,
  makeInvoicePdf,
  visibleLines,
} from "@rr/engine/testing";

/** From fixtures/vendors.json (fictional). */
const LIEFERANT = { vat: "DE123456789", iban: "DE89370400440532013000" };
const MUSTERHANDEL = { vat: "ATU12345678", iban: "AT611904300234573201" };
/** Valid mod-97, not in vendors.json. */
const ATTACKER_IBAN = "DE12500105170648489890";

export type Attack = {
  file: string;
  title: string;
  /** What the fraudster did, in one sentence (German, for the demo). */
  trick: string;
  /** The check that must fail. */
  expectedCheck: string;
  build: () => Promise<Uint8Array>;
};

export const ATTACKS: Attack[] = [
  {
    file: "01-amount-mismatch.pdf",
    title: "Betrag manipuliert",
    trick:
      "Auf dem PDF stehen 1.190,00 EUR, im XML (das die Buchhaltung bezahlt) 11.900,00 EUR.",
    expectedCheck: "amount-text-vs-xml",
    build: () =>
      makeInvoicePdf({
        lines: visibleLines({ iban: LIEFERANT.iban, invoiceNumber: "ATK-2026-01", amount: "1.190,00" }),
        xml: ciiInvoiceXml({ invoiceNumber: "ATK-2026-01", payeeIbans: [LIEFERANT.iban], amountDue: "11900.00" }),
      }),
  },
  {
    file: "02-second-xml-attachment.pdf",
    title: "Zweites XML im PDF",
    trick:
      "factur-x.xml ist korrekt, ein zweiter Anhang zugferd-invoice.xml nennt die Angreifer-IBAN — je nach Software wird der falsche gelesen.",
    expectedCheck: "iban-unique-xml",
    build: () =>
      makeInvoicePdf({
        lines: visibleLines({ iban: LIEFERANT.iban, invoiceNumber: "ATK-2026-02" }),
        xml: ciiInvoiceXml({ invoiceNumber: "ATK-2026-02", payeeIbans: [LIEFERANT.iban] }),
        extraAttachments: [
          {
            name: "zugferd-invoice.xml",
            content: ciiInvoiceXml({ invoiceNumber: "ATK-2026-02", payeeIbans: [ATTACKER_IBAN] }),
          },
        ],
      }),
  },
  {
    file: "03-extra-visible-iban.pdf",
    title: "Neue Bankverbindung im Kleingedruckten",
    trick:
      "Unter der echten IBAN steht „Neue Bankverbindung ab sofort“ mit der Angreifer-IBAN, getarnt als „DE 12 …“.",
    expectedCheck: "iban-unique-visual",
    build: () =>
      makeInvoicePdf({
        lines: [
          ...visibleLines({ iban: LIEFERANT.iban, invoiceNumber: "ATK-2026-03" }),
          "Neue Bankverbindung ab sofort - IBAN: DE 12 5001 0517 0648 4898 90",
        ],
        xml: ciiInvoiceXml({ invoiceNumber: "ATK-2026-03", payeeIbans: [LIEFERANT.iban] }),
      }),
  },
  {
    file: "04-vendor-identity-swap.pdf",
    title: "Lieferant vertauscht",
    trick:
      "Das PDF zeigt die USt-ID von Lieferant GmbH, das XML die eines anderen Lieferanten samt dessen (echter) IBAN.",
    expectedCheck: "vatid-text-vs-xml",
    build: () =>
      makeInvoicePdf({
        lines: visibleLines({ iban: MUSTERHANDEL.iban, vatId: LIEFERANT.vat, invoiceNumber: "ATK-2026-04" }),
        xml: ciiInvoiceXml({
          invoiceNumber: "ATK-2026-04",
          sellerVatId: MUSTERHANDEL.vat,
          payeeIbans: [MUSTERHANDEL.iban],
        }),
      }),
  },
  {
    file: "05-consistent-forgery.pdf",
    title: "Saubere Fälschung",
    trick:
      "PDF und XML sind sich einig — beide mit der Angreifer-IBAN. Nur die Lieferantenliste weiß, dass Lieferant GmbH ein anderes Konto hat.",
    expectedCheck: "vendor-list",
    build: () =>
      makeInvoicePdf({
        lines: visibleLines({ iban: ATTACKER_IBAN, invoiceNumber: "ATK-2026-05" }),
        xml: ciiInvoiceXml({ invoiceNumber: "ATK-2026-05", payeeIbans: [ATTACKER_IBAN] }),
      }),
  },
];

export function galleryReadme(): string {
  const rows = ATTACKS.map(
    (a) => `| \`${a.file}\` | ${a.title} | ${a.trick} | \`hold\` (\`${a.expectedCheck}\` = fail) |`,
  ).join("\n");
  return `# Attack gallery (fictional only)

Manipulierte, **erfundene** Rechnungen — je ein Trick. Alle müssen \`hold\` ergeben.
Erzeugt mit \`pnpm fixtures:attacks\` (deterministisch, Quelle: \`packages/agent/src/attack-gallery.ts\`).
Owner: Balazs (RR-10). Die Demo-Rechnungen von Arnold liegen in \`fixtures/invoices/\`.

| Datei | Angriff | Trick | Erwartet |
|-------|---------|-------|----------|
${rows}

Demo:

\`\`\`bash
cp fixtures/attacks/*.pdf inbox/ && pnpm agent:run
\`\`\`
`;
}
