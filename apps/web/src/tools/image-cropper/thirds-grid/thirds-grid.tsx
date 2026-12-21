"use client";

import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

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
  return (
    <section className="flex items-center justify-between gap-4" data-slot="cropper-thirds">
      <Label htmlFor="cropper-thirds-grid">{thirdsLabel}</Label>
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
