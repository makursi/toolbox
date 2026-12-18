"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useObjectUrl } from "@/hooks/use-object-url/use-object-url";

import { CircleAvatar } from "./circle-avatar/circle-avatar";
import {
  applyRatio,
  cropOf,
  orientView,
  resetView,
  zoomIn,
  zoomOut,
  type CropView,
} from "./core/crop-view";
import { exportPlan, exportSize } from "./core/export-size";
import { type ExportFormat } from "./core/formats";
import { EMPTY_EDITOR, freshImport, type EditorState } from "./core/fresh-import";
import {
  changePictureLabel,
  downloadLabel,
  dropHint,
  exportFailed,
  exportHeading,
  exportLabel,
  exportingLabel,
  generatedLine,
  needPicture,
  originalSize,
  pickLabel,
  readingLabel,
  removeLabel,
  resetCropLabel,
  widthHint,
  widthLabel,
} from "./core/hints";
import type { OutputState } from "./core/invalidation";
import type { OrientationAction } from "./core/orientation";
import { type Ratio } from "./core/ratios";
import { CropStage } from "./crop-stage/crop-stage";
import { ExportControls } from "./export-controls/export-controls";
import { useExport, type ExportResult } from "./hooks/use-export/use-export";
import { usePictureImport } from "./hooks/use-picture-import/use-picture-import";
import { OrientationControls } from "./orientation-controls/orientation-controls";
import { RatioRow } from "./ratio-row/ratio-row";
import { ThirdsGrid } from "./thirds-grid/thirds-grid";

const SECONDARY_ACTION =
  "h-[42px] border-input bg-card px-[22px] text-base leading-4 font-semibold hover:bg-secondary dark:bg-card dark:hover:bg-secondary";

