"use client";

import { Button } from "@/components/ui/button";
import { useLocale } from "@/lib/locale/locale-provider";

import {
  flipHorizontalLabel,
  flipVerticalLabel,
  orientationHeading,
  rotateLeftLabel,
  rotateRightLabel,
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
  disabled = false,
  onAction,
}: {
  disabled?: boolean;
  onAction: (action: OrientationAction) => void;
}) {
  const { t } = useLocale();
  return (
    <fieldset className="flex flex-col gap-3" data-slot="cropper-orientation">
      <legend className="text-[18px] leading-[1.45] font-semibold">{t(orientationHeading)}</legend>
      <div className="flex items-center gap-2">
        {CONTROLS.map((control) => (
          <Button
            aria-label={t(control.label)}
            className="touch-target size-11 p-0"
            disabled={disabled}
            key={control.action}
            onClick={() => onAction(control.action)}
            title={t(control.label)}
            type="button"
            variant="outline"
          >
            <span aria-hidden="true" className={`icon ${control.icon} text-lg`} />
          </Button>
        ))}
      </div>
    </fieldset>
  );
}
