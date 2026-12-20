import { messages } from "./messages";

export const locales = ["en-GB", "zh-CN"] as const;
export type Locale = (typeof locales)[number];
export const DEFAULT_LOCALE: Locale = "en-GB";
export const LOCALE_COOKIE = "toolbox-locale";

export function resolveLocale(value: string | undefined): Locale {
  return value === "zh-CN" ? "zh-CN" : DEFAULT_LOCALE;
}

const patterns: ReadonlyArray<readonly [RegExp, (...parts: string[]) => string]> = [
  [
    /^这个背景图有 (.+) MB，上限是 (.+) MB。$/,
    (size, limit) => `This background is ${size} MB. The limit is ${limit} MB.`,
  ],
  [
    /^这个字体有 (.+) MB，上限是 (.+) MB。$/,
    (size, limit) => `This font is ${size} MB. The limit is ${limit} MB.`,
  ],
  [
    /^这个文件有 (.+) MB，上限是 (.+) MB。$/,
    (size, limit) => `This file is ${size} MB. The limit is ${limit} MB.`,
  ],
  [/^已添加 (\d+) 张$/, (count) => `${count} added`],
  [/^已生成 (\d+) 个文件$/, (count) => `${count} file${count === "1" ? "" : "s"} generated`],
  [
    /^这张图有 (\d+)×(\d+) 像素，上限是 (.+)。$/,
    (w, h, limit) => `This image is ${w} × ${h} pixels. The limit is ${translate("en-GB", limit)}.`,
  ],
  [/^([\d.]+) 亿像素$/, (n) => `${Number(n) * 100} million pixels`],
  [/^([\d.]+) 万像素$/, (n) => `${Number(n) / 100} million pixels`],
  [/^([\d.]+) 像素$/, (n) => `${n} pixels`],
  [/^移除 (.+)$/, (name) => `Remove ${name}`],
  [/^转换 (\d+) 个文件$/, (count) => `Convert ${count} file${count === "1" ? "" : "s"}`],
  [/^不支持的目标格式：(.+)$/, (format) => `Unsupported output format: ${format}`],
  [/^原图 (\d+) × (\d+)$/, (w, h) => `Original ${w} × ${h}`],
  [
    /^已生成 ([\s\S]+)，(\d+) × (\d+) 像素，(.+) KB。$/,
    (name, w, h, kb) => `Generated ${name}, ${w} × ${h} pixels, ${kb} KB.`,
  ],
  [/^裁切框 (\d+) × (\d+) 像素$/, (w, h) => `Crop ${w} × ${h} pixels`],
  [
    /^这张图有 (\d+) × (\d+) 像素，上限是 ([\d.]+) 万。$/,
    (w, h, n) =>
      `This image is ${w} × ${h} pixels. The limit is ${Number(n) / 100} million pixels.`,
  ],
  [/^已完成 (\d+) \/ (\d+) 页$/, (done, total) => `${done} of ${total} pages complete`],
  [
    /^已拿起第 (\d+) 页，共 (\d+) 页。用上、下方向键移动，按空格键放下。$/,
    (page, total) =>
      `Picked up page ${page} of ${total}. Move with the arrow keys and press Space to drop.`,
  ],
  [
    /^第 (\d+) 页已移到第 (\d+) 位，共 (\d+) 页。$/,
    (page, pos, total) => `Page ${page} moved to position ${pos} of ${total}.`,
  ],
  [
    /^已放下，第 (\d+) 页现在在第 (\d+) 位。$/,
    (page, pos) => `Dropped page ${page} at position ${pos}.`,
  ],
  [
    /^一个列表最多 (\d+) 张图片，这张没有加入。$/,
    (n) => `A list can contain at most ${n} images. This image was not added.`,
  ],
  [
    /^这张图片超过 (\d+) MB 的单张上限，没有加入。$/,
    (n) => `This image exceeds the ${n} MB limit and was not added.`,
  ],
  [
    /^所有图片合计不能超过 (\d+) MB，这张没有加入。$/,
    (n) => `Images must total at most ${n} MB. This image was not added.`,
  ],
  [
    /^这张图片超过 ([\d.]+) 万像素的上限，没有加入。$/,
    (n) => `This image exceeds the ${Number(n) / 100} million pixel limit and was not added.`,
  ],
  [/^第 (\d+) 页$/, (n) => `Page ${n}`],
  [/^宽度 (\d+)%$/, (n) => `Width ${n}%`],
  [/^代码语言：(.+)$/, (value) => `Code language: ${translate("en-GB", value)}`],
];

export function translate<T extends string | null | undefined>(
  locale: Locale,
  value: T,
): T extends string ? string : T;
export function translate(
  locale: Locale,
  value: string | null | undefined,
): string | null | undefined {
  if (locale === "zh-CN" || value === null || value === undefined) return value;
  if (Object.hasOwn(messages, value)) return messages[value];
  for (const [pattern, format] of patterns) {
    const match = pattern.exec(value);
    if (match) return format(...match.slice(1));
  }
  if (/^已添加 \d+ 张，已生成 \d+ 个文件$/.test(value))
    return value
      .split("，")
      .map((part) => translate(locale, part))
      .join(", ");
  if (value.includes(" · "))
    return value
      .split(" · ")
      .map((part) => translate(locale, part))
      .join(" · ");
  return value;
}

export type Translate = <T extends string | null | undefined>(
  value: T,
) => T extends string ? string : T;
