import { ascii } from "./bytes";
import type { Size } from "./frame";
import { readExifOrientation, type ExifOrientation } from "./orientation";
import type { ImageFormat } from "./sniff";

/** An accepted image's header: the dimensions it stores and the EXIF turn. */
export type ImageHeader = { size: Size; orientation: ExifOrientation };

/**
 * An accepted image's header, or `null` when the bytes stop before it.
 *
 * JPEG walks its marker segments for the frame and `APP1/Exif`; PNG and WebP
 * put the size in their first chunk and carry no orientation this Tool reads.
 */
export function readImageHeader(format: ImageFormat, bytes: Uint8Array): ImageHeader | null {
  if (format === "jpeg") return readJpegHeader(bytes);

  const size = format === "png" ? readPngSize(bytes) : readWebpSize(bytes);

  return size === null ? null : { size, orientation: 1 };
}

const pngSignature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function readPngSize(bytes: Uint8Array): Size | null {
  if (bytes.byteLength < 24) return null;
  if (!pngSignature.every((byte, index) => bytes[index] === byte)) return null;
  if (ascii(bytes, 12, 4) !== "IHDR") return null;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  return sizeOrNull(view.getUint32(16), view.getUint32(20));
}

/**
 * The first chunk of a WebP says which variant it is and where the size lives:
 * `VP8X` for an extended file keeps the canvas size after its flags, while
 * `VP8 ` and `VP8L` put it inside the frame header.
 */
function readWebpSize(bytes: Uint8Array): Size | null {
  if (bytes.byteLength < 21) return null;
  if (ascii(bytes, 0, 4) !== "RIFF" || ascii(bytes, 8, 4) !== "WEBP") return null;

  switch (ascii(bytes, 12, 4)) {
    case "VP8X": {
      if (bytes.byteLength < 30) return null;

      return sizeOrNull(1 + little(bytes, 24, 3), 1 + little(bytes, 27, 3));
    }
    case "VP8 ": {
      if (bytes.byteLength < 30) return null;
      if (bytes[23] !== 0x9d || bytes[24] !== 0x01 || bytes[25] !== 0x2a) return null;

      return sizeOrNull(little(bytes, 26, 2) & 0x3fff, little(bytes, 28, 2) & 0x3fff);
    }
    case "VP8L": {
      if (bytes.byteLength < 25 || bytes[20] !== 0x2f) return null;

      const packed = little(bytes, 21, 4);

      return sizeOrNull(1 + (packed & 0x3fff), 1 + ((packed >> 14) & 0x3fff));
    }
    default:
      return null;
  }
}

function sizeOrNull(width: number, height: number): Size | null {
  return width === 0 || height === 0 ? null : { width, height };
}

function little(bytes: Uint8Array, offset: number, length: number): number {
  let value = 0;
  for (let index = 0; index < length; index += 1) {
    value |= (bytes[offset + index] ?? 0) << (index * 8);
  }

  return value;
}

const frameMarkers = new Set([
  0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
]);

function isStandalone(marker: number): boolean {
  return marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7);
}

function readJpegHeader(bytes: Uint8Array): ImageHeader | null {
  if (bytes.byteLength < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 2;
  let orientation: ExifOrientation | null = null;

  while (offset + 4 <= view.byteLength) {
    if (view.getUint8(offset) !== 0xff) return null;

    let marker = view.getUint8(offset + 1);
    while (marker === 0xff && offset + 5 <= view.byteLength) {
      offset += 1;
      marker = view.getUint8(offset + 1);
    }

    offset += 2;

    if (marker === 0xd8) return null;
    if (isStandalone(marker)) continue;
    if (marker === 0xd9 || marker === 0xda) return null;

    if (offset + 2 > view.byteLength) return null;
    const length = view.getUint16(offset);
    if (length < 2 || offset + length > view.byteLength) return null;

    if (marker === 0xe1 && orientation === null) {
      orientation = readExifOrientation(bytes.subarray(offset + 2, offset + length));
    }

    if (frameMarkers.has(marker)) {
      if (length < 8 || offset + 8 > view.byteLength) return null;

      const height = view.getUint16(offset + 3);
      const width = view.getUint16(offset + 5);
      if (width === 0 || height === 0) return null;

      return { size: { width, height }, orientation: orientation ?? 1 };
    }

    offset += length;
  }

  return null;
}

/** Whether an accepted image carries an animation and must be refused rather than shown as one frame. */
export function isAnimatedImage(format: ImageFormat, bytes: Uint8Array): boolean {
  if (format === "png") return isApng(bytes);
  if (format === "webp") return isAnimatedWebp(bytes);

  return false;
}

function isApng(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 8) return false;
  if (!pngSignature.every((byte, index) => bytes[index] === byte)) return false;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 8;

  while (offset + 12 <= bytes.byteLength) {
    const length = view.getUint32(offset);
    const type = ascii(bytes, offset + 4, 4);

    if (type === "acTL") return true;
    if (type === "IEND") return false;

    const next = offset + 12 + length;
    if (next <= offset || next > bytes.byteLength) return false;
    offset = next;
  }

  return false;
}

const WEBP_ANIMATION_FLAG = 0x02;

function isAnimatedWebp(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 21) return false;
  if (ascii(bytes, 0, 4) !== "RIFF" || ascii(bytes, 8, 4) !== "WEBP") return false;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 12;

  while (offset + 8 <= bytes.byteLength) {
    const type = ascii(bytes, offset, 4);
    const size = view.getUint32(offset + 4, true);

    if (type === "ANIM") return true;
    if (type === "VP8X" && offset + 9 <= bytes.byteLength) {
      if (((bytes[offset + 8] ?? 0) & WEBP_ANIMATION_FLAG) !== 0) return true;
    }

    const next = offset + 8 + size + (size & 1);
    if (next <= offset || next > bytes.byteLength) return false;
    offset = next;
  }

  return false;
}
