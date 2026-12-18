import sampleHold from "../../../fixtures/reports/sample-hold.json";
import { parseInspectionReport, type InspectionReport } from "@rr/shared";
import { useEffect, useMemo, useState } from "react";
import { HitlPanel } from "./components/HitlPanel";
import { Lupe } from "./components/Lupe";
import { OrangeSettingsPanel } from "./components/OrangeSettings";
import { Summary } from "./components/Summary";
import { nextHumanStatus, type HumanAction } from "./lib/human-status";
import {
  DEFAULT_ORANGE_SETTINGS,
  loadOrangeSettings,
  ORANGE_SETTINGS_KEY,
  type OrangeSettings,
} from "./lib/orange-settings";

export function App() {
  const base = useMemo(() => parseInspectionReport(sampleHold), []);
  const [humanStatus, setHumanStatus] = useState<InspectionReport["humanStatus"]>(
    base.humanStatus,
  );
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
  const report = useMemo(
    () => ({ ...base, humanStatus }),
    [base, humanStatus],
  );

  function decide(action: HumanAction) {
    setHumanStatus(nextHumanStatus(action));
  }

  return (
    <div className="app">
      <header className="brand">
        <p className="brand-name">Rechnung-Röntgen</p>
        <p className="tagline">Fassungen vergleichen. Mensch entscheidet.</p>
      </header>
      <Summary reports={[report]} settings={settings} />
      <OrangeSettingsPanel value={settings} onChange={setSettings} />
      <main className="layout">
        <Lupe report={base} />
        <HitlPanel report={report} settings={settings} onDecide={decide} />
      </main>
    </div>
  );
}
