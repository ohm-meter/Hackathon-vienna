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
import { checkReason } from "../lib/check-reasons";
import { useState } from "react";
import { IbanDiff } from "./IbanDiff";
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
  reviewer,
}: {
  report: InspectionReport;
  settings: OrangeSettings;
  onDecide: (action: HumanAction) => void;
  /** Name from the header field; undefined = no audit log on this page. */
  reviewer?: string;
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
      <IbanDiff report={report} />
      <ul className="checks">
        {report.checks.map((check) => (
          <li key={check.id} className={`check ${check.status}`}>
            <span className="check-status">{CHECK_LABEL[check.status]}</span>
            <span className="check-reason" data-testid={`reason-${check.id}`}>
              {checkReason(check, report)}
            </span>
            <span className="evidence">
              <code>{check.id}</code> · {check.evidence}
            </span>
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
      {reviewer === undefined ? null : (
        <p className={`audit-as ${reviewer ? "" : "missing"}`} data-testid="audit-as">
          {reviewer
            ? `Wird im Audit-Log als „${reviewer}“ eingetragen.`
            : "Wird im Audit-Log „ohne Namen“ eingetragen — oben bei Prüfer:in den Namen eintragen."}
        </p>
      )}
      <p className="shortcut-hint">Tasten: j/k nächste/vorige · p vorschlagen · h anhalten</p>
      {tone === "red" ? (
        <p className="callback-hint" data-testid="callback-hint">
          Lieferant unter bekannter Nummer zurückrufen, nicht die Nummer auf der Rechnung.
        </p>
      ) : null}
      {report.draftSupplierMessage ? (
        <>
          <pre className="draft">{report.draftSupplierMessage}</pre>
          {/* key: a new draft resets "Kopiert", so it never shows for the wrong invoice */}
          <CopyDraft key={report.draftSupplierMessage} text={report.draftSupplierMessage} />
        </>
      ) : null}
    </aside>
  );
}

/** Copies the draft to the clipboard. Nothing is sent. */
function CopyDraft({ text }: { text: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  return (
    <button
      type="button"
      className="btn-secondary copy-draft"
      data-testid="copy-draft"
      onClick={() => {
        if (!navigator.clipboard?.writeText) {
          setState("failed");
          return;
        }
        navigator.clipboard
          .writeText(text)
          .then(() => setState("copied"), () => setState("failed"));
      }}
    >
      {state === "copied"
        ? "Kopiert — nicht gesendet"
        : state === "failed"
          ? "Kopieren nicht möglich — Text markieren"
          : "Entwurf kopieren (wird nicht gesendet)"}
    </button>
  );
}
