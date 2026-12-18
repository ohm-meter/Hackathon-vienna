import sampleHold from "../../../fixtures/reports/sample-hold.json";
import { parseInspectionReport, type InspectionReport } from "@rr/shared";
import { useMemo, useState } from "react";

export function App() {
  const report = useMemo(
    () => parseInspectionReport(sampleHold),
    [],
  );
  const [humanStatus, setHumanStatus] =
    useState<InspectionReport["humanStatus"]>(report.humanStatus);

  return (
    <div className="app">
      <header className="brand">
        <p className="brand-name">Rechnung-Röntgen</p>
        <p className="tagline">Fassungen vergleichen. Mensch entscheidet.</p>
      </header>

      <main className="layout">
        <section className="lupe" aria-label="Lupe">
          <div className="lupe-glass">
            <p className="layer-label">Sichtbar (Text)</p>
            <p className="iban visual">{report.layers.visual?.iban ?? "—"}</p>
            <p className="layer-label">Maschine (XML)</p>
            <p className="iban xml">{report.layers.xml?.iban ?? "—"}</p>
          </div>
          <p className="hint">Lupe-PDF-Render folgt (Oliver). Fixture aktiv.</p>
        </section>

        <aside className="panel">
          <h1>Prüfung</h1>
          <p className={`verdict ${report.verdict}`}>{report.verdict}</p>
          <p className="status">Status: {humanStatus}</p>
          <ul>
            {report.checks.map((c) => (
              <li key={c.id}>
                <strong>{c.id}</strong>: {c.status}
                <br />
                <span className="evidence">{c.evidence}</span>
              </li>
            ))}
          </ul>
          <div className="hitl">
            <button
              type="button"
              onClick={() => setHumanStatus("proposed")}
            >
              Zur Zahlung vorschlagen
            </button>
            <button type="button" onClick={() => setHumanStatus("held")}>
              Anhalten / Entwurf behalten
            </button>
          </div>
          <p className="disclaimer">
            Kein Versand, keine Zahlung — nur Vorschlag.
          </p>
          {report.draftSupplierMessage ? (
            <pre className="draft">{report.draftSupplierMessage}</pre>
          ) : null}
        </aside>
      </main>
    </div>
  );
}
