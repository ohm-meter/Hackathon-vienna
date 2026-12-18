import type { InspectionReport } from "@rr/shared";
import { useEffect, useState } from "react";
import { ampelTone, checkedHeading } from "../lib/human-status";
import type { OrangeSettings } from "../lib/orange-settings";

export function CheckPopup({
  reports,
  settings,
  onClose,
}: {
  reports: InspectionReport[];
  settings: OrangeSettings;
  onClose: () => void;
}) {
  const [phase, setPhase] = useState<"checking" | "result">("checking");

  useEffect(() => {
    const timer = window.setTimeout(() => setPhase("result"), 900);
    return () => window.clearTimeout(timer);
  }, [reports]);

  return (
    <div className="check-popup-backdrop" role="presentation">
      <div
        className="check-popup"
        role="dialog"
        aria-modal="true"
        aria-labelledby="check-popup-title"
        data-testid="check-popup"
        data-phase={phase}
        data-count={reports.length}
      >
        <p className="check-popup-kicker">Eingehende Rechnungen</p>
        {phase === "checking" ? (
          <h2 id="check-popup-title" data-testid="check-popup-status">
            Wird geprüft …
          </h2>
        ) : (
          <>
            <h2 id="check-popup-title" data-testid="check-popup-status">
              {checkedHeading(reports.length)}
            </h2>
            <ul className="check-rows">
              {reports.map((report) => {
                const tone = ampelTone(report, settings);
                const fileName = report.sourceFile.split("/").pop() ?? report.sourceFile;
                return (
                  <li key={report.id} data-tone={tone}>
                    <span className={`lamp lamp-${tone} lit`} aria-hidden="true" />
                    <span>{fileName}</span>
                  </li>
                );
              })}
            </ul>
            <button type="button" onClick={onClose}>
              Weiter zum Tisch
            </button>
          </>
        )}
      </div>
    </div>
  );
}