import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Connect, Plugin } from "vite";

function readJsonFile(path: string): unknown | null {
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, "utf8")) as unknown;
  } catch {
    return null;
  }
}

/**
 * Dev/preview: expose completed orchestrator runs from outbox/reports/
 * (rep-*.json + summary.json per docs/ENGINE.md). Client validates the payload.
 */
export function outboxApiPlugin(repoRoot: string): Plugin {
  const outDir = join(repoRoot, "outbox/reports");
  const historyDir = join(repoRoot, "outbox/history");

  function sendJson(res: Connect.ServerResponse, status: number, body: unknown) {
    res.statusCode = status;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify(body));
  }

  function handle(
    req: Connect.IncomingMessage,
    res: Connect.ServerResponse,
    next: Connect.NextFunction,
  ) {
    const url = req.url?.split("?")[0] ?? "";
    if (url === "/api/outbox/history") {
      let names: string[] = [];
      try {
        names = readdirSync(historyDir).filter(
          (name) => name.startsWith("rep-") && name.endsWith(".json"),
        );
      } catch {
        names = [];
      }
      const reports = names
        .sort()
        .map((name) => readJsonFile(join(historyDir, name)))
        .filter((raw) => raw !== null);
      sendJson(res, 200, { reports });
      return;
    }
    if (url !== "/api/outbox") {
      next();
      return;
    }

    const summaryPath = join(outDir, "summary.json");
    if (!existsSync(summaryPath)) {
      res.statusCode = 404;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(JSON.stringify({ ok: false, reason: "missing_summary" }));
      return;
    }

    const summary = readJsonFile(summaryPath);
    if (summary === null) {
      res.statusCode = 404;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(JSON.stringify({ ok: false, reason: "invalid_summary" }));
      return;
    }

    let names: string[] = [];
    try {
      names = readdirSync(outDir).filter(
        (name) => name.startsWith("rep-") && name.endsWith(".json"),
      );
    } catch {
      names = [];
    }

    if (names.length === 0) {
      res.statusCode = 404;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(JSON.stringify({ ok: false, reason: "no_reports" }));
      return;
    }

    const reports: unknown[] = [];
    for (const name of names.sort()) {
      const raw = readJsonFile(join(outDir, name));
      // Unreadable/corrupt JSON must not be dropped — that would hide a hold.
      if (raw === null) {
        res.statusCode = 404;
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.end(
          JSON.stringify({
            ok: false,
            reason: "invalid_reports",
            detail: name,
          }),
        );
        return;
      }
      reports.push(raw);
    }

    res.statusCode = 200;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify({ summary, reports }));
  }

  return {
    name: "rr-outbox-api",
    configureServer(server) {
      server.middlewares.use(handle);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handle);
    },
  };
}
