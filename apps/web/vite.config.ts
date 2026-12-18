import { cpSync, createReadStream, existsSync } from "node:fs";
import { dirname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin, type ResolvedConfig } from "vite";
import { auditApiPlugin } from "./audit-api-plugin";
import { inboxUploadPlugin } from "./inbox-upload-plugin";
import { outboxApiPlugin } from "./outbox-api-plugin";

const webRoot = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(webRoot, "../..");
const standardFontsDir = join(webRoot, "node_modules/pdfjs-dist/standard_fonts");

/** pdfjs fetches Helvetica from this URL while painting the invoice page. */
function pdfjsStandardFonts(): Plugin {
  let config: ResolvedConfig;
  return {
    name: "pdfjs-standard-fonts",
    configResolved(resolved) {
      config = resolved;
    },
    configureServer(server) {
      server.middlewares.use("/standard_fonts", (req, res, next) => {
        const name = decodeURIComponent((req.url ?? "/").split("?")[0] ?? "/")
          .replace(/^\/+/, "");
        const fontRoot = standardFontsDir.endsWith(sep) ? standardFontsDir : standardFontsDir + sep;
        const file = normalize(join(standardFontsDir, name));
        if (!name || name.includes("..") || !file.startsWith(fontRoot) || !existsSync(file)) {
          next();
          return;
        }
        createReadStream(file).pipe(res);
      });
    },
    closeBundle() {
      if (process.env.VITEST) return;
      const outDir = config.build.outDir;
      if (!outDir || outDir.includes("dummy")) return;
      cpSync(standardFontsDir, join(config.root, outDir, "standard_fonts"), {
        recursive: true,
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), pdfjsStandardFonts(), outboxApiPlugin(repoRoot), inboxUploadPlugin(repoRoot), auditApiPlugin(repoRoot)],
  server: {
    port: 5173,
    fs: { allow: [repoRoot] },
  },
});
