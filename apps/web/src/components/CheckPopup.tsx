import type { InspectionReport } from "@rr/shared";
import { useEffect, useState } from "react";
import { ampelTone, lampLabel, type AmpelTone } from "../lib/human-status";
import type { OrangeSettings } from "../lib/orange-settings";

const LAMPS: AmpelTone[] = ["red", "orange", "green"];

export function CheckPopup({
  report,
  settings,
  onClose,
}: {
  report: InspectionReport;
  settings: OrangeSettings;
  onClose: () => void;
}) {
  const [phase, setPhase] = useState<"checking" | "result">("checking");
  const tone = ampelTone(report, settings);
  const fileName = report.sourceFile.split("/").pop() ?? report.sourceFile;

  useEffect(() => {
    const timer = window.setTimeout(() => setPhase("result"), 900);
    return () => window.clearTimeout(timer);
  }, [report.id]);

  return (
    <div className="check-popup-backdrop" role="presentation">
      <div
        className="check-popup"
        role="dialog"
        aria-modal="true"
        aria-labelledby="check-popup-title"
        data-testid="check-popup"
        data-phase={phase}
        data-tone={phase === "result" ? tone : undefined}
      >
        <p id="check-popup-title" className="check-popup-kicker">
          Eingehende Rechnung
        </p>
        <h2>{fileName}</h2>
        {phase === "checking" ? (
          <p className="check-popup-status" data-testid="check-popup-status">
            Wird geprüft …
          </p>
        ) : (
          <>
            <div className="check-lamps" aria-hidden="true">
              {LAMPS.map((lamp) => (
                <span key={lamp} className={lamp === tone ? `lamp lamp-${lamp} lit` : `lamp lamp-${lamp}`} />
              ))}
            </div>
            <p className={`check-popup-status tone-${tone}`} data-testid="check-popup-status">
              {lampLabel(tone)}
            </p>
            <button type="button" onClick={onClose}>
              Weiter zum Tisch
            </button>
          </>
        )}
      </div>
    </div>
  );
}
