/**
 * RR-20: append-only, hash-chained audit log in audit/audit.jsonl.
 *
 * One JSON object per line. Every line carries `prev` (the hash of the line
 * before, "GENESIS" for the first) and `hash` = SHA-256 over prev + the line
 * without its own hash. Editing, reordering or deleting a line breaks the
 * chain at that point; `verifyAuditLines` names the first broken line.
 *
 * Writers: the orchestrator (run events) and the web dev server (decision
 * and export events). A lock file serialises them so the chain never forks.
 *
 * Only node built-ins here: apps/web/inbox-upload-plugin style Vite plugins
 * import this file by relative path (bundled into the Vite config).
 *
 * The log only records. Nothing is sent or paid. PDF text never goes in —
 * only file names, hashes, verdicts, check ids/statuses and human choices.
 */
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { constants } from "node:fs";
import { lstat, mkdir, open, readFile, unlink } from "node:fs/promises";
import { join } from "node:path";

export const AUDIT_DIR = "audit";
export const AUDIT_FILE = "audit.jsonl";
const GENESIS = "GENESIS";

export type HumanStatus = "awaiting_human" | "proposed" | "held" | "dismissed";
export type Verdict = "propose_pay" | "hold" | "unverifiable";

export type RunFile = {
  file: string;
  /** Where the PDF was filed after the check (ablage/… or pruefung/…), if moved. */
  filedAs?: string;
  sha256: string;
  reportId: string;
  verdict: Verdict;
  checks: { id: string; status: "pass" | "fail" | "not_checkable" }[];
};

export type AuditEvent =
  | { type: "run"; generatedAt: string; files: RunFile[]; vendorsError?: string }
  | {
      type: "decision";
      reportId: string;
      file: string;
      reportCreatedAt: string;
      verdict: Verdict;
      from: HumanStatus;
      to: HumanStatus;
      reviewer: string;
    }
  | { type: "export"; rows: number; reviewer: string };

export type AuditEntry = AuditEvent & { seq: number; at: string; prev: string; hash: string };

/**
 * `lastHash`/`lastSeq` are the anchor: note them (screenshot, export, chat)
 * to later prove that nothing was cut off at the end — a chain alone cannot
 * show that its newest lines were deleted.
 */
export type AuditVerify =
  | { ok: true; count: number; lastHash?: string }
  | { ok: false; count: number; brokenLine: number; reason: string };

/** Thrown when a precondition (checked under the lock) refuses the event. */
export class AuditRejected extends Error {
  constructor(readonly reason: string) {
    super(reason);
  }
}

export function auditPath(root: string): string {
  return join(root, AUDIT_DIR, AUDIT_FILE);
}

function sha256(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

/** Hash of a line: prev + newline + the JSON of the entry without `hash`. */
function entryHash(withoutHash: object, prev: string): string {
  return sha256(`${prev}\n${JSON.stringify(withoutHash)}`);
}

export async function fileSha256(path: string): Promise<string> {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk as Buffer);
  return hash.digest("hex");
}

/** Checks the whole chain. Line numbers are 1-based. */
export function verifyAuditLines(lines: string[]): AuditVerify {
  let prev = GENESIS;
  let count = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (line.trim() === "") continue;
    const n = i + 1;
    let entry: Record<string, unknown>;
    try {
      entry = JSON.parse(line) as Record<string, unknown>;
    } catch {
      return { ok: false, count, brokenLine: n, reason: "Zeile ist kein gültiges JSON" };
    }
    if (typeof entry !== "object" || entry === null) {
      return { ok: false, count, brokenLine: n, reason: "Zeile ist kein Objekt" };
    }
    const { hash, ...rest } = entry;
    if (rest.prev !== prev) {
      return { ok: false, count, brokenLine: n, reason: "Verweis auf vorige Zeile stimmt nicht (Zeile fehlt, verschoben oder geändert)" };
    }
    if (rest.seq !== count + 1) {
      return { ok: false, count, brokenLine: n, reason: "Laufende Nummer stimmt nicht" };
    }
    if (typeof hash !== "string" || entryHash(rest, prev) !== hash) {
      return { ok: false, count, brokenLine: n, reason: "Inhalt wurde verändert (Hash stimmt nicht)" };
    }
    prev = hash;
    count++;
  }
  return count === 0 ? { ok: true, count } : { ok: true, count, lastHash: prev };
}

export async function readAudit(
  root: string,
): Promise<{ entries: AuditEntry[]; verify: AuditVerify }> {
  const text = await readAuditText(auditPath(root));
  const lines = text.split("\n");
  const verify = verifyAuditLines(lines);
  const entries: AuditEntry[] = [];
  for (const line of lines) {
    if (line.trim() === "") continue;
    try {
      entries.push(JSON.parse(line) as AuditEntry);
    } catch {
      // shown as broken by verify; skipped in the list
    }
  }
  return { entries, verify };
}

/** Reads the log; never through a symlink. Missing file → "". */
async function readAuditText(path: string): Promise<string> {
  let handle;
  try {
    handle = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ENOENT") return "";
    if (code === "ELOOP") throw new Error(`Refusing to read: ${path} is a symlink`);
    throw err;
  }
  try {
    return await handle.readFile("utf8");
  } finally {
    await handle.close();
  }
}

