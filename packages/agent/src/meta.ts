/**
 * CLI: `pnpm agent:run` — processes inbox/*.pdf into outbox/reports/.
 * Deterministic, no LLM; see orchestrator.ts.
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { processInbox } from "./orchestrator.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");

processInbox({ root })
  .then(({ summary, auditError }) => {
    console.log(JSON.stringify(summary, null, 2));
    if (auditError) {
      console.error(`WARNING: ${auditError}`);
      process.exitCode = 2;
    }
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
