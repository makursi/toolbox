"use client";

import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

import {
  QUALITY_MAX,
  QUALITY_MIN,
  exportFormatSpecs,
  exportFormats,
  type ExportFormat,
} from "../core/formats";
import { formatHeading, qualityLabel } from "../core/hints";

/**
 * The export format row and the quality slider the lossy formats read.
 *
 * The format row is the vendored single-select toggle group: a radiogroup of
 * real radio buttons, where arrow keys move both focus and the choice, the way
 * the paper row does (`apps/web/src/tools/image-to-pdf/paper-row/paper-row.tsx`).
 * The quality control is a native range labelled by its `<label for>`, the path
 * the cover generator records for a named slider
 * (`apps/web/src/tools/cover-generator/CoverGenerator.tsx`).
 */
export function ExportControls({
  format,
  quality,
  onFormatChange,
  onQualityChange,
}: {
  format: ExportFormat;
  quality: number;
  onFormatChange: (format: ExportFormat) => void;
  onQualityChange: (quality: number) => void;
}) {
  return (
    <section className="flex flex-col gap-4" data-slot="cropper-export-controls">
      <div className="flex flex-col gap-2">
        <h3 className="text-[18px] leading-[1.45] font-semibold" id="cropper-format-heading">
          {formatHeading}
        </h3>
        <ToggleGroup
          aria-labelledby="cropper-format-heading"
          className="w-full"
          onKeyDown={(event) => {
            const direction =
              event.key === "ArrowRight" || event.key === "ArrowDown"
                ? 1
                : event.key === "ArrowLeft" || event.key === "ArrowUp"
                  ? -1
                  : 0;
            if (direction === 0) return;

            const index = exportFormats.indexOf(format);
            const next =
              exportFormats[(index + direction + exportFormats.length) % exportFormats.length];
            if (next !== undefined && next !== format) onFormatChange(next);
            event.preventDefault();
          }}
          onValueChange={(value) => {
            const choice = exportFormats.find((one) => one === value);
            if (choice !== undefined && choice !== format) onFormatChange(choice);
          }}
          type="single"
          value={format}
          variant="outline"
        >
          {exportFormats.map((choice) => (
            <ToggleGroupItem
              className="touch-target h-11 flex-1 data-[state=on]:border-primary data-[state=on]:font-semibold data-[state=on]:hover:text-foreground"
              key={choice}
              value={choice}
            >
              {exportFormatSpecs[choice].label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      {exportFormatSpecs[format].quality && (
        <div className="flex flex-col gap-2">
          <Label htmlFor="cropper-quality">{qualityLabel}</Label>
          <input
            className="touch-target h-11 w-full accent-[var(--site-text)]"
            id="cropper-quality"
            max={QUALITY_MAX}
            min={QUALITY_MIN}
            onChange={(event) => onQualityChange(Number(event.currentTarget.value))}
            step={1}
            type="range"
            value={quality}
          />
        </div>
      )}
    </section>
  );
}
