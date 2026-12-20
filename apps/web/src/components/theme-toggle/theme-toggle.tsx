"use client";

import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { applyScheme, currentScheme, watchSystemScheme } from "@/lib/color-scheme";
import { useLocale } from "@/lib/locale/locale-provider";

/**
 * A two-state switch between the light and the dark scheme: the icons and the words that
 * name them are both in the markup, and the stylesheet decides which pair is live
 * (`apps/web/docs/design/colour.md`).
 */
export function ThemeToggle() {
  const { t } = useLocale();
  useEffect(() => watchSystemScheme(), []);

  return (
    <Button
      className="touch-target size-11 rounded-none border-[var(--site-hairline)] bg-transparent px-2 text-sm leading-none font-semibold text-foreground hover:bg-secondary dark:bg-transparent dark:hover:bg-secondary"
      data-slot="theme-toggle"
      onClick={() => applyScheme(currentScheme() === "dark" ? "light" : "dark")}
      variant="outline"
    >
      <span className="theme-toggle-light">
        <span aria-hidden className="icon icon-[ph--moon-bold]" />
        <span className="sr-only">{t("切换到深色")}</span>
      </span>
      <span className="theme-toggle-dark">
        <span aria-hidden className="icon icon-[ph--sun-bold]" />
        <span className="sr-only">{t("切换到浅色")}</span>
      </span>
    </Button>
  );
}
