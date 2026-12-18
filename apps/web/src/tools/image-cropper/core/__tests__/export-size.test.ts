import { describe, expect, it } from "vitest";

import { exportSize } from "../export-size";

describe("exportSize", () => {
  it("exports the crop at its own pixels when no width is asked for", () => {
    expect(exportSize({ width: 2284, height: 1280 })).toEqual({ width: 2284, height: 1280 });
  });

  it("keeps whole pixels rather than fractional ones", () => {
    expect(exportSize({ width: 10.4, height: 9.6 })).toEqual({ width: 10, height: 10 });
  });

  it("never returns a side smaller than one pixel", () => {
    expect(exportSize({ width: 0.4, height: 0.2 })).toEqual({ width: 1, height: 1 });
  });
});
