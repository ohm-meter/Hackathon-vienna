/**
 * CLI: `pnpm agent:watch` — keeps outbox/reports in sync with inbox/.
 * Drop or remove PDFs in inbox/; reload the web UI after "run done".
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { watchInbox } from "./watch.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");

const watcher = watchInbox({
  root,
  onRun: ({ summary: s, auditError }) => {
    console.log(
      `[${new Date().toLocaleTimeString("de-AT")}] run done: ${s.processed} PDF(s) → ` +
        `${s.propose_pay} propose_pay, ${s.hold} hold, ${s.unverifiable} unverifiable` +
        (s.vendorsError ? ` (${s.vendorsError})` : ""),
    );
    if (auditError) console.error(`WARNING: ${auditError}`);
  },
  onError: (err) => console.error("run failed:", err instanceof Error ? err.message : err),
});
console.log("Watching inbox/ — drop PDFs there. Ctrl-C to stop.");

let stopping = false;
const stop = () => {
  if (stopping) return;
  stopping = true;
  console.log("\nStopping (finishing the current run)…");
  void watcher.stop().then(() => process.exit(0));
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
