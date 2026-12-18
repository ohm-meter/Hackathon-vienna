import type { InspectionReport } from "@rr/shared";
import type { ReactNode } from "react";
import { ampelLabel, ampelTone, HUMAN_STATUS_LABEL, type HumanAction } from "../lib/human-status";
import type { OrangeSettings } from "../lib/orange-settings";
import { HitlPanel } from "./HitlPanel";
import { Lupe } from "./Lupe";
import { OrangeSettingsPanel } from "./OrangeSettings";
import { Summary } from "./Summary";

export function Workbench({
  reports,
  selected,
  selectedBase,
  settings,
  onSelect,
  onDecide,
  onSettings,
  onExport,
  queueLabel = "Auf dem Tisch",
  meta,
  notice,
  nav,
  reviewer,
}: {
  reports: InspectionReport[];
  selected: InspectionReport | undefined;
  selectedBase: InspectionReport | undefined;
  settings: OrangeSettings;
  onSelect: (id: string) => void;
  onDecide: (action: HumanAction) => void;
  onSettings: (next: OrangeSettings) => void;
  onExport?: () => void;
  queueLabel?: string;
  meta?: string;
  notice?: ReactNode;
  /** Header controls (view switch, reviewer name). */
  nav?: ReactNode;
  /** Reviewer name shown with the decision buttons (audit log). */
  reviewer?: string;
}) {
  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <p className="brand-name">Rechnung-Röntgen</p>
          <p className="tagline">Fassungen vergleichen. Mensch entscheidet.</p>
        </div>
        {nav ? <div className="topbar-nav">{nav}</div> : null}
        {meta ? (
          <p className="outbox-meta" data-testid="outbox-meta">
            {meta}
          </p>
        ) : null}
      </header>
      {notice ? <div className="stage-notice">{notice}</div> : null}
      {notice ? null : (
      <div className="workbench">
        <aside className="rail">
          <Summary reports={reports} settings={settings} />
          <nav className="report-picker" aria-label="Berichte">
            <p className="report-picker-label">{queueLabel}</p>
            <ul>
              {reports.map((report) => {
                const active = report.id === selected?.id;
                const fileName = report.sourceFile.split("/").pop() ?? report.sourceFile;
                const invoiceNumber = report.layers.visual?.invoiceNumber;
                const tone = ampelTone(report, settings);
                return (
                  <li key={report.id}>
                    <button
                      type="button"
                      className={active ? "report-pick active" : "report-pick"}
                      data-testid={`pick-${report.id}`}
                      aria-pressed={active}
                      onClick={() => onSelect(report.id)}
                    >
                      <span
                        className={`verdict-chip ${report.verdict} tone-${tone}`}
                        data-tone={tone}
                      >
                        {ampelLabel(report, settings)}
                      </span>
                      <span className={invoiceNumber ? "report-file" : "report-file is-name"}>
                        {invoiceNumber ?? fileName}
                      </span>
                      {invoiceNumber ? <span className="report-source">{fileName}</span> : null}
                      <span className="report-human">
                        {HUMAN_STATUS_LABEL[report.humanStatus]}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
          {onExport && reports.length > 0 ? (
            <button
              type="button"
              className="btn-secondary export-decisions"
              data-testid="export-decisions"
              onClick={onExport}
            >
              Entscheidungen exportieren (CSV)
            </button>
          ) : null}
          <details className="settings-drawer">
            <summary>Prüfstufe</summary>
            <OrangeSettingsPanel value={settings} onChange={onSettings} />
          </details>
        </aside>
        {selected && selectedBase ? (
          <main className="stage">
            <Lupe report={selectedBase} />
            <HitlPanel
              report={selected}
              settings={settings}
              onDecide={onDecide}
              reviewer={reviewer}
            />
          </main>
        ) : (
          <p className="hint empty-stage">Kein Bericht auf dem Tisch.</p>
        )}
      </div>
      )}
    </div>
  );
}
