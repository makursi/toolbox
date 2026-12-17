"use client";

import Image from "next/image";
import Link from "next/link";

import { SiteSidebarTrigger } from "@/components/site-sidebar-trigger/site-sidebar-trigger";
import { ThemeToggle } from "@/components/theme-toggle/theme-toggle";
import { siteName } from "@/lib/site";

/**
 * A slim header inside the main column: the sidebar trigger, the mark and the wordmark
 * as one link home, and the scheme switch. It does not stick and stays under the 80px ceiling
 * (`apps/web/docs/design/components.md`).
 */
export function SiteHeader({ showTrigger }: { showTrigger: boolean }) {
  return (
    <header className="border-b border-b-border" data-slot="site-header">
      <div
        className="mx-auto w-full max-w-[960px] px-4 py-4 md:max-w-none"
        data-slot="site-header-inner"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            {showTrigger ? <SiteSidebarTrigger /> : null}
            <Link
              className="touch-target flex items-center gap-2 text-foreground no-underline"
              href="/"
            >
              <Image alt="" height={28} src="/brand/makursi.png" width={28} />
              <span className="text-base leading-[1.55] font-semibold">{siteName}</span>
            </Link>
          </div>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
