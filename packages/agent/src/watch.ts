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
      .then((result) => opts.onRun?.(result))
      .catch((err) => opts.onError?.(err))
      .finally(() => {
        running = undefined;
        if (dirty && !stopped) schedule();
        else settleIdle();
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

  const onEvent = (_event: string, filename: string | Buffer | null): void => {
    const name = filename?.toString();
    // No name (platform limitation) → be safe and re-run.
    if (name && !name.toLowerCase().endsWith(".pdf")) return;
    if (running) dirty = true;
    schedule();
  };

  // Throws if inbox/ is missing: nothing to watch, the caller shows the error.
  const watcher: FSWatcher = watch(join(opts.root, "inbox"), onEvent);
  watcher.on("error", (err) => opts.onError?.(err));

  run(); // initial run: reports reflect the inbox as it is now

  return {
    stop: async () => {
      stopped = true;
      if (timer) clearTimeout(timer);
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
