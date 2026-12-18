import { describe, expect, it } from "vitest";

import { createImportGeneration } from "../import-generation";

describe("createImportGeneration", () => {
  it("keeps only the latest token current", () => {
    const generation = createImportGeneration();
    const first = generation.next();
    expect(generation.isCurrent(first)).toBe(true);

    const second = generation.next();
    expect(generation.isCurrent(first)).toBe(false);
    expect(generation.isCurrent(second)).toBe(true);
  });

  it("invalidates a pending token when the generation advances", () => {
    const generation = createImportGeneration();
    const pending = generation.next();
    generation.next();

    expect(generation.isCurrent(pending)).toBe(false);
  });
});