export function ImageCropper() {
  const input = useRef<HTMLInputElement | null>(null);
  const { picture, reading, message, importFiles, remove } = usePictureImport();
  const [dragging, setDragging] = useState(false);
  const [view, setView] = useState<CropView | null>(EMPTY_EDITOR.view);
  const [widthInput, setWidthInput] = useState(EMPTY_EDITOR.width);
  const [format, setFormat] = useState<ExportFormat>(EMPTY_EDITOR.format);
  const [quality, setQuality] = useState(EMPTY_EDITOR.quality);
  const [grid, setGrid] = useState(true);
  const [circle, setCircle] = useState(EMPTY_EDITOR.circle);
  const ratioBeforeCircle = useRef<Ratio>(EMPTY_EDITOR.ratioBeforeCircle);
  const output: OutputState = { picture, view, format, quality, width: widthInput, circle };
  const { status, result, start } = useExport(output);
  const hasView = view !== null;

  const adopt = useCallback((state: EditorState) => {
    setView(state.view);
    setFormat(state.format);
    setQuality(state.quality);
    setWidthInput(state.width);
    setCircle(state.circle);
    ratioBeforeCircle.current = state.ratioBeforeCircle;
  }, []);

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

  const importPicture = useCallback(
    (files: readonly File[]) => {
      void importFiles(files).then((accepted) => {
        if (accepted === null) return;
        adopt(freshImport(accepted));
      });
    },
    [adopt, importFiles],
  );

  const changeFormat = useCallback(
    (next: ExportFormat) => {
      if (next === format) return;
      setFormat(next);
    },
    [format],
  );

  const changeQuality = useCallback(
    (next: number) => {
      if (next === quality) return;
      setQuality(next);
    },
    [quality],
  );

  const changeRatio = useCallback(
    (next: Ratio) => {
      if (circle || view === null || view.ratio === next) return;
      setView(applyRatio(view, next));
    },
    [circle, view],
  );

  const discard = useCallback(() => {
    remove();
    adopt(EMPTY_EDITOR);
  }, [adopt, remove]);

  const applyOrientation = useCallback((action: OrientationAction) => {
    setView((current) => (current === null ? current : orientView(current, action)));
  }, []);

  const resetCrop = useCallback(() => {
    setView((current) => (current === null ? current : resetView(current)));
  }, []);

  const changeCircle = useCallback(
    (next: boolean) => {
      if (view === null || next === circle) return;
      if (next) {
        ratioBeforeCircle.current = view.ratio;
        setView(applyRatio(view, "1:1"));
      } else {
        setView(applyRatio(view, ratioBeforeCircle.current));
      }
      setCircle(next);
    },
    [circle, view],
  );

  useEffect(() => {
    const filesFrom = (transfer: DataTransfer | null): File[] => {
      if (transfer === null) return [];
      if (transfer.files.length > 0) return [...transfer.files];

      return [...transfer.items].flatMap((item) => {
        if (item.kind !== "file") return [];
        const file = item.getAsFile();
        return file === null ? [] : [file];
      });
    };

    const carriesFiles = (transfer: DataTransfer | null): boolean =>
      transfer !== null &&
      (filesFrom(transfer).length > 0 || [...transfer.types].includes("Files"));

    const onDragOver = (event: DragEvent) => {
      if (!carriesFiles(event.dataTransfer)) return;
      event.preventDefault();
      if (event.dataTransfer !== null) event.dataTransfer.dropEffect = "copy";
      setDragging(true);
    };

    const onDragLeave = (event: DragEvent) => {
      if (event.relatedTarget === null) setDragging(false);
    };

    const onDrop = (event: DragEvent) => {
      const files = filesFrom(event.dataTransfer);
      if (files.length === 0 && !carriesFiles(event.dataTransfer)) return;
      event.preventDefault();
      setDragging(false);
      if (files.length > 0) importPicture(files);
    };

    const onPaste = (event: ClipboardEvent) => {
      const files = filesFrom(event.clipboardData);
      if (files.length === 0) return;
      event.preventDefault();
      importPicture(files);
    };

    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    window.addEventListener("paste", onPaste);

    return () => {
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
      window.removeEventListener("paste", onPaste);
    };
  }, [importPicture]);

  const choose = useCallback(() => {
    input.current?.click();
  }, []);

  const exporting = status === "exporting";
  const crop = view === null ? null : cropOf(view);
  const plan = crop === null ? null : exportPlan(crop, widthInput);
  const widthProblem = plan?.reason ?? null;
  const canExport =
    picture !== null && crop !== null && plan !== null && plan.size !== null && !exporting;

  return (
    <div className="mt-10 flex flex-col gap-8 sm:mt-12">
      {picture === null ? (
        <section data-slot="cropper-empty">
          <div
            className="add-dropzone dropzone-pad dropzone-touch-flat flex flex-col items-center rounded-lg border border-dashed border-input bg-card"
            data-dragging={dragging || undefined}
          >
            <div className="flex flex-col items-center gap-3">
              <Button
                className={`action-full-width touch-target ${SECONDARY_ACTION}`}
                onClick={choose}
                variant="outline"
              >
                {pickLabel}
              </Button>
              <p className="text-sm leading-[1.45] text-muted-foreground">{dropHint}</p>
            </div>
          </div>
        </section>
      ) : (
        <section
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border pb-3"
          data-slot="cropper-file-row"
        >
          <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3 gap-y-1">
            <p className="min-w-0 truncate text-base font-medium">{picture.name}</p>
            <p className="shrink-0 text-sm text-muted-foreground">
              {originalSize(picture.width, picture.height)}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              className="touch-target px-2 text-sm font-semibold"
              onClick={choose}
              variant="ghost"
            >
              {changePictureLabel}
            </Button>
            <Button
              className="touch-target px-2 text-sm font-semibold"
              onClick={discard}
              variant="ghost"
            >
              {removeLabel}
            </Button>
          </div>
        </section>
      )}

      <div aria-live="polite" className="flex min-h-5 flex-col gap-1" data-slot="cropper-message">
        {reading ? (
          <p className="text-sm leading-[1.45] text-muted-foreground">{readingLabel}</p>
        ) : (
          message !== null && (
            <p
              className={
                message.kind === "refusal"
                  ? "text-sm leading-[1.45] text-destructive"
                  : "text-sm leading-[1.45] text-muted-foreground"
              }
            >
              {message.text}
            </p>
          )
        )}
      </div>

      {picture !== null && view !== null && crop !== null && (
        <div
          className="flex flex-col gap-8 xl:flex-row xl:items-start xl:gap-6"
          data-slot="cropper-workbench"
        >
          <div className="min-w-0 xl:flex-1" data-slot="cropper-stage-column">
            <CropStage
              circle={circle}
              file={picture.file}
              format={picture.format}
              grid={grid}
              name={picture.name}
              onViewChange={setView}
              view={view}
            />
          </div>

          <div
            className="flex w-full shrink-0 flex-col gap-8 xl:w-[300px]"
            data-slot="cropper-settings"
          >
            <RatioRow disabled={circle} onRatioChange={changeRatio} ratio={view.ratio} />
            <OrientationControls onAction={applyOrientation} />
            <ThirdsGrid onThirdsChange={setGrid} thirds={grid} />
            <CircleAvatar circle={circle} onCircleChange={changeCircle} />

            <section
              aria-labelledby="cropper-export-heading"
              className="flex flex-col gap-8"
              data-slot="cropper-export"
            >
              <h2 className="text-[18px] leading-[1.45] font-semibold" id="cropper-export-heading">
                {exportHeading}
              </h2>

              <div className="flex flex-col gap-2">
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
                  placeholder={String(exportSize(crop).width)}
                  spellCheck={false}
                  value={widthInput}
                />
                <p
                  className="text-sm leading-[1.45] text-muted-foreground"
                  id="cropper-export-width-hint"
                >
                  {widthHint}
                </p>
              </div>

              <ExportControls
                format={format}
                onFormatChange={changeFormat}
                onQualityChange={changeQuality}
                quality={quality}
              />

              <div className="flex">
                <Button
                  className="touch-target h-11 px-2 text-sm font-semibold"
                  onClick={resetCrop}
                  type="button"
                  variant="ghost"
                >
                  {resetCropLabel}
                </Button>
              </div>
            </section>
          </div>
        </div>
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
          if (file !== undefined) importPicture([file]);
        }}
        ref={input}
        type="file"
      />

      <div
        className="sticky bottom-0 z-10 flex flex-col gap-3 border-t border-border bg-background pt-3 pb-3"
        data-slot="cropper-result"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <Button
            className="action-full-width touch-target h-[42px] border border-transparent px-[22px] text-base leading-4 font-semibold"
            disabled={!canExport}
            onClick={() => {
              if (
                picture !== null &&
                view !== null &&
                crop !== null &&
                plan !== null &&
                plan.size !== null
              ) {
                void start(
                  picture,
                  crop,
                  view.orientation,
                  plan.width ?? undefined,
                  {
                    format,
                    quality,
                  },
                  circle,
                  output,
                );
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
