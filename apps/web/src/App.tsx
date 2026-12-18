import { type InspectionReport } from "@rr/shared";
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
import {
  fetchCheckedHistory,
  fetchLiveOutbox,
  outboxFailMessage,
  sameHistoryList,
  sameOutboxBatch,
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
  const [popupOpen, setPopupOpen] = useState(false);
  const [historyBases, setHistoryBases] = useState<InspectionReport[]>([]);

  useEffect(() => {
    let cancelled = false;
    let ticket = 0;
    let seen: { generatedAt: string; reportIds: string[] } | null = null;
    let primed = false;

    const pull = () => {
      const mine = ++ticket;
      void fetchCheckedHistory().then((checked) => {
        if (cancelled || mine !== ticket) return;
        // Keep prior report object identity when the list is unchanged —
        // otherwise Lupe's [report] effect remounts the PDF every poll tick.
        setHistoryBases((prev) => (sameHistoryList(prev, checked) ? prev : checked));
        setHumanById((prev) => {
          let changed = false;
          const next = { ...prev };
          for (const report of checked) {
            if (!next[report.id]) {
              next[report.id] = report.humanStatus;
              changed = true;
            }
          }
          return changed ? next : prev;
        });
      });
      void fetchLiveOutbox().then((result) => {
        if (cancelled || mine !== ticket) return;
        if (!result.ok) {
          // A run in progress deletes the previous summary first. Keep the
          // desk until the new summary.json is complete.
          setLoad((prev) => (prev.status === "ready" ? prev : { status: "empty", fail: result }));
          primed = true;
          return;
        }
        const next = {
          generatedAt: result.summary.generatedAt,
          reportIds: result.reports.map((report) => report.id),
        };
        if (sameOutboxBatch(seen, next)) {
          primed = true;
          return;
        }
        const announce = primed;
        primed = true;
        seen = next;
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
        if (announce) setPopupOpen(true);
      });
    };

    pull();
    const timer = window.setInterval(pull, 1000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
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
  const liveReports = useMemo(
    () =>
      bases.map((base) => ({
        ...base,
        humanStatus: humanById[base.id] ?? base.humanStatus,
      })),
    [bases, humanById],
  );
  const history = useMemo(
    () =>
      historyBases.map((base) => ({
        ...base,
        humanStatus: humanById[base.id] ?? base.humanStatus,
      })),
    [historyBases, humanById],
  );
  const reports = history.length > 0 ? history : liveReports;
  const selected =
    reports.find((r) => r.id === selectedId) ??
    reports.find((r) => r.verdict === "hold") ??
    reports[0];
  const selectedBase =
    historyBases.find((r) => r.id === selected?.id) ??
    bases.find((r) => r.id === selected?.id) ??
    historyBases[0] ??
    bases[0];

  function decide(action: HumanAction) {
    if (!selected) return;
    if (action === "propose" && !canPropose(ampelTone(selected, settings))) return;
    setHumanById((prev) => ({
      ...prev,
      [selected.id]: nextHumanStatus(action),
    }));
  }

  const meta =
    history.length > 0
      ? `Geprüft · ${history.length} ${history.length === 1 ? "Rechnung" : "Rechnungen"}`
      : load.status === "ready"
        ? `Live-Outbox · ${load.summary.processed} Dateien · ${new Date(load.summary.generatedAt).toLocaleString("de-AT")}`
        : undefined;

  const notice =
    history.length > 0 ? null : load.status === "loading" ? (
      <section className="outbox-state" data-testid="outbox-loading" aria-busy="true">
        <h2>Live-Outbox</h2>
        <p>Lade Berichte aus outbox/reports …</p>
      </section>
    ) : load.status === "empty" ? (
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
    ) : null;

  return (
    <>
      {popupOpen && settingsReady && liveReports.length > 0 ? (
        <CheckPopup
          reports={liveReports}
          settings={settings}
          onClose={() => setPopupOpen(false)}
        />
      ) : null}
      <Workbench
      reports={reports}
      selected={selected}
      selectedBase={selectedBase}
      settings={settings}
      onSelect={setSelectedId}
      onDecide={decide}
      onSettings={setSettings}
      queueLabel="Geprüft"
      meta={meta}
      notice={notice}
    />
    </>
  );
}
