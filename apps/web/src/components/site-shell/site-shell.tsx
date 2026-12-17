"use client";

import type { ReactNode } from "react";
import { useSyncExternalStore } from "react";

import { SiteHeader } from "@/components/site-header/site-header";
import { SiteNav } from "@/components/site-nav/site-nav";
import { SiteSidebar } from "@/components/site-sidebar/site-sidebar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { useIsMobile } from "@/hooks/use-mobile/use-mobile";
import { applySidebarState, currentSidebarState, subscribeSidebarState } from "@/lib/sidebar-state";

function subscribeHydration() {
  return () => {};
}

const hydratedOnServer = () => false;
const hydratedOnClient = () => true;
const sidebarOpenOnServer = () => true;
const sidebarOpen = () => currentSidebarState() === "expanded";

/**
 * The site shell: both responsive forms are rendered until hydration so the server HTML
 * matches the CSS-selected form, then only the measured one remains
 * (`apps/web/docs/design/components.md`).
 */
export function SiteShell({ children }: { children: ReactNode }) {
  const isMobile = useIsMobile();
  const hydrated = useSyncExternalStore(subscribeHydration, hydratedOnClient, hydratedOnServer);
  const open = useSyncExternalStore(subscribeSidebarState, sidebarOpen, sidebarOpenOnServer);
  const desktop = !hydrated || !isMobile;
  const mobile = !hydrated || isMobile;

  return (
    <SidebarProvider
      className="min-h-[100dvh]"
      data-slot="page-shell"
      onOpenChange={(next) => applySidebarState(next ? "expanded" : "collapsed")}
      open={open}
    >
      {desktop ? <SiteSidebar /> : null}
      <SidebarInset className="min-w-0" data-slot="site-main">
        <SiteHeader showTrigger={desktop} />
        {mobile ? <SiteNav /> : null}
        {children}
      </SidebarInset>
    </SidebarProvider>
  );
}
