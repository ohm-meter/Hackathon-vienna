import type { InspectionReport } from "@rr/shared";
import { summarize, VERDICT_LABEL } from "../lib/human-status";

export function Summary({ reports }: { reports: InspectionReport[] }) {
  const counts = summarize(reports);
  return (
    <section className="summary" aria-label="Übersicht" data-testid="summary">
      <h2>Übersicht</h2>
      <ul className="summary-counts">
        <li data-testid="count-hold">
          <strong>{counts.hold}</strong> {VERDICT_LABEL.hold}
        </li>
        <li data-testid="count-propose">
          <strong>{counts.propose_pay}</strong> {VERDICT_LABEL.propose_pay}
        </li>
        <li data-testid="count-unverifiable">
          <strong>{counts.unverifiable}</strong> {VERDICT_LABEL.unverifiable}
        </li>
      </ul>
      <p data-testid="human-counts">
        {counts.awaiting_human} wartet · {counts.proposed} vorgeschlagen · {counts.held}{" "}
        angehalten
      </p>
      <p className="disclaimer">Kein Versand, keine Zahlung — nur Vorschlag.</p>
    </section>
  );
}
