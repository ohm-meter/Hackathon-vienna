import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  ciiInvoiceXml,
  makeInvoicePdf,
  visibleLines,
} from "@rr/engine/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProcessResult } from "./orchestrator.js";

// Wrap the real processInbox to count runs and detect overlap.
const stats = vi.hoisted(() => ({ active: 0, maxActive: 0, runs: 0 }));
vi.mock("./orchestrator.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("./orchestrator.js")>();
  return {
    ...real,
    processInbox: async (...args: Parameters<typeof real.processInbox>) => {
      stats.active++;
      stats.runs++;
      stats.maxActive = Math.max(stats.maxActive, stats.active);
      try {
        const result = await real.processInbox(...args);
        // Stay "in flight" so a drop during the run can require a follow-up.
        await new Promise((r) => setTimeout(r, 60));
        return result;
      } finally {
        stats.active--;
      }
    },
  };
});

const { watchInbox } = await import("./watch.js");

const KNOWN = "DE89370400440532013000";
const repoVendors = join(__dirname, "../../../fixtures/vendors.json");
const pdf = () =>
  makeInvoicePdf({
    lines: visibleLines({ iban: KNOWN }),
    xml: ciiInvoiceXml({ payeeIbans: [KNOWN] }),
  });

let root: string;
let results: ProcessResult[];
let watcher: ReturnType<typeof watchInbox> | undefined;

beforeEach(async () => {
  Object.assign(stats, { active: 0, maxActive: 0, runs: 0 });
  results = [];
  root = await mkdtemp(join(tmpdir(), "rr-watch-"));
  await mkdir(join(root, "inbox"));
  await mkdir(join(root, "fixtures"));
  await writeFile(join(root, "fixtures/vendors.json"), await readFile(repoVendors));
});
afterEach(async () => {
  await watcher?.stop();
  watcher = undefined;
  await rm(root, { recursive: true, force: true });
});

const start = () => {
  watcher = watchInbox({
    root,
    debounceMs: 40,
    onRun: (r) => results.push(r),
    onError: (e) => {
      throw e;
    },
  });
  return watcher;
};
/** fs events arrive asynchronously: give them time, then wait for quiet. */
const settle = async () => {
  await new Promise((r) => setTimeout(r, 150));
  await watcher!.idle();
};
const last = () => results.at(-1)!.summary;
const reportFiles = async () =>
  (await readdir(join(root, "outbox/reports"))).filter((n) => n.startsWith("rep-"));

describe("watchInbox", () => {
  it("runs once at start, then files each new PDF on its own", async () => {
    await writeFile(join(root, "inbox/a.pdf"), await pdf());
    start();
    await settle();
    expect(last().processed).toBe(1);
    expect(await readdir(join(root, "ablage"))).toEqual(["a.pdf"]);

    await writeFile(join(root, "inbox/b.pdf"), await pdf());
    await settle();
    expect(last().processed).toBe(1);
    expect((await readdir(join(root, "ablage"))).sort()).toEqual(["a.pdf", "b.pdf"]);
    expect(await reportFiles()).toEqual(["rep-b.json"]);
  });

  it("coalesces a burst of drops and never overlaps runs", async () => {
    start();
    await settle();
    const before = stats.runs;

    const bytes = await pdf();
    for (let i = 0; i < 6; i++) {
      await writeFile(join(root, `inbox/burst-${i}.pdf`), bytes);
    }
    await settle();

    expect(last().processed).toBe(6);
    expect(stats.maxActive).toBe(1);
    // 6 files, many fs events → at most a couple of runs, not one per event.
    expect(stats.runs - before).toBeLessThanOrEqual(2);
  });

  it("a change during a run triggers exactly one follow-up run", async () => {
    start();
    await new Promise((r) => setTimeout(r, 10)); // initial run is in flight
    await writeFile(join(root, "inbox/during.pdf"), await pdf());
    await settle();

    expect(stats.maxActive).toBe(1);
    expect(stats.runs).toBe(2);
    expect(last().processed).toBe(1);
  });

  it("ignores non-PDF files", async () => {
    start();
    await settle();
    const before = stats.runs;
    await writeFile(join(root, "inbox/notes.txt"), "x");
    await settle();
    expect(stats.runs).toBe(before);
  });

  it("stop() waits for the running run and then stops watching", async () => {
    start();
    await watcher!.stop();
    const runs = stats.runs;
    await writeFile(join(root, "inbox/late.pdf"), await pdf());
    await new Promise((r) => setTimeout(r, 150));
    expect(stats.runs).toBe(runs);
    expect(stats.active).toBe(0);
  });
});
