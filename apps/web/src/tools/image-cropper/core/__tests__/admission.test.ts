import { describe, expect, it } from "vitest";

import { admitDecodedSize, admitFile, type Candidate } from "@/tools/image-cropper/core/admission";
import type { ImageHeader } from "@/tools/image-cropper/core/image-header";
import type { ExifOrientation } from "@/tools/image-cropper/core/orientation";

const MB = 1024 * 1024;

const NOT_IMAGE = "这个文件不是图片，换一个再试。";
const UNSUPPORTED = "这个格式的图片暂时不支持，请换成 JPEG、PNG 或 WebP 的图片。";
const DAMAGED = "这张图片已经损坏，读不出来，换一张再试。";
const ANIMATED = "这张图是动图，只能裁静态图。";
const TOO_LARGE = "这个文件有 25 MB，上限是 20 MB。";
const TOO_MANY_PIXELS = "这张图有 10000 × 5000 像素，上限是 4000 万。";

function header(width: number, height: number, orientation: ExifOrientation = 1): ImageHeader {
  return { size: { width, height }, orientation };
}

function candidate(overrides: Partial<Candidate> = {}): Candidate {
  return {
    size: 1000,
    format: "jpeg",
    header: header(100, 100),
    animated: false,
    ...overrides,
  };
}

describe("admitFile", () => {
  it("takes JPEG, PNG and WebP and hands back the format the bytes named", () => {
    for (const format of ["jpeg", "png", "webp"] as const) {
      const decision = admitFile(candidate({ format }));
      expect(decision.ok).toBe(true);
      if (decision.ok) expect(decision.format).toBe(format);
    }
  });

  it("reports the upright size from the header and its orientation", () => {
    const decision = admitFile(candidate({ header: header(96, 128, 6) }));

    expect(decision).toEqual({
      ok: true,
      format: "jpeg",
      size: { width: 128, height: 96 },
      orientation: 6,
    });
  });

  it("refuses every recognised format this Tool does not take with one sentence", () => {
    for (const format of ["avif", "bmp", "gif", "heic"] as const) {
      const decision = admitFile(candidate({ format }));
      expect(decision).toEqual({ ok: false, message: UNSUPPORTED });
    }
  });

  it("refuses a file whose bytes are not an image at all", () => {
    expect(admitFile(candidate({ format: null }))).toEqual({ ok: false, message: NOT_IMAGE });
  });

  it("refuses an animated picture before trusting its header", () => {
    expect(admitFile(candidate({ animated: true, header: null }))).toEqual({
      ok: false,
      message: ANIMATED,
    });
  });

  it("refuses a recognised image whose header cannot say how big it is", () => {
    expect(admitFile(candidate({ header: null }))).toEqual({ ok: false, message: DAMAGED });
  });

  it("refuses a file over 20 MB with its real size, and takes one of exactly 20 MB", () => {
    expect(admitFile(candidate({ size: 25 * MB }))).toEqual({
      ok: false,
      message: TOO_LARGE,
    });
    expect(admitFile(candidate({ size: 20 * MB })).ok).toBe(true);
  });

  it("refuses a picture over 40 M pixels from its header, and takes exactly 40 M", () => {
    expect(admitFile(candidate({ header: header(10_000, 5000) }))).toEqual({
      ok: false,
      message: TOO_MANY_PIXELS,
    });
    expect(admitFile(candidate({ header: header(8000, 5000) })).ok).toBe(true);
  });

  it("asks the format first, then the file size, then animation and the header", () => {
    expect(admitFile(candidate({ format: null, size: 25 * MB }))).toEqual({
      ok: false,
      message: NOT_IMAGE,
    });
    expect(admitFile(candidate({ format: "gif", size: 25 * MB }))).toEqual({
      ok: false,
      message: UNSUPPORTED,
    });
    expect(admitFile(candidate({ size: 25 * MB, animated: true, header: null }))).toEqual({
      ok: false,
      message: TOO_LARGE,
    });
    expect(admitFile(candidate({ animated: true, header: null }))).toEqual({
      ok: false,
      message: ANIMATED,
    });
  });
});

describe("admitDecodedSize", () => {
  it("takes exactly 40 million decoded pixels", () => {
    expect(admitDecodedSize({ width: 8000, height: 5000 })).toBeNull();
  });

  it("repeats the pixel guard on the decoded bitmap's real size", () => {
    expect(admitDecodedSize({ width: 10_000, height: 5000 })).toBe(TOO_MANY_PIXELS);
  });
});
