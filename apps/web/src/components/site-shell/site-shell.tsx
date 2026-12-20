import type { ReactNode } from "react";

import { SiteHeader } from "@/components/site-header/site-header";

export function SiteShell({ children }: { children: ReactNode }) {
  return (
    <div data-slot="page-shell" className="flex min-h-[100dvh] flex-col">
      <SiteHeader />
      <main data-slot="site-main" className="flex min-w-0 flex-1 flex-col">
        {children}
      </main>
    </div>
  );
}
