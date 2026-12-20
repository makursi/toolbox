import type { Locale } from "@/lib/locale/locale";

const CROP_SUFFIX = "-裁切";

/**
 * The exported file's name: the source name without its old extension, the crop
 * suffix, and the new extension.
 */
export function outputName(
  sourceName: string,
  extension = "png",
  locale: Locale = "zh-CN",
): string {
  const dot = sourceName.lastIndexOf(".");
  const stem = dot > 0 ? sourceName.slice(0, dot) : sourceName;

  return `${stem}${locale === "zh-CN" ? CROP_SUFFIX : "-crop"}.${extension.replace(/^\./, "")}`;
}
