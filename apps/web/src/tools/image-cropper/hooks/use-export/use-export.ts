"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { useLocale } from "@/lib/locale/locale-provider";

import { exportSize } from "../../core/export-size";
import { exportFormatSpecs, type ExportSettings } from "../../core/formats";
import type { CropFrame } from "../../core/frame";
import { sameOutput, type OutputState } from "../../core/invalidation";
import { outputName } from "../../core/naming";
import type { PictureOrientation } from "../../core/orientation";
import { mimeType, type ImageFormat } from "../../core/sniff";
import { encodeImage } from "../../export/encode-image";

export type ExportStatus = "idle" | "exporting" | "done" | "failed";

export type ExportResult = {
  name: string;
  blob: Blob;
  width: number;
  height: number;
  bytes: number;
  output: OutputState;
};

export type ExportSource = { file: File; name: string; format: ImageFormat };

export function useExport(output: OutputState) {
  const { locale } = useLocale();
  const [status, setStatus] = useState<ExportStatus>("idle");
  const [result, setResult] = useState<ExportResult | null>(null);
  const running = useRef(false);
  const generation = useRef(0);
  const previous = useRef(output);

  useEffect(() => {
    if (sameOutput(previous.current, output)) return;
    previous.current = output;
    generation.current += 1;
    setResult(null);
    if (!running.current) setStatus("idle");
  }, [output]);

  const start = useCallback(
    async (
      source: ExportSource,
      frame: CropFrame,
      orientation: PictureOrientation,
      width: number | undefined,
      settings: ExportSettings,
      circle: boolean,
      state: OutputState,
    ) => {
      if (running.current) return;
      running.current = true;
      const runGeneration = generation.current;
      setStatus("exporting");
      setResult(null);

      let bitmap: ImageBitmap | null = null;

      try {
        const size = exportSize(frame, width);
        const sourceBlob = source.file.slice(0, source.file.size, mimeType(source.format));
        bitmap = await createImageBitmap(sourceBlob, { imageOrientation: "from-image" });
        const blob = await encodeImage(bitmap, frame, size, settings, orientation, circle);
        if (generation.current !== runGeneration) return;

        const name = outputName(source.name, exportFormatSpecs[settings.format].extension, locale);
        setResult({
          name,
          blob,
          width: size.width,
          height: size.height,
          bytes: blob.size,
          output: state,
        });
        setStatus("done");
        download(blob, name);
      } catch (error) {
        // oxlint-disable-next-line no-console -- a failed export is worth one line; the interface has only the sentence.
        console.error(error);
        if (generation.current === runGeneration) {
          setResult(null);
          setStatus("failed");
        }
      } finally {
        bitmap?.close();
        running.current = false;
        if (generation.current !== runGeneration) setStatus("idle");
      }
    },
    [locale],
  );

  const currentResult = result !== null && sameOutput(result.output, output) ? result : null;

  return { status, result: currentResult, start };
}

function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
