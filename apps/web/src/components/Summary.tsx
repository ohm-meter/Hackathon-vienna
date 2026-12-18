import type { InspectionReport } from "@rr/shared";
import {
  countAmpel,
  HUMAN_STATUS_LABEL,
  ORANGE_HINT,
  ORANGE_LABEL,
  summarize,
  VERDICT_HINT,
  VERDICT_LABEL,
} from "../lib/human-status";
import type { OrangeSettings } from "../lib/orange-settings";

export function Summary({
  reports,
  settings,
}: {
  reports: InspectionReport[];
  settings: OrangeSettings;
}) {
  const counts = summarize(reports);
  const ampel = countAmpel(reports, settings);
  return (
    <section className="summary" aria-label="Übersicht" data-testid="summary">
      <h2>Übersicht</h2>
      <ul className="summary-counts">
        <li className="ampel hold" data-testid="count-hold" title={VERDICT_HINT.hold}>
          <strong>{ampel.red}</strong> {VERDICT_LABEL.hold}
        </li>
        <li className="ampel orange" data-testid="count-orange" title={ORANGE_HINT}>
          <strong>{ampel.orange}</strong> {ORANGE_LABEL}
        </li>
        <li className="ampel propose_pay" data-testid="count-propose" title={VERDICT_HINT.propose_pay}>
          <strong>{ampel.green}</strong> {VERDICT_LABEL.propose_pay}
        </li>
        <li className="ampel unverifiable" data-testid="count-unverifiable" title={VERDICT_HINT.unverifiable}>
          <strong>{ampel.gray}</strong> {VERDICT_LABEL.unverifiable}
        </li>
      </ul>
      <p data-testid="human-counts">
        {counts.awaiting_human} {HUMAN_STATUS_LABEL.awaiting_human} · {counts.proposed}{" "}
        {HUMAN_STATUS_LABEL.proposed} · {counts.held} {HUMAN_STATUS_LABEL.held}
      </p>
      <p className="disclaimer">Kein Versand, keine Zahlung — nur Vorschlag.</p>
    </section>
  );
}
