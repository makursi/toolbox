import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { readImageSize } from "@/lib/image-header";
import { tools } from "@/tools/registry";

/**
 * Three ways an image can rot silently — a file under `public/` that nothing names, a
 * `cover` that names a file that is not there, and a `cover` too small for the lead
 * frame — none of which a type check, lint or the build's exit code would see
 * (`apps/web/docs/design/assets.md`).
 *
 * "Named" means named anywhere in this repository, documentation included: a mention in the
 * register is a reference. What fails is a file that nothing mentions at all.
 */

const webRoot = fileURLToPath(new URL("../../../", import.meta.url));
const repoRoot = fileURLToPath(new URL("../../../../../", import.meta.url));
const publicRoot = join(webRoot, "public");

/**
 * Directories that hold no source of ours: dependencies, build output, records
 * of a run, and `__tests__` — a test that counted its own text would find a
 * reference in the assertion about a missing one.
 */
const skipped = new Set([
  "node_modules",
  ".git",
  ".next",
  ".turbo",
  ".pnpm-store",
  ".agents",
  "test-results",
  "playwright-report",
  "blob-report",
  "out",
  "dist",
  "build",
  "coverage",
  "__tests__",
]);

const isText = /\.(?:ts|tsx|mjs|js|json|css|md)$/;

function filesUnder(directory: string, keep: (name: string) => boolean): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return skipped.has(entry.name) ? [] : filesUnder(path, keep);
    return keep(entry.name) ? [path] : [];
  });
}

/** Every image served from `public/`, written the way a page asks for it. */
const served = filesUnder(publicRoot, () => true)
  .filter((file) => {
    const parts = relative(publicRoot, file).split(sep);
    // A dotfile is housekeeping (`.gitkeep`), not an asset to ask for.
    return parts.every((part) => !part.startsWith("."));
  })
  .map((file) => `/${relative(publicRoot, file).split(sep).join("/")}`);

/** Everything in the repository that could name one of them, read once. */
const documents = filesUnder(repoRoot, (name) => isText.test(name)).map((file) => ({
  path: relative(repoRoot, file),
  text: readFileSync(file, "utf8"),
}));

const namingFile = (url: string): string | undefined =>
  documents.find((document) => document.text.includes(url))?.path;

describe("public assets", () => {
  it("serves only files something in the repository names", () => {
    // Without this, an empty `public/` would pass by having nothing to check.
    expect(served.length).toBeGreaterThan(0);

    for (const url of served) {
      expect(
        namingFile(url),
        `${url} is served but nothing in this repository names it: delete it, or wire it up and list it in apps/web/docs/design/assets.md`,
      ).toBeDefined();
    }
  });

  it("points every Tool cover at a file that exists", () => {
    for (const tool of tools) {
      if (tool.cover === undefined) continue;

      const file = join(publicRoot, tool.cover);

      expect(
        existsSync(file) && statSync(file).isFile(),
        `${tool.title}: cover ${tool.cover} is not a file under public/`,
      ).toBe(true);
    }
  });

  it("provides readable photographs at the largest lead size", () => {
    let declared = 0;

    for (const tool of tools) {
      if (tool.cover === undefined) continue;

      declared += 1;
      const cover = tool.cover;
      const size = readImageSize(readFileSync(join(publicRoot, cover)));
      expect(size, cover).not.toBeNull();
      expect(size?.width, cover).toBeGreaterThanOrEqual(640);
      expect(size?.height, cover).toBeGreaterThanOrEqual(360);
    }

    // Without this, a registry with no covers would pass by having nothing to check.
    expect(declared).toBeGreaterThan(0);
  });
});
