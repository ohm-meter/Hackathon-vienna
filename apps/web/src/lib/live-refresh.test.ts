import sampleHold from "../../../../fixtures/reports/sample-hold.json";
import samplePropose from "../../../../fixtures/reports/sample-propose.json";
import { parseInspectionReport } from "@rr/shared";
import { describe, expect, it } from "vitest";
import { identityKey } from "./decisions";
import {
  keepSelection,
  MAX_TRANSIENT_POLLS,
  nextLoadState,
  type LoadState,
} from "./live-refresh";
import type { OutboxSummary } from "./outbox-reports";

const hold = parseInspectionReport(sampleHold);
const propose = parseInspectionReport(samplePropose);
const summary = (generatedAt: string): OutboxSummary => ({
  processed: 2, propose_pay: 1, hold: 1, unverifiable: 0, awaiting_human: 2, generatedAt,
});
const ok = (at: string) => ({ ok: true as const, summary: summary(at), reports: [propose, hold] });
const ready = nextLoadState({ status: "loading" }, ok("t1"));

describe("nextLoadState", () => {
  it("loads the first complete run", () => {
    expect(ready).toMatchObject({ status: "ready", refreshing: false });
  });

  it("keeps the same object when the run did not change", () => {
    expect(nextLoadState(ready, ok("t1"))).toBe(ready);
  });

  it("replaces the desk when a new run is complete", () => {
    const next = nextLoadState(ready, ok("t2"));
    expect(next).not.toBe(ready);
    expect(next).toMatchObject({ status: "ready", summary: { generatedAt: "t2" } });
  });

  it.each(["missing_summary", "incomplete_outbox", "fetch_failed"] as const)(
    "keeps the last good run during a run (%s)",
    (reason) => {
      const mid = nextLoadState(ready, { ok: false, reason });
      expect(mid).toMatchObject({ status: "ready", refreshing: true });
      expect((mid as Extract<LoadState, { status: "ready" }>).bases).toHaveLength(2);
      // the finished run then replaces it, even with the same generatedAt
      expect(nextLoadState(mid, ok("t1"))).toMatchObject({ refreshing: false });
    },
  );

  it.each(["no_reports", "invalid_summary", "invalid_reports"] as const)(
    "a finished bad run replaces the desk (%s) — no stale OK",
    (reason) => {
      expect(nextLoadState(ready, { ok: false, reason })).toMatchObject({ status: "empty" });
    },
  );

  it("drops the last good run when the outbox stays incomplete (no stale green desk)", () => {
    let state: LoadState = ready;
    for (let i = 1; i < MAX_TRANSIENT_POLLS; i++) {
      state = nextLoadState(state, { ok: false, reason: "incomplete_outbox" });
      expect(state.status).toBe("ready");
    }
    state = nextLoadState(state, { ok: false, reason: "incomplete_outbox" });
    expect(state).toMatchObject({ status: "empty", fail: { reason: "incomplete_outbox" } });
  });

  it("shows a failure when nothing good was ever loaded", () => {
    expect(nextLoadState({ status: "loading" }, { ok: false, reason: "missing_summary" }))
      .toMatchObject({ status: "empty" });
  });
});

describe("keepSelection", () => {
  it("keeps the selected invoice when the same file with the same content is still there", () => {
    expect(keepSelection(identityKey(propose), [propose, hold], identityKey))
      .toEqual({ key: identityKey(propose), kept: true });
  });

  it("does not follow a report id that moved to another file", () => {
    // same id, different file and content: must not stay selected
    const other = { ...hold, id: propose.id, sourceFile: "inbox/invoice 1.pdf" };
    const r = keepSelection(identityKey(propose), [other], identityKey);
    expect(r.kept).toBe(false);
  });

  it("falls back to a hold, then the first report, then nothing", () => {
    expect(keepSelection("gone", [propose, hold], identityKey)).toEqual({
      key: identityKey(hold), kept: false,
    });
    expect(keepSelection("gone", [propose], identityKey).key).toBe(identityKey(propose));
    expect(keepSelection("gone", [], identityKey)).toEqual({ key: "", kept: false });
  });
});
