import sampleHold from "../../../../fixtures/reports/sample-hold.json";
import samplePropose from "../../../../fixtures/reports/sample-propose.json";
import sampleProposeB from "../../../../fixtures/reports/sample-propose-b.json";
import { describe, expect, it, vi } from "vitest";
import {
  buildOutboxPayload,
  fetchLiveOutbox,
  outboxFailMessage,
  parseOutboxSummary,
  parseCheckedHistory,
  sameHistoryList,
  sameOutboxBatch,
} from "./outbox-reports";
import { summarize } from "./human-status";

const liveSummary = {
  processed: 3,
  propose_pay: 2,
  hold: 1,
  unverifiable: 0,
  awaiting_human: 3,
  generatedAt: "2026-12-18T13:00:00.000Z",
};

describe("parseOutboxSummary", () => {
  it("accepts the engine summary shape", () => {
    expect(parseOutboxSummary(liveSummary)).toEqual(liveSummary);
  });

  it("rejects a fake success object", () => {
    expect(parseOutboxSummary({ propose_pay: 2, hold: 1 })).toBeNull();
  });
});

describe("buildOutboxPayload", () => {
  it("loads 2 propose_pay + 1 hold from outbox-shaped JSON", () => {
    const result = buildOutboxPayload({
      summaryRaw: liveSummary,
      reportRaws: [samplePropose, sampleProposeB, sampleHold],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const counts = summarize(result.reports);
    expect(counts.propose_pay).toBe(2);
    expect(counts.hold).toBe(1);
    const hold = result.reports.find((r) => r.verdict === "hold");
    expect(hold?.layers.visual?.iban).toBe("DE89370400440532013000");
    expect(hold?.layers.xml?.iban).toBe("DE12500105170648489890");
  });

  it("does not look like a passed inspection without summary", () => {
    const result = buildOutboxPayload({
      summaryRaw: null,
      reportRaws: [samplePropose],
    });
    expect(result).toEqual({ ok: false, reason: "missing_summary" });
    if (result.ok) return;
    expect(outboxFailMessage(result)).toMatch(/summary\.json fehlt/);
  });

  it("does not look like a passed inspection without reports", () => {
    const result = buildOutboxPayload({
      summaryRaw: { ...liveSummary, processed: 0, propose_pay: 0, hold: 0, awaiting_human: 0 },
      reportRaws: [],
    });
    expect(result).toEqual({ ok: false, reason: "no_reports" });
  });

  it("rejects a partial outbox when one rep-*.json is invalid", () => {
    const result = buildOutboxPayload({
      summaryRaw: liveSummary,
      reportRaws: [samplePropose, sampleProposeB, { id: "broken" }],
    });
    expect(result).toEqual({ ok: false, reason: "invalid_reports" });
  });

  it("rejects when surviving reports disagree with summary.processed", () => {
    const result = buildOutboxPayload({
      summaryRaw: liveSummary,
      // Missing hold: overview would show 2 propose_pay / 0 hold while header says 3.
      reportRaws: [samplePropose, sampleProposeB],
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe("incomplete_outbox");
    expect(outboxFailMessage(result)).toMatch(/stimmen nicht überein/);
  });
});

describe("sameOutboxBatch", () => {
  it("treats a new generatedAt as a new run", () => {
    const previous = { generatedAt: "2026-12-18T13:00:00.000Z", reportIds: ["rep-a"] };
    expect(sameOutboxBatch(null, previous)).toBe(false);
    expect(sameOutboxBatch(previous, previous)).toBe(true);
    expect(
      sameOutboxBatch(previous, {
        generatedAt: "2026-12-18T13:01:00.000Z",
        reportIds: ["rep-a"],
      }),
    ).toBe(false);
  });
});

describe("sameHistoryList", () => {
  it("keeps identity when id and createdAt match in order", () => {
    const [a, b] = parseCheckedHistory([sampleHold, samplePropose]);
    expect(sameHistoryList([a, b], [a, b])).toBe(true);
    expect(sameHistoryList([a], [a, b])).toBe(false);
    expect(
      sameHistoryList([a], [{ ...a, createdAt: "2099-01-01T00:00:00.000Z" }]),
    ).toBe(false);
  });
});

describe("parseCheckedHistory", () => {
  it("keeps valid reports and skips one broken file", () => {
    const reports = parseCheckedHistory([sampleHold, { id: "broken" }, samplePropose]);
    expect(reports.map((report) => report.id)).toEqual([
      "rep-sample-hold-001",
      "rep-sample-propose-001",
    ]);
  });
});

describe("fetchLiveOutbox", () => {
  it("maps HTTP failures to fetch_failed without inventing reports", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      json: async () => ({ ok: false, reason: "missing_summary" }),
    });
    const result = await fetchLiveOutbox(fetchImpl);
    expect(result).toEqual({ ok: false, reason: "missing_summary" });
  });

  it("re-validates a 200 payload in the client", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        summary: liveSummary,
        reports: [samplePropose, sampleProposeB, sampleHold],
      }),
    });
    const result = await fetchLiveOutbox(fetchImpl);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(summarize(result.reports)).toMatchObject({
      propose_pay: 2,
      hold: 1,
    });
  });

  it("calls globalThis.fetch without requiring a bound this", async () => {
    const payload = {
      summary: liveSummary,
      reports: [samplePropose, sampleProposeB, sampleHold],
    };
    // Mimic browser fetch: unbound call throws (Illegal invocation).
    function windowFetch(this: unknown, _input: RequestInfo | URL) {
      if (this == null) {
        throw new TypeError("Failed to execute 'fetch': Illegal invocation");
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => payload,
      });
    }
    const previous = globalThis.fetch;
    // @ts-expect-error test double with a subset of Response
    globalThis.fetch = windowFetch;
    try {
      // Default path must not pass unbound fetch as a free function.
      const result = await fetchLiveOutbox();
      expect(result.ok).toBe(true);
    } finally {
      globalThis.fetch = previous;
    }
  });
});
