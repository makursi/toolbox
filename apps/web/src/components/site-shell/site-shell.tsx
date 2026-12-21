"use client";

import type { ReactNode } from "react";
import { useSyncExternalStore } from "react";

import { SiteHeader } from "@/components/site-header/site-header";
import { SiteSidebar } from "@/components/site-sidebar/site-sidebar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { applySidebarState, currentSidebarState, subscribeSidebarState } from "@/lib/sidebar-state";

const sidebarOpenOnServer = () => true;
const sidebarOpen = () => currentSidebarState() === "expanded";

/**
 * The site shell: the official Sidebar in its desktop and mobile forms, driven by the
 * remembered desktop state (`apps/web/docs/design/components.md`).
 */
export function SiteShell({ children }: { children: ReactNode }) {
  const open = useSyncExternalStore(subscribeSidebarState, sidebarOpen, sidebarOpenOnServer);

  return (
    <SidebarProvider
      className="min-h-[100dvh]"
      data-slot="page-shell"
      onOpenChange={(next) => applySidebarState(next ? "expanded" : "collapsed")}
      open={open}
    >
      <SiteSidebar />
      <SidebarInset className="min-w-0" data-slot="site-main">
        <SiteHeader />
        {children}
      </SidebarInset>
    </SidebarProvider>
  );
}
