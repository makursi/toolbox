"use client";

import { useCallback, useRef, useState } from "react";

import { admitDecodedSize, admitFile } from "../../core/admission";
import { multipleFilesNotice } from "../../core/hints";
import { isAnimatedImage, readImageHeader } from "../../core/image-header";
import { fileTooLargeSentence, MAX_IMAGE_BYTES } from "../../core/limits";
import {
  damagedImageSentence,
  notAnImageSentence,
  unsupportedFormatSentence,
} from "../../core/refusal";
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

/**
 * The imported picture, what is being read, and the sentence the last import
 * left. Files are admitted by their bytes and decoded once to check the pixels
 * the header promised.
 */
export function usePictureImport() {
  const [picture, setPicture] = useState<Picture | null>(null);
  const [reading, setReading] = useState(false);
  const [message, setMessage] = useState<ImportMessage | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const pending = useRef(0);

  const importFiles = useCallback((incoming: readonly File[]): Promise<Picture | null> => {
    const first = incoming[0];
    if (first === undefined) return Promise.resolve(null);
    const several = incoming.length > 1;

    pending.current += 1;
    setReading(true);
    setMessage(null);

    const job = queue.current.then(async (): Promise<Picture | null> => {
      const outcome = await inspect(first);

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
        setMessage({ kind: "refusal", text: damagedImageSentence });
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
    setPicture(null);
    setMessage(null);
  }, []);

  return { picture, reading, message, importFiles, remove };
}

async function inspect(file: File): Promise<Outcome> {
  try {
    const head = new Uint8Array(await file.slice(0, sniffByteLength).arrayBuffer());
    const format = sniffFormat(head);

    if (format === null) return { ok: false, message: notAnImageSentence };
    if (!isAcceptedFormat(format)) return { ok: false, message: unsupportedFormatSentence };
    if (file.size > MAX_IMAGE_BYTES) {
      return { ok: false, message: fileTooLargeSentence(file.size) };
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const header = readImageHeader(format, bytes);
    const animated = isAnimatedImage(format, bytes);
    const admitted = admitFile({ size: file.size, format, header, animated });

    if (!admitted.ok) return { ok: false, message: admitted.message };

    const blob = new Blob([bytes], { type: mimeType(format) });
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
          format,
        },
      };
    } finally {
      bitmap.close();
    }
  } catch {
    return { ok: false, message: damagedImageSentence };
  }
}
