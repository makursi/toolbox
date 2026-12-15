"use client";

import { usePathname } from "next/navigation";

/**
 * The last line of every page: the default mark, and the editor's exception on its own
 * route. The route is read here rather than passed down because a layout does not learn
 * its pathname, and `usePathname` resolves during the static render of a route, so the
 * first paint already names the right footer
 * (`apps/web/docs/design/components.md`,
 * `docs/adr/0021-the-rich-text-editor-uploads-its-pictures.md`).
 */

const SITE_MARK = "本地运行";

const EDITOR_EXCEPTION = "文档在本机，插入的图片上传到本站。";

const EDITOR_PATH = "/tools/rich-text-editor";

export function SiteFooter() {
  const pathname = usePathname();

  return (
    <footer className="mt-8 border-t border-t-border" data-slot="site-footer">
      <div className="mx-auto w-full max-w-[960px] px-4 py-5">
        <p className="text-xs leading-[1.4] text-muted-foreground">
          {pathname === EDITOR_PATH ? (
            EDITOR_EXCEPTION
          ) : (
            <>
              <span aria-hidden className="icon mr-1.5 icon-[ph--shield-check-bold] text-[14px]" />
              {SITE_MARK}
            </>
          )}
        </p>
      </div>
    </footer>
  );
}
