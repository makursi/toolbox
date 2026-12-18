import { describe, expect, it } from "vitest";

import {
  fileTooLargeSentence,
  imageTooManyPixelsSentence,
  MAX_IMAGE_BYTES,
  MAX_IMAGE_MEGABYTES,
  MAX_IMAGE_PIXELS,
} from "@/tools/image-cropper/core/limits";

const MB = 1024 * 1024;

describe("the Image cropper's input limits", () => {
  it("allows 20 MB and 40 million pixels per picture", () => {
    expect(MAX_IMAGE_MEGABYTES).toBe(20);
    expect(MAX_IMAGE_BYTES).toBe(20 * MB);
    expect(MAX_IMAGE_PIXELS).toBe(40_000_000);
  });

  it("names the file's real size and the limit in MB", () => {
    expect(fileTooLargeSentence(25 * MB)).toBe("这个文件有 25 MB，上限是 20 MB。");
    expect(fileTooLargeSentence(20 * MB + 1)).toBe("这个文件有 20.1 MB，上限是 20 MB。");
    expect(fileTooLargeSentence(100 * MB)).toBe("这个文件有 100 MB，上限是 20 MB。");
  });

  it("names the picture's real dimensions and the limit in 万像素", () => {
    expect(imageTooManyPixelsSentence(10_000, 5000)).toBe(
      "这张图有 10000 × 5000 像素，上限是 4000 万。",
    );
    expect(imageTooManyPixelsSentence(8000, 5001)).toBe(
      "这张图有 8000 × 5001 像素，上限是 4000 万。",
    );
  });
});
