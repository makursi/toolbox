"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { ShellNote } from "@/components/shell-note/shell-note";
import { activeCategory } from "@/lib/active-category";
import { categories, categoryPath } from "@/tools/categories";

/**
 * The narrow-shell `分类` landmark: the six Category definitions in site order, the
 * current Category marked `aria-current="page"` (`apps/web/docs/design/components.md`).
 */

const CATEGORY_LINK =
  "touch-target flex min-h-11 items-center gap-2 rounded-sm border border-transparent px-3 text-sm leading-[1.45] text-foreground no-underline hover:bg-secondary aria-[current=page]:border-primary aria-[current=page]:bg-secondary aria-[current=page]:font-semibold";

export function SiteNav() {
  const pathname = usePathname();
  const current = activeCategory(pathname);

  return (
    <div className="border-b border-b-border px-4 py-2 md:hidden" data-slot="site-nav">
      <nav aria-label="分类" className="flex flex-wrap gap-1">
        {categories.map((category) => (
          <Link
            aria-current={current === category.slug ? "page" : undefined}
            aria-label={category.title}
            className={CATEGORY_LINK}
            data-slot="site-nav-link"
            href={categoryPath(category.slug)}
            key={category.slug}
          >
            <span aria-hidden className={`icon ${category.icon}`} />
            <span className="site-nav-label">{category.title}</span>
          </Link>
        ))}
      </nav>
      <div className="hidden">
        <ShellNote touchTarget={false} />
      </div>
    </div>
  );
}
