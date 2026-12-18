"use client";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

import { ratioHeading, ratioLabels } from "../core/hints";
import { RATIOS, type Ratio } from "../core/ratios";

function ratioInDirection(ratio: Ratio, key: string): Ratio | null {
  const direction =
    key === "ArrowRight" || key === "ArrowDown"
      ? 1
      : key === "ArrowLeft" || key === "ArrowUp"
        ? -1
        : 0;
  if (direction === 0) return null;

  const index = RATIOS.indexOf(ratio);
  return RATIOS[(index + direction + RATIOS.length) % RATIOS.length] ?? ratio;
}

/** One single-select ToggleGroup of the eight ratio choices, two per row. */
export function RatioRow({
  ratio,
  disabled = false,
  onRatioChange,
}: {
  ratio: Ratio;
  disabled?: boolean;
  onRatioChange: (ratio: Ratio) => void;
}) {
  return (
    <section className="flex flex-col gap-2" data-slot="cropper-ratios">
      <h2 className="text-[18px] leading-[1.45] font-semibold" id="cropper-ratio-heading">
        {ratioHeading}
      </h2>
      <ToggleGroup
        aria-labelledby="cropper-ratio-heading"
        className="grid w-full grid-cols-2 gap-2"
        disabled={disabled}
        onKeyDown={(event) => {
          if (disabled) return;
          const next = ratioInDirection(ratio, event.key);
          if (next === null) return;
          event.preventDefault();
          if (next !== ratio) onRatioChange(next);
        }}
        onValueChange={(value) => {
          if (disabled) return;
          const choice = RATIOS.find((one) => one === value);
          if (choice === undefined || choice === ratio) return;
          onRatioChange(choice);
        }}
        spacing={2}
        type="single"
        value={ratio}
        variant="outline"
      >
        {RATIOS.map((choice) => (
          <ToggleGroupItem
            className="touch-target h-11 w-full data-[state=on]:border-primary data-[state=on]:font-semibold data-[state=on]:hover:text-foreground"
            key={choice}
            value={choice}
          >
            {ratioLabels[choice]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </section>
  );
}
