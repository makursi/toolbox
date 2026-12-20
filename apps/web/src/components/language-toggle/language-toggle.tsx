"use client";

import { Button } from "@/components/ui/button";
import { useLocale } from "@/lib/locale/locale-provider";

export function LanguageToggle() {
  const { locale, setLocale } = useLocale();
  const english = locale === "en-GB";
  return (
    <Button
      className="touch-target min-h-11 rounded-none border-[var(--site-hairline)] bg-transparent px-2 text-xs font-semibold hover:bg-secondary"
      data-slot="language-toggle"
      onClick={() => setLocale(english ? "zh-CN" : "en-GB")}
      type="button"
      variant="outline"
    >
      <span lang={english ? "zh-CN" : "en-GB"}>{english ? "简体中文" : "English"}</span>
    </Button>
  );
}
