/** CLI: `pnpm fixtures:attacks` — (re)writes fixtures/attacks/. */
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ATTACKS, galleryReadme } from "./attack-gallery.js";

const dir = join(dirname(fileURLToPath(import.meta.url)), "../../../fixtures/attacks");
await mkdir(dir, { recursive: true });
for (const a of ATTACKS) {
  await writeFile(join(dir, a.file), await a.build());
  console.log(`wrote fixtures/attacks/${a.file}`);
}
await writeFile(join(dir, "README.md"), galleryReadme());
