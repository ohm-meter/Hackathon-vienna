/**
 * RR-12: watch mode. Re-runs processInbox whenever PDFs in inbox/ change.
 *
 * - Every run processes the WHOLE inbox and ends with summary.json, so the
 *   UI's "summary matches reports" rule always holds after a run.
 * - Bursts of file events (several files dropped, a file still being copied)
 *   are coalesced by a debounce: a run starts only after `debounceMs` of quiet.
 * - Single flight: runs never overlap. A change during a run marks the state
 *   dirty and triggers exactly one follow-up run.
 */
import { watch, type FSWatcher } from "node:fs";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { processInbox, type ProcessResult } from "./orchestrator.js";

export type WatchOptions = {
  root: string;
  /** Quiet time before a run starts. Default 500 ms. */
  debounceMs?: number;
  onRun?: (result: ProcessResult) => void;
  onError?: (err: unknown) => void;
  now?: () => Date;
};

export type InboxWatcher = {
  /** Stops watching; resolves when a run in progress has finished. */
  stop: () => Promise<void>;
  /** Resolves when no run is pending or running (for tests and the CLI). */
  idle: () => Promise<void>;
};

export function watchInbox(opts: WatchOptions): InboxWatcher {
  const debounceMs = opts.debounceMs ?? 500;
  let timer: NodeJS.Timeout | undefined;
  let running: Promise<void> | undefined;
  let dirty = false;
  let stopped = false;
  let idleWaiters: (() => void)[] = [];
  /** Names this watcher just moved out of the inbox. Their watch echo is ignored. */
  const moved = new Set<string>();
  let forgetMoved: NodeJS.Timeout | undefined;

  const settleIdle = () => {
    if (running || timer || dirty) return;
    const waiters = idleWaiters;
    idleWaiters = [];
    for (const w of waiters) w();
  };

  const run = (): void => {
    if (stopped) return;
    if (running) {
      dirty = true; // picked up when the current run ends
      return;
    }
    dirty = false;
    running = processInbox({ root: opts.root, now: opts.now })
      .then((result) => {
        for (const name of result.movedFromInbox) moved.add(name);
        if (forgetMoved) clearTimeout(forgetMoved);
        forgetMoved = setTimeout(() => {
          moved.clear();
          forgetMoved = undefined;
        }, Math.max(debounceMs, 1000));
        opts.onRun?.(result);
      })
      .catch((err) => opts.onError?.(err))
      .finally(async () => {
        running = undefined;
        // Filing moves the PDFs out of the inbox and that move is itself a
        // watch event. An empty inbox must not start a second run that wipes
        // the reports just written. A PDF that arrived during the run stays.
        if (dirty && !stopped && (await inboxHasPdf(opts.root))) schedule();
        else {
          dirty = false;
          settleIdle();
        }
      });
  };

  const schedule = (): void => {
    if (stopped) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = undefined;
      run();
    }, debounceMs);
  };

  const inboxHasPdf = async (root: string): Promise<boolean> => {
    try {
      const names = await readdir(join(root, "inbox"));
      return names.some((name) => name.toLowerCase().endsWith(".pdf"));
    } catch {
      return false;
    }
  };

  const onEvent = (_event: string, filename: string | Buffer | null): void => {
    const name = filename?.toString();
    if (name && moved.has(name)) return;
    if (name && !name.toLowerCase().endsWith(".pdf")) return;
    // A move out of the inbox is also an event. If nothing is left, do not
    // start a run that would wipe the reports just written.
    void (async () => {
      if (stopped) return;
      if (running) {
        dirty = true;
        return;
      }
      if (!(await inboxHasPdf(opts.root))) return;
      schedule();
    })();
  };

  // Throws if inbox/ is missing: nothing to watch, the caller shows the error.
  const watcher: FSWatcher = watch(join(opts.root, "inbox"), onEvent);
  watcher.on("error", (err) => opts.onError?.(err));

  run(); // initial run: reports reflect the inbox as it is now

  return {
    stop: async () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      if (forgetMoved) clearTimeout(forgetMoved);
      timer = undefined;
      dirty = false;
      watcher.close();
      await running;
      settleIdle();
    },
    idle: () =>
      new Promise<void>((resolve) => {
        idleWaiters.push(resolve);
        settleIdle();
      }),
  };
}
