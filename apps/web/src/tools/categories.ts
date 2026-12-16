import { tools } from "./registry";
import type { ToolMeta } from "./types";

/**
 * The Categories in site order; each Tool names one of these slugs in its
 * metadata, and its Category page reads that membership from the Tool Registry
 * (`apps/web/docs/adding-a-tool.md`).
 */
export const categories = [
  { slug: "dev", title: "开发工具", icon: "icon-[ph--code-bold]" },
  { slug: "convert", title: "转换工具", icon: "icon-[ph--arrows-left-right-bold]" },
  { slug: "media", title: "媒体工具", icon: "icon-[ph--image-bold]" },
  { slug: "life", title: "生活工具", icon: "icon-[ph--coffee-bold]" },
  { slug: "office", title: "办公工具", icon: "icon-[ph--briefcase-bold]" },
  { slug: "utility", title: "实用工具", icon: "icon-[ph--wrench-bold]" },
] as const;

export type Category = (typeof categories)[number];
export type CategorySlug = Category["slug"];

export function categoryBySlug(slug: string): Category | undefined {
  return categories.find((category) => category.slug === slug);
}

export function categoryPath(slug: string): string {
  return `/categories/${slug}`;
}

export function toolsInCategory(slug: CategorySlug): ToolMeta[] {
  return tools.filter((tool) => tool.category === slug);
}

/** The Category of the Tool with this slug, or undefined when the Registry has none. */
export function categoryOfTool(slug: string): CategorySlug | undefined {
  return tools.find((tool) => tool.slug === slug)?.category;
}

/**
 * The Category `/` redirects to: the first listed Category that holds a Tool, or the first
 * Category when every Category is empty (`apps/web/docs/design/layout.md`).
 */
export function landingCategory(toolList: readonly ToolMeta[] = tools): Category {
  return (
    categories.find((category) => toolList.some((tool) => tool.category === category.slug)) ??
    categories[0]
  );
}
