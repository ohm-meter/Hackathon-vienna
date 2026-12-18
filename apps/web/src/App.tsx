import sampleHold from "../../../fixtures/reports/sample-hold.json";
import samplePropose from "../../../fixtures/reports/sample-propose.json";
import sampleProposeB from "../../../fixtures/reports/sample-propose-b.json";
import { parseInspectionReport, type InspectionReport } from "@rr/shared";
import { useEffect, useMemo, useState } from "react";
import { HitlPanel } from "./components/HitlPanel";
import { Lupe } from "./components/Lupe";
import { OrangeSettingsPanel } from "./components/OrangeSettings";
import { Summary } from "./components/Summary";
import {
  HUMAN_STATUS_LABEL,
  nextHumanStatus,
  VERDICT_LABEL,
  type HumanAction,
} from "./lib/human-status";
import {
  DEFAULT_ORANGE_SETTINGS,
  loadOrangeSettings,
  ORANGE_SETTINGS_KEY,
  type OrangeSettings,
} from "./lib/orange-settings";

/** Demo batch: 2× propose_pay + 1× hold (engine truth from fixtures/reports). */
const DEMO_FIXTURES = [samplePropose, sampleProposeB, sampleHold] as const;

function loadDemoReports(): InspectionReport[] {
  return DEMO_FIXTURES.map((raw) => parseInspectionReport(raw));
}

export function App() {
  const bases = useMemo(() => loadDemoReports(), []);
  const holdId = useMemo(
    () => bases.find((r) => r.verdict === "hold")?.id ?? bases[0]?.id ?? "",
    [bases],
  );
  const [humanById, setHumanById] = useState<
    Record<string, InspectionReport["humanStatus"]>
  >(() => Object.fromEntries(bases.map((r) => [r.id, r.humanStatus])));
  const [selectedId, setSelectedId] = useState(holdId);
  const [settings, setSettings] = useState<OrangeSettings>(DEFAULT_ORANGE_SETTINGS);
  const [settingsReady, setSettingsReady] = useState(false);

  useEffect(() => {
    setSettings(loadOrangeSettings(localStorage.getItem(ORANGE_SETTINGS_KEY)));
    setSettingsReady(true);
  }, []);
  useEffect(() => {
    if (!settingsReady) return;
    localStorage.setItem(ORANGE_SETTINGS_KEY, JSON.stringify(settings));
  }, [settings, settingsReady]);

  const reports = useMemo(
    () =>
      bases.map((base) => ({
        ...base,
        humanStatus: humanById[base.id] ?? base.humanStatus,
      })),
    [bases, humanById],
  );
  const selected =
    reports.find((r) => r.id === selectedId) ?? reports.find((r) => r.verdict === "hold") ?? reports[0];
  const selectedBase =
    bases.find((r) => r.id === selected?.id) ?? bases.find((r) => r.verdict === "hold") ?? bases[0];

  function decide(action: HumanAction) {
    if (!selected) return;
    setHumanById((prev) => ({
      ...prev,
      [selected.id]: nextHumanStatus(action),
    }));
  }

  return (
    <div className="app">
      <header className="brand">
        <p className="brand-name">Rechnung-Röntgen</p>
        <p className="tagline">Fassungen vergleichen. Mensch entscheidet.</p>
      </header>
      <Summary reports={reports} settings={settings} />
      <OrangeSettingsPanel value={settings} onChange={setSettings} />
      <nav className="report-picker" aria-label="Berichte">
        <p className="report-picker-label">Berichte (Demo-Fixtures)</p>
        <ul>
          {reports.map((report) => {
            const active = report.id === selected?.id;
            return (
              <li key={report.id}>
                <button
                  type="button"
                  className={active ? "report-pick active" : "report-pick"}
                  data-testid={`pick-${report.id}`}
                  aria-pressed={active}
                  onClick={() => setSelectedId(report.id)}
                >
                  <span className={`verdict-chip ${report.verdict}`}>
                    {VERDICT_LABEL[report.verdict]}
                  </span>
                  <span className="report-file">
                    {report.layers.visual?.invoiceNumber ?? report.sourceFile}
                  </span>
                  <span className="report-human">
                    {HUMAN_STATUS_LABEL[report.humanStatus]}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
      {selected && selectedBase ? (
        <main className="layout">
          <Lupe report={selectedBase} />
          <HitlPanel report={selected} settings={settings} onDecide={decide} />
        </main>
      ) : null}
    </div>
  );
}
