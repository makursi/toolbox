"use client";

import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useLocale } from "@/lib/locale/locale-provider";

import { circleAvatarLabel } from "../core/hints";

export function CircleAvatar({
  disabled = false,
  circle,
  onCircleChange,
}: {
  disabled?: boolean;
  circle: boolean;
  onCircleChange: (circle: boolean) => void;
}) {
  const { t } = useLocale();
  return (
    <section className="flex items-center justify-between gap-4" data-slot="cropper-circle">
      <Label htmlFor="cropper-circle-avatar">{t(circleAvatarLabel)}</Label>
      <Switch
        checked={circle}
        className="touch-target"
        disabled={disabled}
        id="cropper-circle-avatar"
        onCheckedChange={onCircleChange}
      />
    </section>
  );
}
