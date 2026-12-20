import { describe, expect, it } from "vitest";

import { meta } from "../meta";

describe("the Image cropper registry entry", () => {
  it("carries the approved identity and the story photograph", () => {
    expect(meta).toEqual({
      slug: "image-cropper",
      title: "图片裁切",
      category: "media",
      cover: "/tools/image-cropper/story.jpg",
      headline: "百叶窗后发现线索",
      story:
        "百叶窗后竟藏着一条线索！马库斯转正照片，选好裁切比例，剪去多余边角，只留下值得仔细阅读的那一部分。",
      description: "裁切图片，调整比例与方向，导出 PNG、JPEG 或 WebP。",
    });
  });
});
