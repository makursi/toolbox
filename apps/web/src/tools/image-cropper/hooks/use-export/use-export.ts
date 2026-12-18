"use client";

import { useCallback, useRef, useState } from "react";

import { exportSize } from "../../core/export-size";
import { exportFormatSpecs, type ExportSettings } from "../../core/formats";
import type { CropFrame } from "../../core/frame";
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
};

export type ExportSource = { file: File; name: string; format: ImageFormat };

export function useExport() {
  const [status, setStatus] = useState<ExportStatus>("idle");
  const [result, setResult] = useState<ExportResult | null>(null);
  const running = useRef(false);

  const start = useCallback(
    async (
      source: ExportSource,
      frame: CropFrame,
      orientation: PictureOrientation,
      width: number | undefined,
      settings: ExportSettings,
      circle: boolean,
    ) => {
      if (running.current) return;
      running.current = true;
      setStatus("exporting");
      setResult(null);

      let bitmap: ImageBitmap | null = null;

      try {
        const size = exportSize(frame, width);
        const sourceBlob = source.file.slice(0, source.file.size, mimeType(source.format));
        bitmap = await createImageBitmap(sourceBlob, { imageOrientation: "from-image" });
        const blob = await encodeImage(bitmap, frame, size, settings, orientation, circle);
        const name = outputName(source.name, exportFormatSpecs[settings.format].extension);

        setResult({ name, blob, width: size.width, height: size.height, bytes: blob.size });
        setStatus("done");
        download(blob, name);
      } catch (error) {
        // oxlint-disable-next-line no-console -- a failed export is worth one line; the interface has only the sentence.
        console.error(error);
        setStatus("failed");
      } finally {
        bitmap?.close();
        running.current = false;
      }
    },
    [],
  );

  const reset = useCallback(() => {
    setStatus("idle");
    setResult(null);
  }, []);

  return { status, result, start, reset };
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
