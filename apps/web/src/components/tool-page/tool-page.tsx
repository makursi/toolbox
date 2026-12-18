import { cn } from "cn";
import type { Metadata } from "next";
import type { ReactNode } from "react";

import { shareMetadata } from "@/lib/site";
import type { ToolMeta } from "@/tools/types";

/**
 * One shell every Tool page shares, a component rather than a route layout so
 * the Tool Registry stays data and importing it cannot pull a Tool's client
 * code (`apps/web/docs/adding-a-tool.md`).
 */

/**
 * A Tool page's metadata, with the site identity spread back in: a page's `metadata`
 * replaces the fields it inherits whole (`apps/web/docs/adding-a-tool.md`).
 */
export function toolMetadata(meta: ToolMeta): Metadata {
  return {
    title: meta.title,
    description: meta.description,
    ...shareMetadata(meta.title, meta.description),
  };
}

export function ToolPage({
  meta,
  children,
  fill = false,
}: {
  meta: ToolMeta;
  children: ReactNode;
  fill?: boolean;
}) {
  return (
    <div
      className={cn(
        "mx-auto w-full max-w-[960px] px-4 py-10 sm:py-16 md:mx-0 xl:max-w-none",
        fill && "flex flex-1 flex-col",
      )}
      data-slot="tool-page"
    >
      <div className="reveal flex flex-col gap-2.5">
        <h1 className="text-[34px] leading-[1.3] font-semibold">{meta.title}</h1>
      </div>

      {children}
    </div>
  );
}
