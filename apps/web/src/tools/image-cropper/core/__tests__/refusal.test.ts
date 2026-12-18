import { describe, expect, it } from "vitest";

import {
  animatedImageSentence,
  damagedImageSentence,
  notAnImageSentence,
  unsupportedFormatSentence,
} from "@/tools/image-cropper/core/refusal";

describe("the Image cropper's refusals", () => {
  it("names the accepted formats in the unsupported-format sentence", () => {
    expect(unsupportedFormatSentence).toBe(
      "这个格式的图片暂时不支持，请换成 JPEG、PNG 或 WebP 的图片。",
    );
  });

  it("has its own sentence for a file that is not an image", () => {
    expect(notAnImageSentence).toBe("这个文件不是图片，换一个再试。");
  });

  it("has its own sentence for a damaged image", () => {
    expect(damagedImageSentence).toBe("这张图片已经损坏，读不出来，换一张再试。");
  });

  it("has its own sentence for an animated image", () => {
    expect(animatedImageSentence).toBe("这张图是动图，只能裁静态图。");
  });

  it("keeps the four sentences distinct", () => {
    const sentences = [
      unsupportedFormatSentence,
      notAnImageSentence,
      damagedImageSentence,
      animatedImageSentence,
    ];

    expect(new Set(sentences).size).toBe(4);
    for (const sentence of sentences) {
      expect(sentence).not.toMatch(/[—–·]/);
    }
  });
});
