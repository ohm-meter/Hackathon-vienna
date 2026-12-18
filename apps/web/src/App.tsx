import sampleHold from "../../../fixtures/reports/sample-hold.json";
import { parseInspectionReport, type InspectionReport } from "@rr/shared";
import { useMemo, useState } from "react";
import { HitlPanel } from "./components/HitlPanel";
import { Lupe } from "./components/Lupe";
import { Summary } from "./components/Summary";
import { nextHumanStatus, type HumanAction } from "./lib/human-status";

export function App() {
  const base = useMemo(() => parseInspectionReport(sampleHold), []);
  const [humanStatus, setHumanStatus] = useState<InspectionReport["humanStatus"]>(
    base.humanStatus,
  );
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
      <Summary reports={[report]} />
      <main className="layout">
        <Lupe report={base} />
        <HitlPanel report={report} onDecide={decide} />
      </main>
    </div>
  );
}
