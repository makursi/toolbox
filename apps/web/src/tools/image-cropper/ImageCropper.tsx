"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { MediaWorkbench } from "@/components/media-workbench/media-workbench";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useDesktopWorkbench } from "@/hooks/use-desktop-workbench/use-desktop-workbench";
import { useObjectUrl } from "@/hooks/use-object-url/use-object-url";
import { useLocale } from "@/lib/locale/locale-provider";

import { CircleAvatar } from "./circle-avatar/circle-avatar";
import { applyRatio, cropOf, orientView, resetView, type CropView } from "./core/crop-view";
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
  const { t } = useLocale();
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

  const adopt = useCallback((state: EditorState) => {
    setView(state.view);
    setFormat(state.format);
    setQuality(state.quality);
    setWidthInput(state.width);
    setCircle(state.circle);
    ratioBeforeCircle.current = state.ratioBeforeCircle;
  }, []);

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
  const empty = picture === null;
  const crop = view === null ? null : cropOf(view);
  const plan = crop === null ? null : exportPlan(crop, widthInput);
  const widthProblem = plan?.reason ?? null;
  const canExport =
    picture !== null && crop !== null && plan !== null && plan.size !== null && !exporting;
  const desktopWorkbench = useDesktopWorkbench();

  const startExport = () => {
    if (picture !== null && view !== null && crop !== null && plan !== null && plan.size !== null) {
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
  };

  const emptyPrompt = (
    <div className="flex flex-col items-center gap-3">
      <Button
        className={`action-full-width touch-target ${SECONDARY_ACTION}`}
        onClick={choose}
        variant="outline"
      >
        {t(pickLabel)}
      </Button>
      <p className="text-sm leading-[1.45] text-muted-foreground">{t(dropHint)}</p>
    </div>
  );

  const messageLine = (
    <div aria-live="polite" className="flex min-h-5 flex-col gap-1" data-slot="cropper-message">
      {reading ? (
        <p className="text-sm leading-[1.45] text-muted-foreground">{t(readingLabel)}</p>
      ) : (
        message !== null && (
          <p
            className={
              message.kind === "refusal"
                ? "text-sm leading-[1.45] text-destructive"
                : "text-sm leading-[1.45] text-muted-foreground"
            }
          >
            {t(message.text)}
          </p>
        )
      )}
    </div>
  );

  const ratioRow = (
    <RatioRow
      disabled={empty || circle}
      onRatioChange={changeRatio}
      ratio={view?.ratio ?? EMPTY_EDITOR.ratioBeforeCircle}
    />
  );

  const orientationControls = <OrientationControls disabled={empty} onAction={applyOrientation} />;

  const thirdsGrid = <ThirdsGrid disabled={empty} onThirdsChange={setGrid} thirds={grid} />;

  const circleAvatar = (
    <CircleAvatar circle={circle} disabled={empty} onCircleChange={changeCircle} />
  );

  const exportHeadingElement = (
    <h2 className="text-[18px] leading-[1.45] font-semibold" id="cropper-export-heading">
      {t(exportHeading)}
    </h2>
  );

  const widthField = (
    <div className="flex flex-col gap-2">
      <Label htmlFor="cropper-export-width">{t(widthLabel)}</Label>
      <Input
        aria-describedby={
          widthProblem === null
            ? "cropper-export-width-hint"
            : "cropper-export-width-hint cropper-export-width-reason"
        }
        aria-invalid={widthProblem !== null}
        autoComplete="off"
        className="touch-target h-11"
        disabled={empty}
        id="cropper-export-width"
        inputMode="numeric"
        onChange={(event) => setWidthInput(event.currentTarget.value)}
        placeholder={crop === null ? "" : String(exportSize(crop).width)}
        spellCheck={false}
        value={widthInput}
      />
      <p className="text-sm leading-[1.45] text-muted-foreground" id="cropper-export-width-hint">
        {t(widthHint)}
      </p>
    </div>
  );

  const resetButton = (
    <div className="flex">
      <Button
        className="touch-target h-11 px-2 text-sm font-semibold"
        disabled={empty}
        onClick={resetCrop}
        type="button"
        variant="ghost"
      >
        {t(resetCropLabel)}
      </Button>
    </div>
  );

  const exportSection = (
    <>
      {exportHeadingElement}
      {widthField}
      <ExportControls
        disabled={empty}
        format={format}
        onFormatChange={changeFormat}
        onQualityChange={changeQuality}
        quality={quality}
      />
      {resetButton}
    </>
  );

  const stage =
    picture !== null && view !== null && crop !== null ? (
      <CropStage
        circle={circle}
        desktop={desktopWorkbench}
        file={picture.file}
        format={picture.format}
        grid={grid}
        name={picture.name}
        onViewChange={setView}
        view={view}
      />
    ) : null;

  const hiddenInput = (
    // One hidden input with no `accept` or `multiple`, cleared after every pick (`apps/web/src/tools/image-cropper/rules.md`).
    <input
      aria-label={t("选择图片文件")}
      className="sr-only"
      onChange={(event) => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = "";
        if (file !== undefined) importPicture([file]);
      }}
      ref={input}
      type="file"
    />
  );

  const fileRow = (
    <section
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border pb-3 xl:min-h-16"
      data-slot="cropper-file-row"
    >
      {picture !== null && (
        <>
          <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3 gap-y-1">
            <p className="min-w-0 truncate text-base font-medium">{picture.name}</p>
            <p className="shrink-0 text-sm text-muted-foreground">
              {t(originalSize(picture.width, picture.height))}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              className="touch-target px-2 text-sm font-semibold"
              onClick={choose}
              variant="ghost"
            >
              {t(changePictureLabel)}
            </Button>
            <Button
              className="touch-target px-2 text-sm font-semibold"
              onClick={discard}
              variant="ghost"
            >
              {t(removeLabel)}
            </Button>
          </div>
        </>
      )}
    </section>
  );

  const desktopResult = (
    <div className="flex flex-col gap-2" data-slot="cropper-result">
      {empty ? (
        <p className="text-sm leading-[1.45] text-muted-foreground">{t(needPicture)}</p>
      ) : widthProblem === null ? null : (
        <p
          className="text-sm leading-[1.45] text-muted-foreground"
          id="cropper-export-width-reason"
        >
          {t(widthProblem)}
        </p>
      )}

      <div aria-live="polite" className="flex min-h-5 flex-col gap-1">
        {status === "failed" && (
          <p className="text-sm leading-[1.45] text-destructive">{t(exportFailed)}</p>
        )}
        {status === "done" && result !== null && <ResultLine result={result} />}
      </div>
    </div>
  );

  const narrowResultRow = (
    <div
      className="sticky bottom-0 z-10 mt-auto flex flex-col gap-3 border-t border-border bg-background pt-3 pb-3"
      data-slot="cropper-result"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <Button
          className="action-full-width touch-target h-[42px] border border-transparent px-[22px] text-base leading-4 font-semibold"
          disabled={!canExport}
          onClick={startExport}
        >
          {t(exporting ? exportingLabel : exportLabel)}
        </Button>
        {picture === null ? (
          <p className="text-sm leading-[1.45] text-muted-foreground">{t(needPicture)}</p>
        ) : widthProblem === null ? null : (
          <p
            className="text-sm leading-[1.45] text-muted-foreground"
            id="cropper-export-width-reason"
          >
            {t(widthProblem)}
          </p>
        )}
      </div>

      <div aria-live="polite" className="flex min-h-5 flex-wrap items-center gap-x-3 gap-y-1">
        {status === "failed" && (
          <p className="text-sm leading-[1.45] text-destructive">{t(exportFailed)}</p>
        )}
        {status === "done" && result !== null && <ResultLine result={result} />}
      </div>
    </div>
  );

  return (
    <div className="mt-10 -mb-10 flex flex-1 flex-col gap-8 sm:mt-12 sm:-mb-16 [@media(min-width:1280px)_and_(min-height:900px)]:min-h-0">
      {desktopWorkbench ? (
        <>
          <div
            className="flex flex-1 flex-col [@media(min-width:1280px)_and_(min-height:900px)]:min-h-0"
            data-slot="cropper-workbench"
          >
            <MediaWorkbench
              centre={
                empty ? (
                  <section className="flex min-h-0 flex-1 flex-col" data-slot="cropper-empty">
                    <div
                      className="add-dropzone dropzone-pad dropzone-touch-flat flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-input bg-card"
                      data-dragging={dragging || undefined}
                    >
                      {emptyPrompt}
                    </div>
                  </section>
                ) : (
                  <div
                    className="flex min-h-0 min-w-0 flex-1 flex-col [@media(min-width:1280px)_and_(min-height:900px)]:min-h-0"
                    data-slot="cropper-stage-column"
                  >
                    {stage}
                  </div>
                )
              }
              left={
                <>
                  {fileRow}
                  {messageLine}
                  {ratioRow}
                  {orientationControls}
                  {thirdsGrid}
                </>
              }
              railClassName="xl:w-[272px]"
              right={
                <>
                  {circleAvatar}
                  <section
                    aria-labelledby="cropper-export-heading"
                    className="flex flex-col gap-8 xl:gap-4"
                    data-slot="cropper-export"
                  >
                    {exportSection}
                    <div className="flex flex-col gap-3">
                      <Button
                        className="action-full-width touch-target h-[42px] border border-transparent px-[22px] text-base leading-4 font-semibold xl:w-full"
                        disabled={!canExport}
                        onClick={startExport}
                      >
                        {t(exporting ? exportingLabel : exportLabel)}
                      </Button>
                    </div>
                    {desktopResult}
                  </section>
                </>
              }
            />
          </div>
          {hiddenInput}
        </>
      ) : (
        <>
          {picture === null ? (
            <section data-slot="cropper-empty">
              <div
                className="add-dropzone dropzone-pad dropzone-touch-flat flex flex-col items-center rounded-lg border border-dashed border-input bg-card"
                data-dragging={dragging || undefined}
              >
                {emptyPrompt}
              </div>
            </section>
          ) : (
            fileRow
          )}

          {messageLine}

          {picture !== null && view !== null && crop !== null && (
            <div
              className="flex flex-col gap-8 xl:flex-row xl:items-start xl:gap-6"
              data-slot="cropper-workbench"
            >
              <div className="min-w-0 xl:flex-1" data-slot="cropper-stage-column">
                {stage}
              </div>

              <div
                className="flex w-full shrink-0 flex-col gap-8 xl:grid xl:w-[320px] xl:grid-cols-2 xl:gap-x-4 xl:gap-y-8"
                data-slot="cropper-settings"
              >
                <div className="xl:col-span-2">{ratioRow}</div>
                <div className="xl:col-span-2">{orientationControls}</div>
                <div className="flex flex-col gap-8">
                  {thirdsGrid}
                  {circleAvatar}
                </div>

                <section
                  aria-labelledby="cropper-export-heading"
                  className="flex flex-col gap-8"
                  data-slot="cropper-export"
                >
                  {exportSection}
                </section>
              </div>
            </div>
          )}

          {hiddenInput}
          {narrowResultRow}
        </>
      )}
    </div>
  );
}

function ResultLine({ result }: { result: ExportResult }) {
  const { t } = useLocale();
  const url = useObjectUrl(result.blob, result.blob.type);

  return (
    <>
      <p className="min-w-0 text-sm leading-[1.45]">
        {t(generatedLine(result.name, result.width, result.height, result.bytes))}
      </p>
      <a
        className="touch-target self-start text-sm leading-[1.45] font-semibold text-foreground hover:underline"
        download={result.name}
        href={url}
      >
        {t(downloadLabel)}
      </a>
    </>
  );
}
