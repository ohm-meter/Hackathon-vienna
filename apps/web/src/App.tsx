import sampleHold from "../../../fixtures/reports/sample-hold.json";
import samplePropose from "../../../fixtures/reports/sample-propose.json";
import sampleProposeB from "../../../fixtures/reports/sample-propose-b.json";
import { parseInspectionReport, type InspectionReport } from "@rr/shared";
import { useEffect, useMemo, useState } from "react";
import { CheckPopup } from "./components/CheckPopup";
import { Workbench } from "./components/Workbench";
import { ampelTone, canPropose, nextHumanStatus, type HumanAction } from "./lib/human-status";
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
  const [popupOpen, setPopupOpen] = useState(true);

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
    if (action === "propose" && !canPropose(ampelTone(selected, settings))) return;
    setHumanById((prev) => ({
      ...prev,
      [selected.id]: nextHumanStatus(action),
    }));
  }

  return (
    <>
      <Workbench
        reports={reports}
        selected={selected}
        selectedBase={selectedBase}
        settings={settings}
        onSelect={setSelectedId}
        onDecide={decide}
        onSettings={setSettings}
      />
      {popupOpen && settingsReady && selected ? (
        <CheckPopup report={selected} settings={settings} onClose={() => setPopupOpen(false)} />
      ) : null}
    </>
  );
}
