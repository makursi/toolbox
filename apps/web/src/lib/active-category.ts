import { categories, categoryOfTool } from "@/tools/categories";

/** The Category a pathname belongs to, or null when none does. */
export function activeCategory(pathname: string): string | null {
  const [, section, slug, extra] = pathname.split("/");
  if (slug === undefined || extra !== undefined) return null;
  if (section === "categories") {
    return categories.some((category) => category.slug === slug) ? slug : null;
  }
  if (section === "tools") {
    return categoryOfTool(slug) ?? null;
  }
  return null;
}
