"use client";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

import {
  flipHorizontalLabel,
  flipVerticalLabel,
  orientationHeading,
  rotateLeftLabel,
  rotateRightLabel,
  thirdsLabel,
} from "../core/hints";
import type { OrientationAction } from "../core/orientation";

const CONTROLS: readonly {
  action: OrientationAction;
  label: string;
  icon: string;
}[] = [
  {
    action: "rotate-left",
    label: rotateLeftLabel,
    icon: "icon-[ph--arrow-counter-clockwise-bold]",
  },
  { action: "rotate-right", label: rotateRightLabel, icon: "icon-[ph--arrow-clockwise-bold]" },
  {
    action: "flip-horizontal",
    label: flipHorizontalLabel,
    icon: "icon-[ph--flip-horizontal-bold]",
  },
  { action: "flip-vertical", label: flipVerticalLabel, icon: "icon-[ph--flip-vertical-bold]" },
];

export function OrientationControls({
  thirds,
  onAction,
  onThirdsChange,
}: {
  thirds: boolean;
  onAction: (action: OrientationAction) => void;
  onThirdsChange: (checked: boolean) => void;
}) {
  return (
    <>
      <fieldset className="flex flex-col gap-3" data-slot="cropper-orientation">
        <legend className="text-[18px] leading-[1.45] font-semibold">{orientationHeading}</legend>
        <div className="flex items-center gap-2">
          {CONTROLS.map((control) => (
            <Button
              aria-label={control.label}
              className="touch-target size-11 p-0"
              key={control.action}
              onClick={() => onAction(control.action)}
              title={control.label}
              type="button"
              variant="outline"
            >
              <span aria-hidden="true" className={`icon ${control.icon} text-lg`} />
            </Button>
          ))}
        </div>
      </fieldset>

      <section className="flex items-center justify-between gap-4" data-slot="cropper-thirds">
        <Label htmlFor="cropper-thirds-grid">{thirdsLabel}</Label>
        <Switch
          checked={thirds}
          className="touch-target"
          id="cropper-thirds-grid"
          onCheckedChange={onThirdsChange}
        />
      </section>
    </>
  );
}
