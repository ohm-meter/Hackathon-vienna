export type VisualInvoiceFields = {
  iban?: string;
  amountDue?: string;
  invoiceNumber?: string;
  vatId?: string;
};

function ascii(value: string | undefined): string {
  const clean = (value ?? "").replace(/[^\x20-\x7E]/g, "").trim();
  return clean.length > 0 ? clean : "-";
}

function pdfEscape(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

export function visualInvoiceLines(fields: VisualInvoiceFields | undefined): string[] {
    return [
    "Lieferant GmbH Demo (fiktiv)",
    `USt-IdNr.: ${ascii(fields?.vatId)}`,
    `Rechnungsnummer: ${ascii(fields?.invoiceNumber)}`,
    `Zahlbetrag: ${ascii(fields?.amountDue)} EUR`,
    `IBAN: ${ascii(fields?.iban)}`,
  ];
}

/** One-page PDF of the visual layer. The XML IBAN is intentionally absent. */
export function buildVisualInvoicePdf(
  fields: VisualInvoiceFields | undefined,
): Uint8Array {
  const lines = visualInvoiceLines(fields);
  const layout = [
    { size: 16, y: 250 },
    { size: 13, y: 210 },
    { size: 13, y: 188 },
    { size: 13, y: 166 },
    { size: 16, y: 128 },
  ];
  const commands = ["BT"];
  lines.forEach((line, index) => {
    const place = layout[index] ?? { size: 12, y: 600 - index * 18 };
    commands.push(`/F1 ${place.size} Tf`);
    commands.push(`1 0 0 1 48 ${place.y} Tm`);
    commands.push(`(${pdfEscape(line)}) Tj`);
  });
  commands.push("ET");
  const stream = `${commands.join("\n")}\n`;
  return assemblePdf(stream);
}

function assemblePdf(stream: string): Uint8Array {
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 300] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}endstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];
  let body = "%PDF-1.4\n";
  const offsets = [0];
  for (const object of objects) {
    offsets.push(body.length);
    body += object;
  }
  const xrefAt = body.length;
  let xref = "xref\n0 6\n0000000000 65535 f \n";
  for (let index = 1; index <= 5; index += 1) {
    xref += `${String(offsets[index]).padStart(10, "0")} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`;
  return new TextEncoder().encode(body + xref + trailer);
}
