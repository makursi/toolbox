import { describe, expect, it } from "vitest";

import { meta } from "../meta";

describe("the Image cropper registry entry", () => {
  it("carries the approved identity and the existing cover", () => {
    expect(meta).toEqual({
      slug: "image-cropper",
      title: "图片裁切",
      category: "media",
      cover: "/tools/image-cropper/cover.jpg",
      description: "裁切图片，调整比例与方向，导出 PNG、JPEG 或 WebP。",
    });
  });
});
