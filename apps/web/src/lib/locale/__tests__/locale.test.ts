import { describe, expect, it } from "vitest";

import { resolveLocale, translate } from "../locale";

describe("publication locales", () => {
  it("defaults to British English and accepts only the two supported locales", () => {
    expect(resolveLocale(undefined)).toBe("en-GB");
    expect(resolveLocale("en-US")).toBe("en-GB");
    expect(resolveLocale("zh-CN")).toBe("zh-CN");
  });

  it("keeps Chinese source text and translates English labels", () => {
    expect(translate("zh-CN", "背景颜色")).toBe("背景颜色");
    expect(translate("en-GB", "背景颜色")).toBe("Background colour");
  });

  it("translates dynamic statuses without changing a visitor's filename", () => {
    expect(translate("en-GB", "已添加 3 张，已生成 1 个文件")).toBe("3 added, 1 file generated");
    expect(translate("en-GB", "移除 图片.jpg")).toBe("Remove 图片.jpg");
    expect(translate("en-GB", "已生成 我的照片.png，20 × 30 像素，1 KB。")).toBe(
      "Generated 我的照片.png, 20 × 30 pixels, 1 KB.",
    );
    expect(translate("en-GB", "这张图有 100×200 像素，上限是 4000 万像素。")).toBe(
      "This image is 100 × 200 pixels. The limit is 40 million pixels.",
    );
  });
});
