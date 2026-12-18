/**
 * RR-21: what the audit view shows. Pure functions, tested.
 * The banner never claims an intact chain unless the server's verify said so.
 */
import { HUMAN_STATUS_LABEL, VERDICT_LABEL } from "./human-status";

type Verdict = "propose_pay" | "hold" | "unverifiable";
type Human = "awaiting_human" | "proposed" | "held" | "dismissed";

export type AuditEntryView =
  | {
      type: "run";
      seq: number;
      at: string;
      generatedAt: string;
      files: { file: string; filedAs?: string; sha256: string; verdict: Verdict }[];
    }
  | {
      type: "decision";
      seq: number;
      at: string;
      file: string;
      verdict: Verdict;
      from: Human;
      to: Human;
      reviewer: string;
    }
  | { type: "export"; seq: number; at: string; rows: number; reviewer: string };

export type AuditVerifyView =
  | { ok: true; count: number; lastHash?: string }
  | { ok: false; count: number; brokenLine: number; reason: string };

export type AuditPayload = { entries: AuditEntryView[]; verify: AuditVerifyView };

export type AuditRow = {
  seq: number;
  at: string;
  kind: "Prüflauf" | "Entscheidung" | "Export";
  title: string;
  details: string[];
  reviewer: string;
  /** A human proposed payment although the code did not say propose_pay. */
  againstCode: boolean;
};

const VERDICTS = new Set(["propose_pay", "hold", "unverifiable"]);
const HUMANS = new Set(["awaiting_human", "proposed", "held", "dismissed"]);
const isStr = (v: unknown): v is string => typeof v === "string";

/** Validates the GET /api/audit body; malformed entries are dropped. */
export function parseAuditPayload(body: unknown): AuditPayload | null {
  if (typeof body !== "object" || body === null) return null;
  const b = body as { entries?: unknown; verify?: unknown };
  const v = b.verify as Record<string, unknown> | undefined;
  if (!v || typeof v.ok !== "boolean" || typeof v.count !== "number") return null;
  const verify: AuditVerifyView = v.ok
    ? { ok: true, count: v.count, ...(isStr(v.lastHash) ? { lastHash: v.lastHash } : {}) }
    : {
        ok: false,
        count: v.count,
        brokenLine: typeof v.brokenLine === "number" ? v.brokenLine : 0,
        reason: isStr(v.reason) ? v.reason : "unbekannt",
      };
  const entries: AuditEntryView[] = [];
  for (const raw of Array.isArray(b.entries) ? b.entries : []) {
    const e = raw as Record<string, unknown>;
    if (typeof e !== "object" || e === null || typeof e.seq !== "number" || !isStr(e.at)) continue;
    if (e.type === "run" && Array.isArray(e.files) && isStr(e.generatedAt)) {
      const files = (e.files as Record<string, unknown>[])
        .filter((f) => isStr(f.file) && isStr(f.sha256) && VERDICTS.has(f.verdict as string))
        .map((f) => ({
          file: f.file as string,
          ...(isStr(f.filedAs) ? { filedAs: f.filedAs } : {}),
          sha256: f.sha256 as string,
          verdict: f.verdict as Verdict,
        }));
      entries.push({ type: "run", seq: e.seq, at: e.at, generatedAt: e.generatedAt, files });
    } else if (
      e.type === "decision" &&
      isStr(e.file) &&
      VERDICTS.has(e.verdict as string) &&
      HUMANS.has(e.from as string) &&
      HUMANS.has(e.to as string)
    ) {
      entries.push({
        type: "decision",
        seq: e.seq,
        at: e.at,
        file: e.file,
        verdict: e.verdict as Verdict,
        from: e.from as Human,
        to: e.to as Human,
        reviewer: isStr(e.reviewer) ? e.reviewer : "",
      });
    } else if (e.type === "export" && typeof e.rows === "number") {
      entries.push({
        type: "export",
        seq: e.seq,
        at: e.at,
        rows: e.rows,
        reviewer: isStr(e.reviewer) ? e.reviewer : "",
      });
    }
  }
  return { entries, verify };
}

const who = (r: string) => (r ? r : "ohne Namen");
const base = (f: string) => f.split(/[\\/]/).pop() ?? f;

/** Newest first. */
export function auditRows(entries: AuditEntryView[]): AuditRow[] {
  return [...entries]
    .sort((a, b) => b.seq - a.seq)
    .map((e): AuditRow => {
      if (e.type === "run") {
        const count = (v: Verdict) => e.files.filter((f) => f.verdict === v).length;
        return {
          seq: e.seq,
          at: e.at,
          kind: "Prüflauf",
          title:
            `${e.files.length} ${e.files.length === 1 ? "Datei" : "Dateien"} geprüft: ` +
            `${count("propose_pay")} ${VERDICT_LABEL.propose_pay}, ` +
            `${count("hold")} ${VERDICT_LABEL.hold}, ` +
            `${count("unverifiable")} ${VERDICT_LABEL.unverifiable}`,
          details: e.files.map(
            (f) =>
              `${f.file} → ${VERDICT_LABEL[f.verdict]}` +
              (f.filedAs ? ` · abgelegt in ${f.filedAs}` : "") +
              ` · SHA-256 ${f.sha256.slice(0, 12)}…`,
          ),
          reviewer: "Orchestrator",
          againstCode: false,
        };
      }
      if (e.type === "decision") {
        return {
          seq: e.seq,
          at: e.at,
          kind: "Entscheidung",
          title: `${base(e.file)}: ${HUMAN_STATUS_LABEL[e.from]} → ${HUMAN_STATUS_LABEL[e.to]}`,
          details: [`Code-Urteil: ${VERDICT_LABEL[e.verdict]}`, `Datei: ${e.file}`],
          reviewer: who(e.reviewer),
          againstCode: e.to === "proposed" && e.verdict !== "propose_pay",
        };
      }
      return {
        seq: e.seq,
        at: e.at,
        kind: "Export",
        title: `Entscheidungen exportiert (${e.rows} ${e.rows === 1 ? "Zeile" : "Zeilen"})`,
        details: [],
        reviewer: who(e.reviewer),
        againstCode: false,
      };
    });
}

export type Banner = { tone: "ok" | "broken" | "unknown"; text: string };

export function auditBanner(payload: AuditPayload | null, error?: string): Banner {
  if (!payload) {
    return {
      tone: "unknown",
      text: `Audit-Log nicht geprüft${error ? ` (${error})` : ""} — keine Aussage über die Kette.`,
    };
  }
  const v = payload.verify;
  if (v.ok) {
    return {
      tone: "ok",
      text:
        v.count === 0
          ? "Noch keine Einträge."
          : `Kette intakt bis Eintrag #${v.count}` +
            (v.lastHash ? ` · Anker ${v.lastHash.slice(0, 12)}…` : "") +
            " — Anker notieren: nur damit fällt später ein gekürztes Ende auf.",
    };
  }
  return {
    tone: "broken",
    text: `Kette gebrochen in Zeile ${v.brokenLine}: ${v.reason}. Nur die ${v.count} Einträge davor sind belegt.`,
  };
}

export async function fetchAudit(): Promise<{ payload: AuditPayload | null; error?: string }> {
  try {
    const res = await globalThis.fetch("/api/audit", { cache: "no-store" });
    if (!res.ok) return { payload: null, error: `HTTP ${res.status}` };
    const payload = parseAuditPayload(await res.json());
    return payload ? { payload } : { payload: null, error: "ungültige Antwort" };
  } catch (err) {
    return { payload: null, error: err instanceof Error ? err.message : String(err) };
  }
}
