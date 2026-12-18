/**
 * CLI: `pnpm auditlog:verify` — checks the hash chain of audit/audit.jsonl.
 * Exit 0 when intact, 1 when broken (names the first broken line).
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { auditPath, readAudit } from "./audit.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const { verify } = await readAudit(root);
if (verify.ok) {
  console.log(`OK: ${verify.count} Einträge, Kette intakt (${auditPath(root)})`);
  if (verify.lastHash) {
    console.log(
      `Anker: Eintrag #${verify.count}, Hash ${verify.lastHash}\n` +
        "Diesen Anker notieren: nur damit lässt sich später zeigen, dass am Ende nichts gelöscht wurde.",
    );
  }
} else {
  console.error(
    `GEBROCHEN in Zeile ${verify.brokenLine}: ${verify.reason}. ` +
      `${verify.count} ${verify.count === 1 ? "Eintrag davor ist" : "Einträge davor sind"} intakt (${auditPath(root)}).`,
  );
  process.exit(1);
}
