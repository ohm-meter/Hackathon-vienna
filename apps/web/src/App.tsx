import { useEffect, useMemo, useRef, useState } from "react";
import { DropToInbox } from "./components/DropToInbox";
import { Workbench } from "./components/Workbench";
import {
  applyDecisions,
  DECISIONS_KEY,
  decisionsCsv,
  identityKey,
  loadDecisions,
  recordDecision,
  type DecisionStore,
} from "./lib/decisions";
import { nextHumanStatus, type HumanAction } from "./lib/human-status";
import {
  DEFAULT_ORANGE_SETTINGS,
  loadOrangeSettings,
  ORANGE_SETTINGS_KEY,
  type OrangeSettings,
} from "./lib/orange-settings";
import { keepSelection, nextLoadState, POLL_MS, type LoadState } from "./lib/live-refresh";
import { fetchLiveOutbox, outboxFailMessage } from "./lib/outbox-reports";
import { shortcutFor, stepSelection } from "./lib/shortcuts";

export function App() {
  const [load, setLoad] = useState<LoadState>({ status: "loading" });
  // RR-15: decisions persist in localStorage, keyed by file + content.
  const [decisions, setDecisions] = useState<DecisionStore>(() =>
    loadDecisions(localStorage.getItem(DECISIONS_KEY)),
  );
  // Selection is tracked by invoice identity (file + content), not report id.
  const [selectedKey, setSelectedKey] = useState("");
  // True when a new run moved the selection on its own: p/h then wait for
  // the reviewer to pick an invoice, so a key press never hits a surprise.
  const [autoSelected, setAutoSelected] = useState(false);
  const [settings, setSettings] = useState<OrangeSettings>(DEFAULT_ORANGE_SETTINGS);
  const [settingsReady, setSettingsReady] = useState(false);

  // RR-14: poll the outbox; a new complete run replaces the desk, a run in
  // progress keeps the last complete one (see lib/live-refresh.ts).
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      const result = await fetchLiveOutbox();
      if (cancelled) return;
      setLoad((prev) => nextLoadState(prev, result));
      timer = setTimeout(() => void poll(), POLL_MS);
    };
    void poll();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, []);

  // New run: keep the selection if that invoice is still there.
  const runKey = load.status === "ready" ? load.summary.generatedAt : load.status;
  useEffect(() => {
    if (load.status !== "ready") {
      setSelectedKey("");
      return;
    }
    const { key, kept } = keepSelection(selectedKey, load.bases, identityKey);
    setSelectedKey(key);
    // First load is not a surprise; a moved selection in a later run is.
    setAutoSelected(selectedKey !== "" && !kept);
  }, [runKey]);

  useEffect(() => {
    localStorage.setItem(DECISIONS_KEY, JSON.stringify(decisions));
  }, [decisions]);

  useEffect(() => {
    setSettings(loadOrangeSettings(localStorage.getItem(ORANGE_SETTINGS_KEY)));
    setSettingsReady(true);
  }, []);
  useEffect(() => {
    if (!settingsReady) return;
    localStorage.setItem(ORANGE_SETTINGS_KEY, JSON.stringify(settings));
  }, [settings, settingsReady]);

  const bases = load.status === "ready" ? load.bases : [];
  const reports = useMemo(() => applyDecisions(bases, decisions), [bases, decisions]);
  const selected = reports.find((r) => identityKey(r) === selectedKey);
  const selectedBase = bases.find((r) => identityKey(r) === selectedKey);
  const selectInvoice = (id: string) => {
    const r = bases.find((b) => b.id === id);
    if (!r) return;
    setSelectedKey(identityKey(r));
    setAutoSelected(false);
  };

  function decide(action: HumanAction) {
    if (!selectedBase) return;
    const base = selectedBase;
    setDecisions((prev) => recordDecision(prev, base, nextHumanStatus(action), new Date()));
  }

  // RR-18: j/k/p/h on the review desk.
  const decideRef = useRef(decide);
  decideRef.current = decide;
  const autoSelectedRef = useRef(autoSelected);
  autoSelectedRef.current = autoSelected;
  const keys = useMemo(() => bases.map(identityKey), [bases]);
  useEffect(() => {
    const ids = keys;
    const onKey = (e: KeyboardEvent) => {
      const action = shortcutFor({
        key: e.key,
        altKey: e.altKey,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        repeat: e.repeat,
        target: e.target as HTMLElement | null,
      });
      if (!action || ids.length === 0) return;
      e.preventDefault();
      if (action === "next" || action === "prev") {
        setSelectedKey((cur) => stepSelection(ids, cur, action === "next" ? 1 : -1));
        setAutoSelected(false);
      } else if (!autoSelectedRef.current) {
        decideRef.current(action);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keys]);

  function exportDecisions() {
    const csv = decisionsCsv(bases, decisions);
    const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `entscheidungen-${new Date().toISOString().slice(0, 19).replace(/:/g, "-")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const meta =
    load.status === "ready"
      ? `Live-Outbox · ${load.summary.processed} Dateien · ${new Date(load.summary.generatedAt).toLocaleString("de-AT")}${load.refreshing ? " · neuer Lauf läuft …" : ""}${autoSelected ? " · Auswahl neu – Rechnung anklicken, dann p/h" : ""}`
      : undefined;

  const notice =
    load.status === "loading" ? (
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
    <DropToInbox />
    <Workbench
      reports={reports}
      selected={selected}
      selectedBase={selectedBase}
      settings={settings}
      onSelect={selectInvoice}
      onDecide={decide}
      onSettings={setSettings}
      onExport={exportDecisions}
      queueLabel="Berichte (outbox/reports)"
      meta={meta}
      notice={notice}
    />
    </>
  );
}
