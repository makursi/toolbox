import Link from "next/link";

import { Button } from "@/components/ui/button";
import { translate } from "@/lib/locale/locale";
import { getLocale } from "@/lib/locale/server-locale";

/**
 * The page for a URL this site does not serve: what happened, why it probably happened,
 * and one way out. Next renders it inside the root layout, so the header, the theme and
 * both colour schemes come along for free
 * (`apps/web/docs/design/components.md`).
 */

export async function generateMetadata() {
  return { title: translate(await getLocale(), "没有这个页面") };
}

export default async function NotFound() {
  const locale = await getLocale();
  return (
    /*
     * `data-slot` is an anchor, not a style and not behaviour: this page is part of the
     * frame and both Instruments have to address it
     * (`apps/web/docs/design/components.md`).
     */
    <div
      className="mx-auto w-full max-w-[960px] px-4 py-10 text-center sm:py-16"
      data-slot="not-found"
    >
      <div className="reveal flex flex-col items-center gap-2.5">
        <p className="department">404</p>
        <h1 className="publication-title text-[34px] leading-[1.3]">
          {translate(locale, "没有这个页面")}
        </h1>
        <p className="max-w-[560px] text-base leading-[1.55] text-muted-foreground">
          {translate(
            locale,
            "你打开的地址不在这里。可能是链接写错了，也可能是这个页面已经不存在了。",
          )}
        </p>
        <Button
          asChild
          className="touch-target mt-4 h-[42px] border border-transparent px-[22px] text-base font-semibold"
        >
          <Link href="/">{translate(locale, "回到首页")}</Link>
        </Button>
      </div>
    </div>
  );
}
