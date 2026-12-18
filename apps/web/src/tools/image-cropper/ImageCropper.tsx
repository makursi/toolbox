"use client";

import { useCallback, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useObjectUrl } from "@/hooks/use-object-url/use-object-url";

import { exportPlan, exportSize } from "./core/export-size";
import { DEFAULT_FORMAT, DEFAULT_QUALITY, type ExportFormat } from "./core/formats";
import { initialFrame, type CropFrame } from "./core/frame";
import {
  downloadLabel,
  exportFailed,
  exportLabel,
  exportingLabel,
  generatedLine,
  needPicture,
  originalSize,
  pickLabel,
  widthHint,
  widthLabel,
} from "./core/hints";
import { ExportControls } from "./export-controls/export-controls";
import { useExport, type ExportResult } from "./hooks/use-export/use-export";

/**
 * The Image cropper page: one picture in, an image in the chosen format at its
 * own pixel size or a requested width out.
 *
 * The picture is decoded once for its upright size and again for the export, so
 * the preview (`<img>`) and the exported pixels both start from the same frame
 * rectangle. Everything stays in the tab.
 */

type Picture = {
  name: string;
  file: File;
  width: number;
  height: number;
};

const SECONDARY_ACTION =
  "h-[42px] border-input bg-card px-[22px] text-base leading-4 font-semibold hover:bg-secondary dark:bg-card dark:hover:bg-secondary";

