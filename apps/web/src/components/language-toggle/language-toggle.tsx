"use client";

import { Button } from "@/components/ui/button";
import { useLocale } from "@/lib/locale/locale-provider";

export function LanguageToggle() {
  const { locale, setLocale } = useLocale();
  const english = locale === "en-GB";
  return (
    <Button
      className="touch-target rounded-[8px]"
      size="sm"
      data-slot="language-toggle"
      onClick={() => setLocale(english ? "zh-CN" : "en-GB")}
      type="button"
      variant="outline"
    >
      <span aria-hidden data-icon="inline-start" className="icon icon-[ph--translate-bold]" />
      <span lang={english ? "zh-CN" : "en-GB"}>{english ? "简体中文" : "English"}</span>
    </Button>
  );
}
