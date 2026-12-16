"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { categories, categoryPath } from "@/tools/categories";
import { tools } from "@/tools/registry";

/**
 * The `分类` landmark on every route: the six Category definitions in site order, with
 * the current Category marked `aria-current="page"`
 * (`apps/web/docs/design/components.md`).
 */

const CATEGORY_LINK =
  "touch-target flex min-h-11 items-center gap-2 rounded-sm border border-transparent px-3 text-sm leading-[1.45] text-foreground no-underline hover:bg-secondary aria-[current=page]:border-primary aria-[current=page]:bg-secondary aria-[current=page]:font-semibold";

function activeCategory(pathname: string): string | null {
  const [, section, slug, extra] = pathname.split("/");
  if (slug === undefined || extra !== undefined) return null;
  if (section === "categories") {
    return categories.some((category) => category.slug === slug) ? slug : null;
  }
  if (section === "tools") {
    return tools.find((tool) => tool.slug === slug)?.category ?? null;
  }
  return null;
}

export function SiteNav() {
  const pathname = usePathname();
  const current = activeCategory(pathname);

  return (
    <nav
      aria-label="分类"
      className="flex flex-wrap gap-1 border-b border-b-border px-4 py-2 xl:sticky xl:top-0 xl:h-dvh xl:w-[220px] xl:shrink-0 xl:flex-col xl:flex-nowrap xl:overflow-y-auto xl:border-r xl:border-b-0 xl:border-r-border xl:py-6"
      data-slot="site-nav"
    >
      {categories.map((category) => (
        <Link
          aria-current={current === category.slug ? "page" : undefined}
          className={CATEGORY_LINK}
          data-slot="site-nav-link"
          href={categoryPath(category.slug)}
          key={category.slug}
        >
          <span aria-hidden className={`icon ${category.icon}`} />
          {category.title}
        </Link>
      ))}
    </nav>
  );
}
