import { describe, expect, it } from "vitest";

import { exportPlan, exportSize } from "../export-size";
import { exportPixelLimit, exportSideLimit, widthRange } from "../hints";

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

  it("scales the height with the crop when a width is asked for", () => {
    expect(exportSize({ width: 320, height: 200 }, 640)).toEqual({ width: 640, height: 400 });
  });

  it("rounds the scaled height to the nearest whole pixel", () => {
    expect(exportSize({ width: 320, height: 200 }, 123)).toEqual({ width: 123, height: 77 });
  });

  it("never returns a scaled height smaller than one pixel", () => {
    expect(exportSize({ width: 1000, height: 1 }, 100)).toEqual({ width: 100, height: 1 });
  });
});

describe("exportPlan", () => {
  it("uses the crop's own pixels when the width is empty", () => {
    expect(exportPlan({ width: 320, height: 200 }, "")).toEqual({
      size: { width: 320, height: 200 },
      width: null,
      reason: null,
    });
  });

  it("uses an entered width and derives the height from the crop's shape", () => {
    expect(exportPlan({ width: 320, height: 200 }, "640")).toEqual({
      size: { width: 640, height: 400 },
      width: 640,
      reason: null,
    });
  });

  it("accepts both ends of the width range and a one-pixel result", () => {
    expect(exportPlan({ width: 100, height: 1 }, "1")).toEqual({
      size: { width: 1, height: 1 },
      width: 1,
      reason: null,
    });
    expect(exportPlan({ width: 100, height: 1 }, "8192")).toEqual({
      size: { width: 8192, height: 82 },
      width: 8192,
      reason: null,
    });
  });

  it("refuses a width that is not a whole number from 1 to 8192", () => {
    for (const input of ["12.5", "0", "-1", "8193", "abc", "1e3", "+8"]) {
      expect(exportPlan({ width: 320, height: 200 }, input), input).toEqual({
        size: null,
        width: null,
        reason: widthRange,
      });
    }
  });

  it("refuses a result with a side longer than 8192 pixels", () => {
    expect(exportPlan({ width: 200, height: 320 }, "8192")).toEqual({
      size: null,
      width: null,
      reason: exportSideLimit,
    });
  });

  it("refuses a result over 40 million pixels", () => {
    expect(exportPlan({ width: 320, height: 200 }, "8192")).toEqual({
      size: null,
      width: null,
      reason: exportPixelLimit,
    });
  });

  it("lets the side guard speak first when a result passes both limits", () => {
    expect(exportPlan({ width: 200, height: 320 }, "8192").reason).toBe(exportSideLimit);
  });

  it("applies the size guards to the crop's own pixels when the width is empty", () => {
    expect(exportPlan({ width: 9000, height: 1000 }, "")).toEqual({
      size: null,
      width: null,
      reason: exportSideLimit,
    });
    expect(exportPlan({ width: 8000, height: 5001 }, "")).toEqual({
      size: null,
      width: null,
      reason: exportPixelLimit,
    });
  });

  it("allows exactly 40 million pixels", () => {
    expect(exportPlan({ width: 8000, height: 5000 }, "").reason).toBeNull();
    expect(exportPlan({ width: 8000, height: 5000 }, "8000").reason).toBeNull();
  });

  it("recomputes the height and guards when the crop's shape changes under the same width", () => {
    expect(exportPlan({ width: 320, height: 200 }, "100").size).toEqual({ width: 100, height: 63 });
    expect(exportPlan({ width: 200, height: 200 }, "100").size).toEqual({
      width: 100,
      height: 100,
    });

    expect(exportPlan({ width: 320, height: 200 }, "900").reason).toBeNull();
    expect(exportPlan({ width: 100, height: 2000 }, "900").reason).toBe(exportSideLimit);
  });
});
