"use client";

import { useCallback, useRef, useState } from "react";

import { admitDecodedSize, admitFile } from "../../core/admission";
import { multipleFilesNotice } from "../../core/hints";
import { isAnimatedImage, readImageHeader, type ImageHeader } from "../../core/image-header";
import { createImportGeneration } from "../../core/import-generation";
import { damagedImageSentence } from "../../core/refusal";
import {
  isAcceptedFormat,
  mimeType,
  sniffByteLength,
  sniffFormat,
  type ImageFormat,
} from "../../core/sniff";

/** The one picture a visit works on, in its upright pixels. */
export type Picture = {
  name: string;
  file: File;
  width: number;
  height: number;
  format: ImageFormat;
};

/** The line the last import left behind: a refusal or the many-files notice. */
export type ImportMessage = { kind: "refusal" | "notice"; text: string };

type Outcome = { ok: true; picture: Picture } | { ok: false; message: string };

/** The imported picture, what is being read, the last message and its cancellation generation. */
export function usePictureImport() {
  const [picture, setPicture] = useState<Picture | null>(null);
  const [reading, setReading] = useState(false);
  const [message, setMessage] = useState<ImportMessage | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const pending = useRef(0);
  const generation = useRef(createImportGeneration());

  const importFiles = useCallback((incoming: readonly File[]): Promise<Picture | null> => {
    const first = incoming[0];
    if (first === undefined) return Promise.resolve(null);
    const several = incoming.length > 1;
    const token = generation.current.next();

    pending.current += 1;
    setReading(true);
    setMessage(null);

    const job = queue.current.then(async (): Promise<Picture | null> => {
      if (!generation.current.isCurrent(token)) return null;
      const outcome = await inspect(first);
      if (!generation.current.isCurrent(token)) return null;

      if (outcome.ok) {
        setPicture(outcome.picture);
        setMessage(several ? { kind: "notice", text: multipleFilesNotice } : null);
        return outcome.picture;
      }

      setMessage({ kind: "refusal", text: outcome.message });
      return null;
    });

    const settled = job
      .catch(() => {
        if (generation.current.isCurrent(token)) {
          setMessage({ kind: "refusal", text: damagedImageSentence });
        }
        return null;
      })
      .finally(() => {
        pending.current -= 1;
        if (pending.current === 0) setReading(false);
      });

    queue.current = settled.then(
      () => undefined,
      () => undefined,
    );

    return settled;
  }, []);

  const remove = useCallback(() => {
    generation.current.next();
    setPicture(null);
    setMessage(null);
    setReading(false);
  }, []);

  return { picture, reading, message, importFiles, remove };
}

async function inspect(file: File): Promise<Outcome> {
  try {
    const head = new Uint8Array(await file.slice(0, sniffByteLength).arrayBuffer());
    const format = sniffFormat(head);
    let bytes = new Uint8Array();
    let header: ImageHeader | null = null;
    let animated = false;

    if (format !== null && isAcceptedFormat(format)) {
      bytes = new Uint8Array(await file.arrayBuffer());
      header = readImageHeader(format, bytes);
      animated = isAnimatedImage(format, bytes);
    }

    const admitted = admitFile({ size: file.size, format, header, animated });

    if (!admitted.ok) return { ok: false, message: admitted.message };

    const blob = new Blob([bytes], { type: mimeType(admitted.format) });
    const bitmap = await createImageBitmap(blob, { imageOrientation: "from-image" });

    try {
      const tooMany = admitDecodedSize({ width: bitmap.width, height: bitmap.height });
      if (tooMany !== null) return { ok: false, message: tooMany };

      return {
        ok: true,
        picture: {
          name: file.name,
          file,
          width: bitmap.width,
          height: bitmap.height,
          format: admitted.format,
        },
      };
    } finally {
      bitmap.close();
    }
  } catch {
    return { ok: false, message: damagedImageSentence };
  }
}
