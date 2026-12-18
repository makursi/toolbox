import type { Size } from "./frame";
import type { ImageHeader } from "./image-header";
import {
  fileTooLargeSentence,
  imageTooManyPixelsSentence,
  MAX_IMAGE_BYTES,
  MAX_IMAGE_PIXELS,
} from "./limits";
import { displaySize, type ExifOrientation } from "./orientation";
import {
  animatedImageSentence,
  damagedImageSentence,
  notAnImageSentence,
  unsupportedFormatSentence,
} from "./refusal";
import { isAcceptedFormat, type ImageFormat, type SniffedFormat } from "./sniff";

/** What the caller knows about one incoming file before the decision. */
export type Candidate = {
  size: number;
  format: SniffedFormat | null;
  header: ImageHeader | null;
  animated: boolean;
};

/** One file's outcome. */
export type Admission =
  | { ok: true; format: ImageFormat; size: Size; orientation: ExifOrientation }
  | { ok: false; message: string };

/**
 * Decide whether one file enters, in this order: the format its bytes name,
 * the file's byte limit, whether it is animated, its header and its pixels.
 */
export function admitFile(candidate: Candidate): Admission {
  const { format } = candidate;
  if (format === null) return { ok: false, message: notAnImageSentence };
  if (!isAcceptedFormat(format)) return { ok: false, message: unsupportedFormatSentence };
  if (candidate.size > MAX_IMAGE_BYTES) {
    return { ok: false, message: fileTooLargeSentence(candidate.size) };
  }
  if (candidate.animated) return { ok: false, message: animatedImageSentence };
  if (candidate.header === null) return { ok: false, message: damagedImageSentence };

  const size = displaySize(candidate.header.size, candidate.header.orientation);
  if (size.width * size.height > MAX_IMAGE_PIXELS) {
    return { ok: false, message: imageTooManyPixelsSentence(size.width, size.height) };
  }

  return { ok: true, format, size, orientation: candidate.header.orientation };
}

/** The pixel limit, asked again of the decoded bitmap's real dimensions. */
export function admitDecodedSize(size: Size): string | null {
  return size.width * size.height > MAX_IMAGE_PIXELS
    ? imageTooManyPixelsSentence(size.width, size.height)
    : null;
}
