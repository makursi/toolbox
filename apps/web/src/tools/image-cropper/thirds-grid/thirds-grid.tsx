"use client";

import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useLocale } from "@/lib/locale/locale-provider";

import { thirdsLabel } from "../core/hints";

export function ThirdsGrid({
  disabled = false,
  thirds,
  onThirdsChange,
}: {
  disabled?: boolean;
  thirds: boolean;
  onThirdsChange: (thirds: boolean) => void;
}) {
  const { t } = useLocale();
  return (
    <section className="flex items-center justify-between gap-4" data-slot="cropper-thirds">
      <Label htmlFor="cropper-thirds-grid">{t(thirdsLabel)}</Label>
      <Switch
        checked={thirds}
        className="touch-target"
        disabled={disabled}
        id="cropper-thirds-grid"
        onCheckedChange={onThirdsChange}
      />
    </section>
  );
}
