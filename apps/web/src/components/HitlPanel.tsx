import type { InspectionReport } from "@rr/shared";
import {
  ampelTone,
  canPropose,
  HUMAN_STATUS_LABEL,
  ORANGE_HINT,
  ORANGE_LABEL,
  VERDICT_HINT,
  VERDICT_LABEL,
  type HumanAction,
} from "../lib/human-status";
import type { OrangeSettings } from "../lib/orange-settings";

const CHECK_LABEL: Record<InspectionReport["checks"][number]["status"], string> = {
  pass: "OK",
  fail: "Abweichung",
  not_checkable: "Nicht prüfbar",
};

export function HitlPanel({
  report,
  settings,
  onDecide,
}: {
  report: InspectionReport;
  settings: OrangeSettings;
  onDecide: (action: HumanAction) => void;
}) {
  const tone = ampelTone(report, settings);
  const proposeAllowed = canPropose(tone);
  const label = tone === "orange" ? ORANGE_LABEL : VERDICT_LABEL[report.verdict];
  const hint = tone === "orange" ? ORANGE_HINT : VERDICT_HINT[report.verdict];
  return (
    <aside className="panel">
      <p className="panel-kicker">Prüfung</p>
      <p
        className={`verdict ${report.verdict} tone-${tone}`}
        data-testid="verdict"
        data-value={report.verdict}
        data-tone={tone}
      >
        {label}
      </p>
      <p className="ampel-hint" data-testid="ampel-hint">
        {hint}
      </p>
      <p className="status" data-testid="human-status" data-value={report.humanStatus}>
        {HUMAN_STATUS_LABEL[report.humanStatus]}
      </p>
      <ul className="checks">
        {report.checks.map((check) => (
          <li key={check.id} className={`check ${check.status}`}>
            <span className="check-status">{CHECK_LABEL[check.status]}</span>
            <strong>{check.id}</strong>
            <span className="evidence">{check.evidence}</span>
          </li>
        ))}
      </ul>
      <div className="hitl">
        <button
          type="button"
          className="btn-primary"
          data-testid="hitl-propose"
          aria-pressed={report.humanStatus === "proposed"}
          disabled={!proposeAllowed}
          title={proposeAllowed ? undefined : "Rot ist ein Hardstop."}
          onClick={() => onDecide("propose")}
        >
          Zur Zahlung vorschlagen
        </button>
        <button
          type="button"
          className="btn-secondary"
          data-testid="hitl-hold"
          aria-pressed={report.humanStatus === "held"}
          onClick={() => onDecide("hold")}
        >
          Anhalten / Entwurf behalten
        </button>
      </div>
      <p className="disclaimer">Kein Versand, keine Zahlung — nur Vorschlag.</p>
      {report.draftSupplierMessage ? (
        <pre className="draft">{report.draftSupplierMessage}</pre>
      ) : null}
    </aside>
  );
}