export function ImageCropper() {
  const input = useRef<HTMLInputElement | null>(null);
  const [picture, setPicture] = useState<Picture | null>(null);
  const [frame, setFrame] = useState<CropFrame | null>(null);
  const [widthInput, setWidthInput] = useState("");
  const [format, setFormat] = useState<ExportFormat>(DEFAULT_FORMAT);
  const [quality, setQuality] = useState(DEFAULT_QUALITY);
  const { status, result, start, reset } = useExport();

  const accept = useCallback(
    async (file: File) => {
      try {
        const bitmap = await createImageBitmap(file);
        const width = bitmap.width;
        const height = bitmap.height;
        bitmap.close();

        setPicture({ name: file.name, file, width, height });
        setFrame(initialFrame({ width, height }));
        setFormat(DEFAULT_FORMAT);
        setQuality(DEFAULT_QUALITY);
        reset();
      } catch (error) {
        // oxlint-disable-next-line no-console -- the decode error is the only reason the console can hold.
        console.error(error);
      }
    },
    [reset],
  );

  const changeFormat = useCallback(
    (next: ExportFormat) => {
      if (next === format) return;
      setFormat(next);
      reset();
    },
    [format, reset],
  );

  const changeQuality = useCallback(
    (next: number) => {
      if (next === quality) return;
      setQuality(next);
      reset();
    },
    [quality, reset],
  );

  const exporting = status === "exporting";
  const crop = frame ?? (picture === null ? null : initialFrame(picture));
  const plan = crop === null ? null : exportPlan(crop, widthInput);
  const widthProblem = plan?.reason ?? null;
  const canExport =
    picture !== null && crop !== null && plan !== null && plan.size !== null && !exporting;

  return (
    <div className="mt-10 flex flex-col gap-8 sm:mt-12">
      {picture === null ? (
        <section
          className="dropzone-pad flex flex-col items-center rounded-lg border border-dashed border-input bg-card"
          data-slot="cropper-empty"
        >
          <Button
            className={`action-full-width touch-target ${SECONDARY_ACTION}`}
            onClick={() => input.current?.click()}
            variant="outline"
          >
            {pickLabel}
          </Button>
        </section>
      ) : (
        <>
          <section
            className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border pb-3"
            data-slot="cropper-file-row"
          >
            <p className="min-w-0 truncate text-base font-medium">{picture.name}</p>
            <p className="shrink-0 text-sm text-muted-foreground">
              {originalSize(picture.width, picture.height)}
            </p>
          </section>

          <Stage frame={crop ?? initialFrame(picture)} picture={picture} />

          <section className="flex w-full max-w-[300px] flex-col gap-2">
            <Label htmlFor="cropper-export-width">{widthLabel}</Label>
            <Input
              aria-describedby={
                widthProblem === null
                  ? "cropper-export-width-hint"
                  : "cropper-export-width-hint cropper-export-width-reason"
              }
              aria-invalid={widthProblem !== null}
              autoComplete="off"
              className="touch-target h-11"
              id="cropper-export-width"
              inputMode="numeric"
              onChange={(event) => setWidthInput(event.currentTarget.value)}
              placeholder={String(exportSize(crop ?? initialFrame(picture)).width)}
              spellCheck={false}
              value={widthInput}
            />
            <p
              className="text-sm leading-[1.45] text-muted-foreground"
              id="cropper-export-width-hint"
            >
              {widthHint}
            </p>
          </section>

          <ExportControls
            format={format}
            onFormatChange={changeFormat}
            onQualityChange={changeQuality}
            quality={quality}
          />
        </>
      )}

      {/*
        One hidden input, with no `accept` attribute (format is decided by bytes
        rather than by the picker's filter) and no `multiple`: this Tool takes one
        picture at a time. Its value is cleared after every pick so choosing the
        same file twice fires a change event both times.
      */}
      <input
        aria-label="选择图片文件"
        className="sr-only"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file !== undefined) void accept(file);
        }}
        ref={input}
        type="file"
      />

      <div
        className="sticky bottom-0 z-10 flex flex-col gap-3 border-t border-border bg-background pt-3 pb-3"
        data-slot="cropper-result"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button
            className="action-full-width touch-target h-[42px] border border-transparent px-[22px] text-base leading-4 font-semibold"
            disabled={!canExport}
            onClick={() => {
              if (picture !== null && crop !== null && plan !== null && plan.size !== null) {
                void start(picture, crop, plan.width ?? undefined, { format, quality });
              }
            }}
          >
            {exporting ? exportingLabel : exportLabel}
          </Button>
          {picture === null ? (
            <p className="text-sm leading-[1.45] text-muted-foreground">{needPicture}</p>
          ) : widthProblem === null ? null : (
            <p
              className="text-sm leading-[1.45] text-muted-foreground"
              id="cropper-export-width-reason"
            >
              {widthProblem}
            </p>
          )}
        </div>

        <div aria-live="polite" className="flex min-h-5 flex-wrap items-center gap-x-3 gap-y-1">
          {status === "failed" && (
            <p className="text-sm leading-[1.45] text-destructive">{exportFailed}</p>
          )}
          {status === "done" && result !== null && <ResultLine result={result} />}
        </div>
      </div>
    </div>
  );
}

function Stage({ picture, frame }: { picture: Picture; frame: CropFrame }) {
  const url = useObjectUrl(picture.file, picture.file.type || "image/jpeg");

  return (
    <section className="flex justify-center" data-slot="cropper-stage">
      <div
        className="relative w-full max-w-[604px] overflow-hidden bg-card ring-1 ring-border"
        data-slot="cropper-frame"
        style={{ aspectRatio: `${frame.width} / ${frame.height}` }}
      >
        {
          // oxlint-disable-next-line nextjs/no-img-element -- the source is a `blob:` URL minted in this tab, so there is no optimizer that could fetch it.
          <img
            alt={picture.name}
            className="block size-full object-cover"
            draggable={false}
            src={url}
          />
        }
      </div>
    </section>
  );
}

function ResultLine({ result }: { result: ExportResult }) {
  const url = useObjectUrl(result.blob, result.blob.type);

  return (
    <>
      <p className="min-w-0 text-sm leading-[1.45]">
        {generatedLine(result.name, result.width, result.height, result.bytes)}
      </p>
      <a
        className="touch-target text-sm leading-[1.45] font-semibold text-foreground hover:underline"
        download={result.name}
        href={url}
      >
        {downloadLabel}
      </a>
    </>
  );
}
