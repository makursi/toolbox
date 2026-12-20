"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { LanguageToggle } from "@/components/language-toggle/language-toggle";
import { ThemeToggle } from "@/components/theme-toggle/theme-toggle";
import { activeCategory } from "@/lib/active-category";
import { useLocale } from "@/lib/locale/locale-provider";
import { siteName } from "@/lib/site";
import { categories, categoryPath } from "@/tools/categories";
import { tools } from "@/tools/registry";

export function SiteHeader() {
  const { locale, t } = useLocale();
  const path = usePathname();
  const current = activeCategory(path);
  const front = path === "/";
  const nameplate = (
    <Link className="touch-target nameplate" href="/">
      {t(siteName)}
    </Link>
  );
  return (
    <header className={front ? "masthead edition" : "masthead"} data-slot="site-header">
      <div className="mast-row" data-slot="site-header-inner">
        {front && (
          <div className="edition-details">
            <span className="edition-kicker">{t("马库斯的调查小记")}</span>
            <span>
              {locale === "zh-CN"
                ? `${categories.length} 个栏目 · ${tools.length} 款工具`
                : `${categories.length} sections · ${tools.length} tools`}
            </span>
          </div>
        )}
        {front ? (
          <div className="title-block">
            <h1>{nameplate}</h1>
            {locale === "zh-CN" && <span lang="en-GB">The Daydream Post</span>}
          </div>
        ) : (
          nameplate
        )}
        <div className="reading">
          <LanguageToggle />
          <ThemeToggle />
        </div>
      </div>
      <nav aria-label={t("分类")} data-slot="site-nav">
        {categories.map((category) => (
          <Link
            key={category.slug}
            href={categoryPath(category.slug)}
            className="touch-target"
            data-slot="site-nav-link"
            aria-current={current === category.slug ? "page" : undefined}
          >
            {t(category.title)}
          </Link>
        ))}
      </nav>
    </header>
  );
}
