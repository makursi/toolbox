import { describe, expect, it } from "vitest";

import { circleBackdrop, circleMask } from "../circle";
import { exportFormatSpecs, exportFormats, flattenBackground } from "../formats";

describe("the avatar circle", () => {
  it("inscribes a centred circle in the export bounds", () => {
    expect(circleMask({ width: 320, height: 320 })).toEqual({ cx: 160, cy: 160, radius: 160 });
    expect(circleMask({ width: 101, height: 101 })).toEqual({
      cx: 50.5,
      cy: 50.5,
      radius: 50.5,
    });
  });

  it("keeps the circle inside the shorter side", () => {
    expect(circleMask({ width: 200, height: 180 })).toEqual({ cx: 100, cy: 90, radius: 90 });
  });

  it("keeps transparency outside for alpha formats and pure white for the rest", () => {
    expect(circleBackdrop("png")).toBeNull();
    expect(circleBackdrop("webp")).toBeNull();
    expect(circleBackdrop("jpeg")).toBe(flattenBackground);
    expect(circleBackdrop("jpeg")).toBe("#ffffff");

    for (const format of exportFormats) {
      expect(circleBackdrop(format) === null).toBe(exportFormatSpecs[format].alpha);
    }
  });
});
