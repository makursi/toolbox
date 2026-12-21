"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { ShellNote } from "@/components/shell-note/shell-note";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { activeCategory } from "@/lib/active-category";
import { categories, categoryPath } from "@/tools/categories";

const MOBILE_TITLE = "分类侧栏";
const MOBILE_DESCRIPTION = "选择要浏览的分类。";
const MOBILE_CLOSE = "关闭分类侧栏";

/**
 * The Category sidebar: the official Sidebar in its desktop and mobile forms, with the
 * active Category marked `aria-current="page"`
 * (`apps/web/docs/design/components.md`).
 */
export function SiteSidebar() {
  const pathname = usePathname();
  const current = activeCategory(pathname);
  const { isMobile, setOpenMobile, state } = useSidebar();
  const collapsed = state === "collapsed" && !isMobile;

  return (
    <Sidebar
      className="border-sidebar-border"
      collapsible="icon"
      data-slot="site-nav"
      mobileCloseLabel={MOBILE_CLOSE}
      mobileDescription={MOBILE_DESCRIPTION}
      mobileTitle={MOBILE_TITLE}
    >
      <SidebarContent className="py-4">
        <nav aria-label="分类">
          <SidebarGroup className="p-2">
            <SidebarGroupContent>
              <SidebarMenu>
                {categories.map((category) => (
                  <SidebarMenuItem key={category.slug}>
                    <SidebarMenuButton
                      asChild
                      className="touch-target min-h-11 border border-transparent group-data-[collapsible=icon]:overflow-visible aria-[current=page]:border-primary aria-[current=page]:bg-secondary aria-[current=page]:font-semibold"
                      data-slot="site-nav-link"
                      isActive={current === category.slug}
                    >
                      <Link
                        aria-current={current === category.slug ? "page" : undefined}
                        aria-label={category.title}
                        href={categoryPath(category.slug)}
                        onClick={() => {
                          if (isMobile) setOpenMobile(false);
                        }}
                        title={collapsed ? category.title : undefined}
                      >
                        <span aria-hidden className={`icon ${category.icon}`} />
                        <span className="site-nav-label group-data-[collapsible=icon]:hidden">
                          {category.title}
                        </span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </nav>
      </SidebarContent>
      <SidebarFooter className="p-0">
        <ShellNote collapsed={collapsed} />
      </SidebarFooter>
    </Sidebar>
  );
}
