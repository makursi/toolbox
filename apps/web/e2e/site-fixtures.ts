import type { Page } from "@playwright/test";

/**
 * The gate's own site name, description, Categories and Tools, and the page
 * locator the shell and Category specs share. The strings are spelled out here
 * rather than imported from the App, because the gate is the other side of the
 * assertion.
 */

export const SITE_NAME = "白日梦邮报";
export const SITE_DESCRIPTION = "一批单一用途的浏览器小工具。打开就能用。";

export const TOOLS = [
  {
    path: "/tools/image-converter",
    category: "convert",
    title: "图片格式转换",
    description: "在 PNG、JPEG、WebP、AVIF 与 BMP 之间批量互转。",
    story:
      "马库斯将分散的图像资料纳入同一交付流程。面对 PNG、JPEG、WebP、AVIF 与 BMP 等不同格式，她按用途选择转换目标，批量处理后集中下载，为后续排版准备素材。",
  },
  {
    path: "/tools/cover-generator",
    category: "media",
    title: "封面生成器",
    description: "自由组合文字、图标与背景，导出 1:1、4:3、16:9、21:9 封面。",
    story:
      "马库斯的刊物封面进入版式编排阶段。文字、图案与背景在同一画面中确定层次，方形与横向比例分别对应不同展示位置，完成后的设计以 PNG 图像交付。",
  },
  {
    path: "/tools/image-cropper",
    category: "media",
    title: "图片裁切",
    description: "裁切图片，调整比例与方向，导出 PNG、JPEG 或 WebP。",
    story:
      "马库斯在整理现场照片时，将画面范围与图像方向列为首轮校订重点。裁切保留与记录有关的主体，旋转与翻转调整构图，确认比例后导出 PNG、JPEG 或 WebP，供后续编排使用。",
  },
  {
    path: "/tools/image-to-pdf",
    category: "convert",
    title: "图片转 PDF",
    description: "把图片按顺序合成一个 PDF，每页一张。",
    story:
      "马库斯将一组图像资料整理为可连续阅读的 PDF。图片在清单中的次序决定页序，每张图片独立成页，页面方向随原图调整，使分散的记录形成一份有序文档。",
  },
  {
    path: "/tools/rich-text-editor",
    category: "office",
    title: "富文本编辑器",
    description: "写一份带标题与段落的文档，排版后导出带走。",
    story:
      "马库斯的调查手稿进入编辑阶段。标题、段落、列表与插图被编入同一文档，重点内容通过标记建立阅读层次；稿件整理完成后，可导出为 Markdown 或 HTML，进入后续发布流程。",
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
