import { type InspectionReport } from "@rr/shared";
import { useEffect, useMemo, useState } from "react";
import { Workbench } from "./components/Workbench";
import { nextHumanStatus, type HumanAction } from "./lib/human-status";
import {
  DEFAULT_ORANGE_SETTINGS,
  loadOrangeSettings,
  ORANGE_SETTINGS_KEY,
  type OrangeSettings,
} from "./lib/orange-settings";
import {
  fetchLiveOutbox,
  outboxFailMessage,
  type OutboxLoadFail,
  type OutboxSummary,
} from "./lib/outbox-reports";

type LoadState =
  | { status: "loading" }
  | { status: "ready"; bases: InspectionReport[]; summary: OutboxSummary }
  | { status: "empty"; fail: OutboxLoadFail };

export function App() {
  const [load, setLoad] = useState<LoadState>({ status: "loading" });
  const [humanById, setHumanById] = useState<
    Record<string, InspectionReport["humanStatus"]>
  >({});
  const [selectedId, setSelectedId] = useState("");
  const [settings, setSettings] = useState<OrangeSettings>(DEFAULT_ORANGE_SETTINGS);
  const [settingsReady, setSettingsReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetchLiveOutbox().then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        setLoad({ status: "empty", fail: result });
        setHumanById({});
        setSelectedId("");
        return;
      }
      const holdId =
        result.reports.find((r) => r.verdict === "hold")?.id ??
        result.reports[0]?.id ??
        "";
      setHumanById(
        Object.fromEntries(result.reports.map((r) => [r.id, r.humanStatus])),
      );
      setSelectedId(holdId);
      setLoad({
        status: "ready",
        bases: result.reports,
        summary: result.summary,
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setSettings(loadOrangeSettings(localStorage.getItem(ORANGE_SETTINGS_KEY)));
    setSettingsReady(true);
  }, []);
  useEffect(() => {
    if (!settingsReady) return;
    localStorage.setItem(ORANGE_SETTINGS_KEY, JSON.stringify(settings));
  }, [settings, settingsReady]);

  const bases = load.status === "ready" ? load.bases : [];
  const reports = useMemo(
    () =>
      bases.map((base) => ({
        ...base,
        humanStatus: humanById[base.id] ?? base.humanStatus,
      })),
    [bases, humanById],
  );
  const selected =
    reports.find((r) => r.id === selectedId) ??
    reports.find((r) => r.verdict === "hold") ??
    reports[0];
  const selectedBase =
    bases.find((r) => r.id === selected?.id) ??
    bases.find((r) => r.verdict === "hold") ??
    bases[0];

  function decide(action: HumanAction) {
    if (!selected) return;
    setHumanById((prev) => ({
      ...prev,
      [selected.id]: nextHumanStatus(action),
    }));
  }

  return (
<<<<<<< HEAD
    <Workbench
      reports={reports}
      selected={selected}
      selectedBase={selectedBase}
      settings={settings}
      onSelect={setSelectedId}
      onDecide={decide}
      onSettings={setSettings}
    />
=======
    <div className="app">
      <header className="brand">
        <p className="brand-name">Rechnung-Röntgen</p>
        <p className="tagline">Fassungen vergleichen. Mensch entscheidet.</p>
      </header>

      {load.status === "loading" ? (
        <section className="outbox-state" data-testid="outbox-loading" aria-busy="true">
          <h2>Live-Outbox</h2>
          <p>Lade Berichte aus outbox/reports …</p>
        </section>
      ) : null}

      {load.status === "empty" ? (
        <section
          className="outbox-state outbox-empty"
          data-testid="outbox-empty"
          data-reason={load.fail.reason}
        >
          <h2>Kein gültiger Lauf</h2>
          <p>{outboxFailMessage(load.fail)}</p>
          <p className="hint">
            Vorbereitung:{" "}
            <code>rm -f inbox/*.pdf && cp fixtures/invoices/*.pdf inbox/ && pnpm agent:run</code>
          </p>
          <p className="disclaimer">
            Ohne Outbox-Berichte keine bestandene Prüfung — kein Fake-OK.
          </p>
        </section>
      ) : null}

      {load.status === "ready" ? (
        <>
          <p className="outbox-meta" data-testid="outbox-meta">
            Live-Outbox · {load.summary.processed} Dateien ·{" "}
            {new Date(load.summary.generatedAt).toLocaleString("de-AT")}
          </p>
          <Summary reports={reports} settings={settings} />
          <OrangeSettingsPanel value={settings} onChange={setSettings} />
          <nav className="report-picker" aria-label="Berichte">
            <p className="report-picker-label">Berichte (outbox/reports)</p>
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
        </>
      ) : null}
    </div>
>>>>>>> e78a8e6 (RR-9: load InspectionReports from outbox/reports in the web UI.)
  );
}
