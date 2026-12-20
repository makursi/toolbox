"use client";

import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useLocale } from "@/lib/locale/locale-provider";

import {
  QUALITY_MAX,
  QUALITY_MIN,
  exportFormatSpecs,
  exportFormats,
  type ExportFormat,
} from "../core/formats";
import { formatHeading, qualityLabel } from "../core/hints";
import { arrowChoice } from "../core/keyboard";

/** The export-format ToggleGroup and the native quality range (`apps/web/src/tools/image-cropper/rules.md`). */
export function ExportControls({
  disabled = false,
  format,
  quality,
  onFormatChange,
  onQualityChange,
}: {
  disabled?: boolean;
  format: ExportFormat;
  quality: number;
  onFormatChange: (format: ExportFormat) => void;
  onQualityChange: (quality: number) => void;
}) {
  const { t } = useLocale();
  return (
    <section className="flex flex-col gap-4" data-slot="cropper-export-controls">
      <div className="flex flex-col gap-2">
        <h3 className="text-[18px] leading-[1.45] font-semibold" id="cropper-format-heading">
          {t(formatHeading)}
        </h3>
        <ToggleGroup
          aria-labelledby="cropper-format-heading"
          className="w-full"
          disabled={disabled}
          onKeyDown={(event) => {
            const next = arrowChoice(exportFormats, format, event.key);
            if (next === null) return;
            if (next !== format) onFormatChange(next);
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
              className="touch-target h-11 flex-1 data-[state=on]:border-primary data-[state=on]:font-semibold data-[state=on]:hover:text-foreground xl:px-1"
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
          <Label htmlFor="cropper-quality">{t(qualityLabel)}</Label>
          <input
            aria-label={t(qualityLabel)}
            className="touch-target h-11 w-full accent-[var(--site-text)]"
            disabled={disabled}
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
