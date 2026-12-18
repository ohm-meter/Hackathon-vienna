import type { InspectionReport } from "@rr/shared";
import { ibanDiff, type IbanDiffRow } from "../lib/iban-diff";

function Row({ label, row }: { label: string; row: IbanDiffRow }) {
  return (
    <div className="iban-diff-row">
      <span className="iban-diff-label">{label}</span>
      <span className="iban-diff-value">
        {row.map((group, g) => (
          <span key={g} className="iban-group">
            {group.map((c, i) =>
              c.differs ? (
                <mark key={i} className="iban-char-diff">{c.char}</mark>
              ) : (
                <span key={i}>{c.char}</span>
              ),
            )}
          </span>
        ))}
      </span>
    </div>
  );
}

/** RR-17: only rendered when the two IBANs exist and differ. */
export function IbanDiff({ report }: { report: InspectionReport }) {
  const diff = ibanDiff(report.layers.visual?.iban, report.layers.xml?.iban);
  if (!diff) return null;
  return (
    <section className="iban-diff" data-testid="iban-diff" aria-label="IBAN-Vergleich">
      <p className="iban-diff-title">IBAN-Vergleich</p>
      <Row label="Rechnung" row={diff.visual} />
      <Row label="XML (wird bezahlt)" row={diff.xml} />
    </section>
  );
}
