import { randomUUID } from "node:crypto";
import { link, mkdir, unlink, writeFile } from "node:fs/promises";
import type { ServerResponse } from "node:http";
import { join } from "node:path";
import type { Connect, Plugin } from "vite";
import {
  looksLikePdf,
  MAX_UPLOAD_BYTES,
  safeInboxName,
  sameOriginRequest,
  type UploadReject,
} from "./src/lib/inbox-upload";

/**
 * RR-19, dev server only (not `vite preview`): POST /api/inbox?name=x.pdf
 * with the raw PDF body saves it into inbox/ for `pnpm agent:watch`.
 */
export function inboxUploadPlugin(repoRoot: string): Plugin {
  const inbox = join(repoRoot, "inbox");

  const reply = (res: ServerResponse, status: number, body: object) => {
    res.statusCode = status;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify(body));
  };
  const reject = (res: ServerResponse, status: number, reason: UploadReject) =>
    reply(res, status, { ok: false, reason });

  function handle(req: Connect.IncomingMessage, res: ServerResponse, next: Connect.NextFunction) {
    const url = new URL(req.url ?? "/", "http://local");
    if (url.pathname !== "/api/inbox") return next();
    if (req.method !== "POST") return reject(res, 405, "forbidden");
    const header = (n: string) => {
      const v = req.headers[n];
      return Array.isArray(v) ? v[0] : v;
    };
    if (
      !sameOriginRequest({
        host: header("host"),
        origin: header("origin"),
        secFetchSite: header("sec-fetch-site"),
        contentType: header("content-type"),
      })
    ) {
      req.resume();
      return reject(res, 403, "forbidden");
    }
    const name = safeInboxName(url.searchParams.get("name") ?? "");
    if (!name) {
      req.resume();
      return reject(res, 400, "bad_name");
    }

    const chunks: Buffer[] = [];
    let size = 0;
    let aborted = false;
    req.on("data", (chunk: Buffer) => {
      if (aborted) return;
      size += chunk.length;
      if (size > MAX_UPLOAD_BYTES) {
        aborted = true;
        reject(res, 413, "too_large");
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (aborted) return;
      const body = Buffer.concat(chunks);
      if (body.length === 0) return reject(res, 400, "empty");
      if (!looksLikePdf(body.subarray(0, 5))) return reject(res, 415, "not_pdf");
      void save(name, body).then(
        (result) =>
          result === "exists" ? reject(res, 409, "exists") : reply(res, 201, { ok: true, name }),
        () => reject(res, 500, "write_failed"),
      );
    });
  }

  /** Temp file (ignored by the watcher), then hard-link: fails if the name exists. */
  async function save(name: string, body: Buffer): Promise<"ok" | "exists"> {
    await mkdir(inbox, { recursive: true });
    const tmp = join(inbox, `.upload-${randomUUID()}.tmp`);
    await writeFile(tmp, body, { flag: "wx" });
    try {
      await link(tmp, join(inbox, name));
      return "ok";
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "EEXIST") return "exists";
      throw err;
    } finally {
      await unlink(tmp).catch(() => {});
    }
  }

  return {
    name: "rr-inbox-upload",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use(handle);
    },
  };
}
