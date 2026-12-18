"use client";

import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

import { circleAvatarLabel } from "../core/hints";

export function CircleAvatar({
  circle,
  onCircleChange,
}: {
  circle: boolean;
  onCircleChange: (circle: boolean) => void;
}) {
  return (
    <section className="flex items-center justify-between gap-4" data-slot="cropper-circle">
      <Label htmlFor="cropper-circle-avatar">{circleAvatarLabel}</Label>
      <Switch
        checked={circle}
        className="touch-target"
        id="cropper-circle-avatar"
        onCheckedChange={onCircleChange}
      />
    </section>
  );
}
