import { describe, expect, it } from "vitest";

import {
  DEFAULT_FORMAT,
  DEFAULT_QUALITY,
  QUALITY_MAX,
  QUALITY_MIN,
  encoderQuality,
  exportFormatSpecs,
  exportFormats,
  flattenBackground,
  keepsAlpha,
} from "../formats";

describe("the export format list", () => {
  it("offers PNG, JPEG and WebP in that order, each once, with PNG first", () => {
    expect(exportFormats).toEqual(["png", "jpeg", "webp"]);
    expect(new Set(exportFormats).size).toBe(exportFormats.length);
    expect(DEFAULT_FORMAT).toBe("png");
  });

  it("gives every format a distinct label, mime type and extension", () => {
    expect(exportFormatSpecs.png).toMatchObject({
      label: "PNG",
      mime: "image/png",
      extension: "png",
    });
    expect(exportFormatSpecs.jpeg).toMatchObject({
      label: "JPEG",
      mime: "image/jpeg",
      extension: "jpeg",
    });
    expect(exportFormatSpecs.webp).toMatchObject({
      label: "WebP",
      mime: "image/webp",
      extension: "webp",
    });

    for (const key of ["label", "mime", "extension"] as const) {
      const values = exportFormats.map((format) => exportFormatSpecs[format][key]);
      expect(new Set(values).size, key).toBe(values.length);
    }
  });

  it("offers the quality slider only for JPEG and WebP", () => {
    expect(exportFormats.filter((format) => exportFormatSpecs[format].quality)).toEqual([
      "jpeg",
      "webp",
    ]);
  });
});

describe("the flatten rule", () => {
  it("keeps alpha in PNG and WebP and flattens JPEG to pure white", () => {
    expect(keepsAlpha("png")).toBe(true);
    expect(keepsAlpha("webp")).toBe(true);
    expect(keepsAlpha("jpeg")).toBe(false);
    expect(flattenBackground).toBe("#ffffff");
  });
});

describe("the quality value mapping", () => {
  it("spans 0 to 100, starts at 90 and passes the slider's value over 100 to the encoder", () => {
    expect(QUALITY_MIN).toBe(0);
    expect(QUALITY_MAX).toBe(100);
    expect(DEFAULT_QUALITY).toBe(90);
    expect(encoderQuality(0)).toBe(0);
    expect(encoderQuality(90)).toBe(0.9);
    expect(encoderQuality(100)).toBe(1);
  });
});
