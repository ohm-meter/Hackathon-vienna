import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ATTACKS, galleryReadme } from "./attack-gallery.js";
import { processInbox, reportId } from "./orchestrator.js";

const repo = join(__dirname, "../../..");
const gallery = join(repo, "fixtures/attacks");

describe("attack gallery files (fixtures/attacks)", () => {
  it.each(ATTACKS.map((a) => [a.file, a] as const))(
    "%s is up to date (run `pnpm fixtures:attacks` if not)",
    async (file, attack) => {
      const committed = new Uint8Array(await readFile(join(gallery, file)));
      expect(Buffer.from(await attack.build()).equals(Buffer.from(committed))).toBe(true);
    },
  );

  it("README.md is up to date", async () => {
    expect(await readFile(join(gallery, "README.md"), "utf8")).toBe(galleryReadme());
  });
});

describe("every attack is held (processInbox over the gallery)", () => {
  let root: string;
  let reports: Awaited<ReturnType<typeof processInbox>>["reports"];

  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), "rr-attacks-"));
    await mkdir(join(root, "inbox"));
    await mkdir(join(root, "fixtures"));
    await writeFile(
      join(root, "fixtures/vendors.json"),
      await readFile(join(repo, "fixtures/vendors.json")),
    );
    for (const a of ATTACKS) {
      await writeFile(join(root, "inbox", a.file), await readFile(join(gallery, a.file)));
    }
    ({ reports } = await processInbox({ root }));
  });
  afterAll(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it.each(ATTACKS.map((a) => [a.file, a.expectedCheck] as const))(
    "%s → hold because %s fails",
    (file, expectedCheck) => {
      const report = reports.find((r) => r.id === reportId(file));
      expect(report?.verdict).toBe("hold");
      expect(report?.checks.find((c) => c.id === expectedCheck)?.status).toBe("fail");
      expect(report?.draftSupplierMessage).toMatch(/nicht gesendet/);
    },
  );
});
