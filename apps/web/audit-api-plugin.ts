import { readFile } from "node:fs/promises";
import type { ServerResponse } from "node:http";
import { join } from "node:path";
import type { Connect, Plugin } from "vite";
// Relative import on purpose: bundled into the Vite config (node built-ins only).
import { AuditRejected, appendAudit, readAudit } from "../../packages/agent/src/audit";
import { decisionPrecondition, loggedStatus } from "./src/lib/audit-client";
import { parseDecisionRequest, parseExportRequest } from "./src/lib/audit-client";
import { localReadRequest, sameOriginRequest } from "./src/lib/inbox-upload";

/**
 * RR-20, dev server only:
 *   GET  /api/audit           → { entries, verify }
 *   POST /api/audit/decision  → appends a decision event
 *   POST /api/audit/export    → appends an export event
 * Same local-only rules as the drop zone (RR-19). The decision's file,
 * verdict and report time come from the report on disk, not the browser.
 */
export function auditApiPlugin(repoRoot: string): Plugin {
  const MAX_BODY = 8 * 1024;

  const reply = (res: ServerResponse, status: number, body: object) => {
    res.statusCode = status;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.end(JSON.stringify(body));
  };

  const header = (req: Connect.IncomingMessage, n: string) => {
    const v = req.headers[n];
    return Array.isArray(v) ? v[0] : v;
  };

  const readJsonBody = (req: Connect.IncomingMessage) =>
    new Promise<unknown>((resolve) => {
      const chunks: Buffer[] = [];
      let size = 0;
      let done = false;
      req.on("data", (c: Buffer) => {
        if (done) return;
        size += c.length;
        if (size > MAX_BODY) {
          done = true;
          resolve(undefined);
          req.destroy();
          return;
        }
        chunks.push(c);
      });
      req.on("end", () => {
        if (done) return;
        done = true;
        try {
          resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
        } catch {
          resolve(undefined);
        }
      });
      req.on("error", () => {
        if (!done) resolve(undefined);
        done = true;
      });
    });

  type StoredReport = {
    id: string;
    sourceFile: string;
    createdAt: string;
    verdict: "propose_pay" | "hold" | "unverifiable";
    checks: { id: string; status: string }[];
  };
  const VERDICTS = new Set(["propose_pay", "hold", "unverifiable"]);

  /**
   * The report as it is on disk now: live batch first, then history.
   * (No @rr/shared import here: the Vite config bundle leaves workspace
   * packages external, and Node would have to load their TS source.)
   */
  async function findReport(id: string): Promise<StoredReport | null> {
    for (const dir of ["outbox/reports", "outbox/history"]) {
      try {
        const r = JSON.parse(
          await readFile(join(repoRoot, dir, `${id}.json`), "utf8"),
        ) as Partial<StoredReport>;
        if (
          r.id === id &&
          typeof r.sourceFile === "string" &&
          typeof r.createdAt === "string" &&
          typeof r.verdict === "string" &&
          VERDICTS.has(r.verdict) &&
          Array.isArray(r.checks)
        ) {
          return r as StoredReport;
        }
      } catch {
        // try the next place
      }
    }
    return null;
  }

  async function handle(
    req: Connect.IncomingMessage,
    res: ServerResponse,
    next: Connect.NextFunction,
  ) {
    const path = new URL(req.url ?? "/", "http://local").pathname;
    if (path !== "/api/audit" && !path.startsWith("/api/audit/")) return next();

    if (req.method === "GET" && path === "/api/audit") {
      if (!localReadRequest({ host: header(req, "host"), secFetchSite: header(req, "sec-fetch-site") })) {
        return reply(res, 403, { ok: false, reason: "forbidden" });
      }
      const { entries, verify } = await readAudit(repoRoot);
      return reply(res, 200, { ok: true, entries, verify });
    }

    if (req.method !== "POST") return reply(res, 405, { ok: false, reason: "method" });
    const sameOrigin = sameOriginRequest(
      {
        host: header(req, "host"),
        origin: header(req, "origin"),
        secFetchSite: header(req, "sec-fetch-site"),
        contentType: header(req, "content-type"),
      },
      "application/json",
    );
    if (!sameOrigin) {
      req.resume();
      return reply(res, 403, { ok: false, reason: "forbidden" });
    }
    const body = await readJsonBody(req);

    try {
      if (path === "/api/audit/decision") {
        const d = parseDecisionRequest(body);
        if (!d) return reply(res, 400, { ok: false, reason: "bad_request" });
        const report = await findReport(d.reportId);
        if (!report) return reply(res, 404, { ok: false, reason: "unknown_report" });
        // The browser decided on this exact report version; a newer run with
        // the same id is a different invoice check.
        if (report.createdAt !== d.reportCreatedAt) {
          return reply(res, 409, { ok: false, reason: "stale_report" });
        }
        // Checked under the audit lock: red invoices cannot be proposed, no
        // no-op; `from` is the last logged status of this exact report.
        const entry = await appendAudit(
          repoRoot,
          (entries) => ({
            type: "decision",
            reportId: report.id,
            file: report.sourceFile,
            reportCreatedAt: report.createdAt,
            verdict: report.verdict,
            from: loggedStatus(report, entries), // never the browser's claim
            to: d.to,
            reviewer: d.reviewer,
          }),
          undefined,
          (entries) => decisionPrecondition(d, report, entries),
        );
        return reply(res, 201, { ok: true, seq: entry.seq });
      }
      if (path === "/api/audit/export") {
        const e = parseExportRequest(body);
        if (!e) return reply(res, 400, { ok: false, reason: "bad_request" });
        const entry = await appendAudit(repoRoot, { type: "export", ...e });
        return reply(res, 201, { ok: true, seq: entry.seq });
      }
    } catch (err) {
      if (err instanceof AuditRejected) return reply(res, 409, { ok: false, reason: err.reason });
      return reply(res, 500, { ok: false, reason: "write_failed" });
    }
    return reply(res, 404, { ok: false, reason: "not_found" });
  }

  return {
    name: "rr-audit-api",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        void handle(req, res, next).catch(() => reply(res, 500, { ok: false, reason: "error" }));
      });
    },
  };
}
