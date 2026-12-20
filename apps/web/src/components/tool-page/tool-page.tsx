import { cn } from "cn";
import type { Metadata } from "next";
import type { ReactNode } from "react";

import { translate } from "@/lib/locale/locale";
import { getLocale } from "@/lib/locale/server-locale";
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
export async function toolMetadata(meta: ToolMeta): Promise<Metadata> {
  const locale = await getLocale();
  const title = translate(locale, meta.title);
  const description = translate(locale, meta.description);
  return {
    title,
    description,
    ...shareMetadata(title, description, locale),
  };
}

export async function ToolPage({
  meta,
  children,
  fill = false,
}: {
  meta: ToolMeta;
  children: ReactNode;
  fill?: boolean;
}) {
  const locale = await getLocale();
  return (
    <div
      className={cn(
        "mx-auto w-full max-w-[960px] px-4 pt-5 pb-10 sm:pb-16 xl:max-w-none",
        fill && "flex flex-1 flex-col",
      )}
      data-slot="tool-page"
    >
      <div className="reveal flex flex-col gap-2.5">
        <h1 className="publication-title text-[34px] leading-[1.3]">
          {translate(locale, meta.title)}
        </h1>
        {meta.slug === "rich-text-editor" && (
          <p role="note" className="text-sm text-muted-foreground">
            {translate(locale, "插入的图片上传到本站。")}
          </p>
        )}
      </div>

      {children}
    </div>
  );
}
