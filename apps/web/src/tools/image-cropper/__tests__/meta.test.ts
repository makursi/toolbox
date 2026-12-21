import { describe, expect, it } from "vitest";

import { meta } from "../meta";

describe("the Image cropper registry entry", () => {
  it("carries the approved identity and the story photograph", () => {
    expect(meta).toEqual({
      slug: "image-cropper",
      title: "图片裁切",
      category: "media",
      cover: "/tools/image-cropper/story.jpg",
      story:
        "马库斯在整理现场照片时，将画面范围与图像方向列为首轮校订重点。裁切保留与记录有关的主体，旋转与翻转调整构图，确认比例后导出 PNG、JPEG 或 WebP，供后续编排使用。",
      description: "裁切图片，调整比例与方向，导出 PNG、JPEG 或 WebP。",
    });
  });
});
