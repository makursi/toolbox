import type { Page } from "@playwright/test";

/**
 * The gate's own site name, description, Categories and Tools, and the page
 * locator the shell and Category specs share. The strings are spelled out here
 * rather than imported from the App, because the gate is the other side of the
 * assertion.
 */

export const SITE_NAME = "马库斯的大书箱";
export const SITE_DESCRIPTION = "一批单一用途的浏览器小工具。打开就能用。";

export const TOOLS = [
  {
    path: "/tools/image-converter",
    category: "convert",
    title: "图片格式转换",
    description: "在 PNG、JPEG、WebP、AVIF 与 BMP 之间批量互转。",
  },
  {
    path: "/tools/cover-generator",
    category: "media",
    title: "封面生成器",
    description: "自由组合文字、图标与背景，导出 1:1、4:3、16:9、21:9 封面。",
  },
  {
    path: "/tools/image-cropper",
    category: "media",
    title: "图片裁切",
    description: "裁切图片，调整比例与方向，导出 PNG、JPEG 或 WebP。",
  },
  {
    path: "/tools/image-to-pdf",
    category: "convert",
    title: "图片转 PDF",
    description: "把图片按顺序合成一个 PDF，每页一张。",
  },
  {
    path: "/tools/rich-text-editor",
    category: "office",
    title: "富文本编辑器",
    description: "写一份带标题与段落的文档，排版后导出带走。",
  },
] as const;

export const CATEGORIES = [
  { slug: "dev", title: "开发工具" },
  { slug: "convert", title: "转换工具" },
  { slug: "media", title: "媒体工具" },
  { slug: "life", title: "生活工具" },
  { slug: "office", title: "办公工具" },
  { slug: "utility", title: "实用工具" },
] as const;

export function main(page: Page) {
  return page.locator('[data-slot="site-main"]');
}
