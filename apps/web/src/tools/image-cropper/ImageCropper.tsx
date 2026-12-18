"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { useObjectUrl } from "@/hooks/use-object-url/use-object-url";

import { cropOf, initialView, zoomIn, zoomOut, type CropView } from "./core/crop-view";
import {
  downloadLabel,
  exportFailed,
  exportLabel,
  exportingLabel,
  generatedLine,
  needPicture,
  originalSize,
  pickLabel,
} from "./core/hints";
import { CropStage } from "./crop-stage/crop-stage";
import { useExport, type ExportResult } from "./hooks/use-export/use-export";

/**
 * The Image cropper page: one picture in, a crop of it out.
 *
 * The CropStage owns the view the preview draws from and the export reads the
 * same crop view. Everything stays in the tab.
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
  const [view, setView] = useState<CropView | null>(null);
  const { status, result, start, reset } = useExport();
  const hasView = view !== null;

  useEffect(() => {
    if (!hasView) return undefined;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;

      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
      ) {
        return;
      }

      const direction =
        event.key === "+" || event.key === "="
          ? "in"
          : event.key === "-" || event.key === "_" || event.key === "−"
            ? "out"
            : null;
      if (direction === null) return;

      event.preventDefault();
      setView((current) => {
        if (current === null) return current;
        return direction === "in" ? zoomIn(current) : zoomOut(current);
      });
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [hasView]);

  const accept = useCallback(
    async (file: File) => {
      try {
        const bitmap = await createImageBitmap(file);
        const width = bitmap.width;
        const height = bitmap.height;
        bitmap.close();

        setPicture({ name: file.name, file, width, height });
        setView(initialView({ width, height }));
        reset();
      } catch (error) {
        // oxlint-disable-next-line no-console -- the decode error is the only reason the console can hold.
        console.error(error);
      }
    },
    [reset],
  );

  const exporting = status === "exporting";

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

          {view !== null && (
            <CropStage file={picture.file} name={picture.name} onViewChange={setView} view={view} />
          )}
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
            disabled={picture === null || view === null || exporting}
            onClick={() => {
              if (picture !== null && view !== null) void start(picture, cropOf(view));
            }}
          >
            {exporting ? exportingLabel : exportLabel}
          </Button>
          {picture === null && (
            <p className="text-sm leading-[1.45] text-muted-foreground">{needPicture}</p>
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

function ResultLine({ result }: { result: ExportResult }) {
  const url = useObjectUrl(result.blob, "image/png");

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
