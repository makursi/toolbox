"use client";

import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/ui/sidebar";

/** The site Button that toggles the official Sidebar through its context. */
export function SiteSidebarTrigger() {
  const { isMobile, open, openMobile, toggleSidebar } = useSidebar();

  return (
    <Button
      aria-expanded={isMobile ? openMobile : open}
      aria-label="切换分类侧栏"
      className="touch-target inline-flex size-7 rounded-sm text-foreground hover:bg-secondary"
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
