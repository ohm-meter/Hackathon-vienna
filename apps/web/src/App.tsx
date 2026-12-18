import { useEffect, useMemo, useRef, useState } from "react";
import { AuditView } from "./components/AuditView";
import { CheckPopup } from "./components/CheckPopup";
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
import { ampelTone, canPropose, nextHumanStatus, type HumanAction } from "./lib/human-status";
import { keepSelection, nextLoadState, type LoadState } from "./lib/live-refresh";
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
} from "./lib/outbox-reports";
import { shortcutFor, stepSelection } from "./lib/shortcuts";
import { cleanReviewer, logDecision, logExport, REVIEWER_KEY } from "./lib/audit-client";
import type { InspectionReport } from "@rr/shared";

function auditFailureText(reason: string): string {
  switch (reason) {
    case "red_cannot_be_proposed":
      return "Rot kann nicht vorgeschlagen werden – nicht gespeichert";
    case "stale_report":
      return "Bericht wurde inzwischen geändert – Seite neu laden, nicht gespeichert";
    default:
      return `Entscheidung nicht gespeichert: Audit-Log nicht erreichbar (${reason})`;
  }
}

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
  const selectedKeyRef = useRef(selectedKey);
  selectedKeyRef.current = selectedKey;
  const [settings, setSettings] = useState<OrangeSettings>(DEFAULT_ORANGE_SETTINGS);
  const [settingsReady, setSettingsReady] = useState(false);
  const [popupOpen, setPopupOpen] = useState(false);
  const [historyBases, setHistoryBases] = useState<InspectionReport[]>([]);
  // RR-20: reviewer name (self-declared, no login) and audit write status.
  const [reviewer, setReviewer] = useState(() =>
    cleanReviewer(localStorage.getItem(REVIEWER_KEY) ?? ""),
  );
  // Last audit problem, kept until the next successful audit write.
  const [auditError, setAuditError] = useState<string | null>(null);
  const [decisionPending, setDecisionPending] = useState(false);
  const pendingRef = useRef(false);
  const [view, setView] = useState<"desk" | "audit">("desk");
  useEffect(() => {
    localStorage.setItem(REVIEWER_KEY, reviewer);
  }, [reviewer]);

  // Polling: one request per endpoint at a time, the next one a second after
  // the last finished, each with a timeout that counts as a failed poll —
  // so a slow server can never freeze the desk on an old batch (RR-14).
  useEffect(() => {
    let cancelled = false;
    let seen: { generatedAt: string; reportIds: string[] } | null = null;
    let primed = false;
    const timers: number[] = [];
    const withTimeout: typeof fetch = (input, init) =>
      globalThis.fetch(input, { ...init, signal: AbortSignal.timeout(4000) });

    const pollHistory = async () => {
      const checked = await fetchCheckedHistory(withTimeout);
      if (cancelled) return;
      // Keep prior report object identity when the list is unchanged —
      // otherwise Lupe's [report] effect remounts the PDF every poll tick (#21).
      setHistoryBases((prev) => (sameHistoryList(prev, checked) ? prev : checked));
      timers.push(window.setTimeout(() => void pollHistory(), 1000));
    };

    const pollLive = async () => {
      const result = await fetchLiveOutbox(withTimeout);
      if (cancelled) return;
      // A run in progress keeps the last complete batch for a short while;
      // a stuck or broken run never keeps an old green desk.
      setLoad((prev) => nextLoadState(prev, result));
      if (result.ok) {
        const next = {
          generatedAt: result.summary.generatedAt,
          reportIds: result.reports.map((report) => report.id),
        };
        if (!sameOutboxBatch(seen, next)) {
          const announce = primed;
          seen = next;
          // A new batch: jump to its hold (or first) invoice.
          const target =
            result.reports.find((r) => r.verdict === "hold") ?? result.reports[0];
          if (target) {
            const key = identityKey(target);
            const prev = selectedKeyRef.current;
            if (prev !== "" && prev !== key) setAutoSelected(true);
            setSelectedKey(key);
          }
          if (announce) setPopupOpen(true);
        }
      }
      primed = true;
      timers.push(window.setTimeout(() => void pollLive(), 1000));
    };

    void pollHistory();
    void pollLive();
    return () => {
      cancelled = true;
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);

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
  const liveReports = useMemo(() => applyDecisions(bases, decisions), [bases, decisions]);
  const history = useMemo(
    () => applyDecisions(historyBases, decisions),
    [historyBases, decisions],
  );
  const shownBases = historyBases.length > 0 ? historyBases : bases;
  const reports = history.length > 0 ? history : liveReports;

  // Keep the selection valid when the list changes (identity, not id).
  const shownKeys = useMemo(() => shownBases.map(identityKey), [shownBases]);
  useEffect(() => {
    if (shownBases.length === 0) return;
    if (shownKeys.includes(selectedKey)) return;
    const { key } = keepSelection(selectedKey, shownBases, identityKey);
    if (selectedKey !== "") setAutoSelected(true);
    setSelectedKey(key);
  }, [shownKeys, shownBases, selectedKey]);

  const selected = reports.find((r) => identityKey(r) === selectedKey);
  const selectedBase = shownBases.find((r) => identityKey(r) === selectedKey);

  const selectInvoice = (id: string) => {
    const r = shownBases.find((b) => b.id === id);
    if (!r) return;
    setSelectedKey(identityKey(r));
    setAutoSelected(false);
  };

  // The current batch is broken (not just refreshing): the list may show
  // earlier checks from history, but nobody decides against them now.
  const currentRunBroken = load.status === "empty" && historyBases.length > 0;

  function decide(action: HumanAction) {
    if (!selected || !selectedBase) return;
    if (currentRunBroken || pendingRef.current) return;
    if (action === "propose" && !canPropose(ampelTone(selected, settings))) return;
    const base = selectedBase;
    const from = selected.humanStatus; // the server logs its own `from`
    const to = nextHumanStatus(action);
    // RR-20: the audit entry comes first; the decision only counts once it
    // is in the log (server checks red rule and order under its lock).
    pendingRef.current = true;
    setDecisionPending(true);
    void logDecision(base, from, to, reviewer).then((result) => {
      pendingRef.current = false;
      setDecisionPending(false);
      if (result.ok || result.reason === "no_change") {
        // no_change: the log already has this status — show it, nothing new logged.
        setDecisions((prev) => recordDecision(prev, base, to, new Date()));
        setAuditError(null);
      } else {
        setAuditError(auditFailureText(result.reason));
      }
    });
  }

  // RR-18: j/k/p/h on the review desk.
  const decideRef = useRef(decide);
  decideRef.current = decide;
  const autoSelectedRef = useRef(autoSelected);
  autoSelectedRef.current = autoSelected;
  const viewRef = useRef(view);
  viewRef.current = view;
  useEffect(() => {
    const ids = shownKeys;
    const onKey = (e: KeyboardEvent) => {
      const action = shortcutFor({
        key: e.key,
        altKey: e.altKey,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        repeat: e.repeat,
        target: e.target as HTMLElement | null,
      });
      // Keys act only on the visible desk, never from the audit view.
      if (!action || ids.length === 0 || viewRef.current !== "desk") return;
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
  }, [shownKeys]);

  function exportDecisions() {
    const csv = decisionsCsv(shownBases, decisions);
    const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `entscheidungen-${new Date().toISOString().slice(0, 19).replace(/:/g, "-")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    void logExport(shownBases.length, reviewer).then((result) => {
      if (result.ok) setAuditError(null);
      else setAuditError(`Export nicht im Audit-Log (${result.reason})`);
    });
  }

  const status =
    (load.status === "ready" && load.refreshing ? " · neuer Lauf läuft …" : "") +
    (autoSelected ? " · Auswahl neu – Rechnung anklicken, dann p/h" : "") +
    (decisionPending ? " · speichere Entscheidung …" : "") +
    (currentRunBroken && load.status === "empty"
      ? ` · ⚠ Aktueller Lauf fehlerhaft (${outboxFailMessage(load.fail)}) – Liste zeigt frühere Prüfungen, Entscheidungen gesperrt`
      : "") +
    (auditError ? ` · ⚠ ${auditError}` : "");
  const meta =
    history.length > 0
      ? `Geprüft · ${history.length} ${history.length === 1 ? "Rechnung" : "Rechnungen"}${status}`
      : load.status === "ready"
        ? `Live-Outbox · ${load.summary.processed} Dateien · ${new Date(load.summary.generatedAt).toLocaleString("de-AT")}${status}`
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
          PDF auf diese Seite ziehen (mit <code>pnpm agent:watch</code>) oder:{" "}
          <code>rm -f inbox/*.pdf && cp fixtures/invoices/*.pdf inbox/ && pnpm agent:run</code>
        </p>
        <p className="disclaimer">
          Ohne Outbox-Berichte keine bestandene Prüfung — kein Fake-OK.
        </p>
      </section>
    ) : null;

  const nav = (
    <>
      <div className="view-switch" role="tablist" aria-label="Ansicht">
        <button
          type="button"
          role="tab"
          aria-selected={view === "desk"}
          className={view === "desk" ? "active" : ""}
          data-testid="view-desk"
          onClick={() => setView("desk")}
        >
          Prüftisch
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === "audit"}
          className={view === "audit" ? "active" : ""}
          data-testid="view-audit"
          onClick={() => setView("audit")}
        >
          Audit-Log
        </button>
      </div>
      <label
        className="reviewer-field"
        title="Wer entscheidet: wird mit jeder Entscheidung und jedem Export ins Audit-Log geschrieben (kein Login, selbst eingetragen)."
      >
        Prüfer:in
        <input
          type="text"
          value={reviewer}
          maxLength={60}
          placeholder="Name"
          data-testid="reviewer"
          onChange={(e) => setReviewer(cleanReviewer(e.target.value))}
        />
      </label>
    </>
  );

  return (
    <>
      <DropToInbox />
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
        onSelect={selectInvoice}
        onDecide={decide}
        onSettings={setSettings}
        onExport={exportDecisions}
        queueLabel="Geprüft"
        meta={meta}
        notice={view === "audit" ? <AuditView /> : notice}
        nav={nav}
        reviewer={reviewer}
      />
    </>
  );
}