function parseEntries(text: string): AuditEntry[] {
  const out: AuditEntry[] = [];
  for (const line of text.split("\n")) {
    if (line.trim() === "") continue;
    try {
      out.push(JSON.parse(line) as AuditEntry);
    } catch {
      // damaged line: verify reports it
    }
  }
  return out;
}

/**
 * Appends one event under the lock and returns the written entry.
 * `precondition` sees the current entries under the same lock and can
 * refuse the event (throws AuditRejected), so checks and write are atomic.
 */
export async function appendAudit(
  root: string,
  /** The event, or a builder that sees the current entries (under the lock). */
  eventOrBuild: AuditEvent | ((entries: AuditEntry[]) => AuditEvent),
  now: () => Date = () => new Date(),
  precondition?: (entries: AuditEntry[]) => string | null,
): Promise<AuditEntry> {
  const dir = join(root, AUDIT_DIR);
  const info = await lstat(dir).catch((err: NodeJS.ErrnoException) => {
    if (err.code === "ENOENT") return undefined;
    throw err;
  });
  if (info?.isSymbolicLink()) throw new Error(`Refusing to write: ${dir} is a symlink`);
  if (!info) await mkdir(dir, { recursive: true });

  return withLock(join(dir, ".lock"), async () => {
    const path = auditPath(root);
    const text = await readAuditText(path);
    const needEntries = precondition || typeof eventOrBuild === "function";
    const entries = needEntries ? parseEntries(text) : [];
    if (precondition) {
      const refused = precondition(entries);
      if (refused) throw new AuditRejected(refused);
    }
    const event = typeof eventOrBuild === "function" ? eventOrBuild(entries) : eventOrBuild;
    const { prev, seq } = chainTail(text);
    const withoutHash = { seq, at: now().toISOString(), prev, ...event };
    const entry = { ...withoutHash, hash: entryHash(withoutHash, prev) } as AuditEntry;
    // A last line without its newline (partial write, manual edit) would
    // otherwise be glued to this entry.
    const sep = text.length > 0 && !text.endsWith("\n") ? "\n" : "";
    const handle = await open(
      path,
      constants.O_WRONLY | constants.O_APPEND | constants.O_CREAT | constants.O_NOFOLLOW,
      0o644,
    );
    try {
      await handle.writeFile(`${sep}${JSON.stringify(entry)}\n`, "utf8");
    } finally {
      await handle.close();
    }
    return entry;
  });
}

/**
 * Next prev/seq. A damaged last line is chained over (its raw text hashed),
 * so writing never stops — verify still reports where the damage is.
 */
function chainTail(text: string): { prev: string; seq: number } {
  const lines = text.split("\n").filter((l) => l.trim() !== "");
  const last = lines.at(-1);
  if (!last) return { prev: GENESIS, seq: 1 };
  try {
    const entry = JSON.parse(last) as { hash?: unknown; seq?: unknown };
    if (typeof entry.hash === "string" && typeof entry.seq === "number") {
      return { prev: entry.hash, seq: entry.seq + 1 };
    }
  } catch {
    // fall through
  }
  return { prev: sha256(last), seq: lines.length + 1 };
}

const LOCK_WAIT_MS = 5000;

/** True when the process that wrote the lock no longer exists. */
function holderGone(content: string): boolean {
  const pid = Number(content.split(":")[0]);
  if (!Number.isInteger(pid) || pid <= 0) return false; // unknown: never steal
  try {
    process.kill(pid, 0);
    return false;
  } catch (err) {
    return (err as NodeJS.ErrnoException).code === "ESRCH";
  }
}

/**
 * Exclusive lock file holding "<pid>:<token>". Never stolen by age (a slow
 * holder would fork the chain); only when its process has exited. Released
 * only by its owner.
 */
async function withLock<T>(lockPath: string, fn: () => Promise<T>): Promise<T> {
  const token = `${process.pid}:${createHash("sha256").update(String(Math.random()) + Date.now()).digest("hex").slice(0, 16)}`;
  const started = Date.now();
  for (;;) {
    try {
      const handle = await open(lockPath, "wx");
      try {
        await handle.writeFile(token, "utf8");
      } finally {
        await handle.close();
      }
      break;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "EEXIST") throw err;
      const holder = await readFile(lockPath, "utf8").catch(() => "");
      if (holder && holderGone(holder)) {
        // Remove only that exact stale lock, then retry.
        const again = await readFile(lockPath, "utf8").catch(() => "");
        if (again === holder) await unlink(lockPath).catch(() => {});
        continue;
      }
      if (Date.now() - started > LOCK_WAIT_MS) {
        throw new Error(`audit log is locked (${lockPath}); remove it only if no run is active`);
      }
      await new Promise((r) => setTimeout(r, 15));
    }
  }
  try {
    return await fn();
  } finally {
    const current = await readFile(lockPath, "utf8").catch(() => "");
    if (current === token) await unlink(lockPath).catch(() => {});
  }
}
