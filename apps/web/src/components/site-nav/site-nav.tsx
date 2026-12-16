"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";

import { ShellNote } from "@/components/shell-note/shell-note";
import {
  applySidebarState,
  currentSidebarState,
  subscribeSidebarState,
} from "@/components/site-nav/sidebar-state";
import { Button } from "@/components/ui/button";
import { categories, categoryPath } from "@/tools/categories";
import { tools } from "@/tools/registry";

/**
 * The `分类` landmark on every route: the six Category definitions in site order, the
 * wide sidebar's collapse toggle, and the current Category marked `aria-current="page"`
 * (`apps/web/docs/design/components.md`).
 */

const CATEGORY_LINK =
  "touch-target flex min-h-11 items-center gap-2 rounded-sm border border-transparent px-3 text-sm leading-[1.45] text-foreground no-underline hover:bg-secondary aria-[current=page]:border-primary aria-[current=page]:bg-secondary aria-[current=page]:font-semibold";

const SIDEBAR_TOGGLE_LABEL = "切换分类侧栏";

const sidebarExpandedOnServer = () => false;
const sidebarCollapsed = () => currentSidebarState() === "collapsed";

function toggleCollapsed() {
  const next = currentSidebarState() === "collapsed" ? "expanded" : "collapsed";
  applySidebarState(next);
}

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
  const collapsed = useSyncExternalStore(
    subscribeSidebarState,
    sidebarCollapsed,
    sidebarExpandedOnServer,
  );

  return (
    <div
      className="border-b border-b-border px-4 py-2 xl:sticky xl:top-0 xl:flex xl:h-dvh xl:w-[220px] xl:shrink-0 xl:flex-col xl:flex-nowrap xl:border-r xl:border-b-0 xl:border-r-border xl:px-0 xl:py-0"
      data-slot="site-nav"
    >
      <nav
        aria-label="分类"
        className="flex flex-wrap gap-1 xl:min-h-0 xl:flex-1 xl:flex-col xl:flex-nowrap xl:overflow-y-auto xl:py-6"
      >
        <Button
          aria-expanded={!collapsed}
          aria-label={SIDEBAR_TOGGLE_LABEL}
          className="touch-target hidden size-11 rounded-sm text-foreground hover:bg-secondary xl:inline-flex"
          onClick={toggleCollapsed}
          size="icon"
          type="button"
          variant="ghost"
        >
          <span aria-hidden className="icon icon-[ph--sidebar-simple-bold]" />
        </Button>
        {categories.map((category) => (
          <Link
            aria-current={current === category.slug ? "page" : undefined}
            aria-label={category.title}
            className={CATEGORY_LINK}
            data-slot="site-nav-link"
            href={categoryPath(category.slug)}
            key={category.slug}
            title={collapsed ? category.title : undefined}
          >
            <span aria-hidden className={`icon ${category.icon}`} />
            <span className="site-nav-label">{category.title}</span>
          </Link>
        ))}
      </nav>
      <ShellNote collapsed={collapsed} />
    </div>
  );
}
