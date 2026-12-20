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
    headline: "基金会照片格式告急",
    story:
      "基金会送来一叠格式各异的照片，PNG、JPEG 和 WebP 混在一起。马库斯将它们批量转成统一格式，终于能向霍夫曼女士交差了！",
  },
  {
    path: "/tools/cover-generator",
    category: "media",
    title: "封面生成器",
    description: "自由组合文字、图标与背景，导出 1:1、4:3、16:9、21:9 封面。",
    headline: "新刊封面付印在即",
    story:
      "邮报即将付印，马库斯为新刊挑选背景、排上标题与图案，又试了几种封面比例。“这下有人愿意翻开它了吗？”",
  },
  {
    path: "/tools/image-cropper",
    category: "media",
    title: "图片裁切",
    description: "裁切图片，调整比例与方向，导出 PNG、JPEG 或 WebP。",
    headline: "百叶窗后发现线索",
    story:
      "百叶窗后竟藏着一条线索！马库斯转正照片，选好裁切比例，剪去多余边角，只留下值得仔细阅读的那一部分。",
  },
  {
    path: "/tools/image-to-pdf",
    category: "convert",
    title: "图片转 PDF",
    description: "把图片按顺序合成一个 PDF，每页一张。",
    headline: "维也纳照片装订成册",
    story:
      "维也纳调查结束，马库斯桌上堆着散落的照片。她将它们排好顺序，每张编入一页，合成一本 PDF，终于有空读小说了。",
  },
  {
    path: "/tools/rich-text-editor",
    category: "office",
    title: "富文本编辑器",
    description: "写一份带标题与段落的文档，排版后导出带走。",
    headline: "深夜手稿完成排版",
    story:
      "深夜，马库斯将奇闻写入笔记，补上标题与插图，标记重要线索。排好版后，她将稿件导出，准备寄给编辑部。",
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
