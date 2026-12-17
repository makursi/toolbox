"use client";

import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/ui/sidebar";

/** The site Button that toggles the official Sidebar through its context. */
export function SiteSidebarTrigger() {
  const { open, toggleSidebar } = useSidebar();

  return (
    <Button
      aria-expanded={open}
      aria-label="切换分类侧栏"
      className="touch-target hidden size-7 rounded-sm text-foreground hover:bg-secondary md:inline-flex"
      data-slot="site-sidebar-trigger"
      onClick={toggleSidebar}
      size="icon"
      type="button"
      variant="ghost"
    >
      <span aria-hidden className="icon icon-[ph--sidebar-simple-bold] size-4" />
    </Button>
  );
}
