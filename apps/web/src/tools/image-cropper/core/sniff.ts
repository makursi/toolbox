/** Reads an image's format from its leading bytes rather than its name or declared type. */

import { ascii, PNG_SIGNATURE, startsWith } from "./bytes";

/** The formats this Tool accepts. */
export type ImageFormat = "jpeg" | "png" | "webp";

/** Images a visitor can have that this Tool recognises and does not take. */
export type UnsupportedImageFormat = "avif" | "bmp" | "gif" | "heic";

/** Everything the sniffer can name. */
export type SniffedFormat = ImageFormat | UnsupportedImageFormat;

/** The leading bytes `sniffFormat` needs for every signature and the ISO-BMFF brands. */
export const sniffByteLength = 96;

const acceptedFormats: ReadonlySet<SniffedFormat> = new Set<SniffedFormat>(["jpeg", "png", "webp"]);

/** Whether a sniffed format is one this Tool takes. */
export function isAcceptedFormat(format: SniffedFormat): format is ImageFormat {
  return acceptedFormats.has(format);
}

/** The MIME type the accepted format's bytes promised. */
export function mimeType(format: ImageFormat): string {
  return format === "jpeg" ? "image/jpeg" : `image/${format}`;
}

const avifBrands = new Set(["avif", "avis", "avio"]);
const heicBrands = new Set([
  "heic",
  "heix",
  "hevc",
  "hevx",
  "heim",
  "heis",
  "hevm",
  "hevs",
  "mif1",
  "msf1",
]);

/**
 * Read the format from a file's leading bytes, or `null` when they are not an
 * image this Tool can name at all.
 */
export function sniffFormat(bytes: Uint8Array): SniffedFormat | null {
  if (startsWith(bytes, PNG_SIGNATURE)) return "png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") return "webp";
  if (ascii(bytes, 0, 6) === "GIF87a" || ascii(bytes, 0, 6) === "GIF89a") return "gif";
  if (bytes[0] === 0x42 && bytes[1] === 0x4d && isBmpHeader(bytes)) return "bmp";
  if (ascii(bytes, 4, 4) === "ftyp") return sniffIsoBmff(bytes);

  return null;
}

const BMP_DIB_SIZES = new Set([40, 52, 56, 64, 108, 124]);
const BMP_CORE_BPP = new Set([1, 4, 8, 24]);
const BMP_INFO_BPP = new Set([1, 4, 8, 16, 24, 32]);

function isBmpHeader(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 26) return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const dibSize = view.getUint32(14, true);

  if (dibSize === 12) {
    return (
      view.getUint16(18, true) > 0 &&
      view.getUint16(20, true) > 0 &&
      view.getUint16(22, true) === 1 &&
      BMP_CORE_BPP.has(view.getUint16(24, true))
    );
  }

  return (
    BMP_DIB_SIZES.has(dibSize) &&
    bytes.byteLength >= 30 &&
    view.getInt32(18, true) > 0 &&
    view.getInt32(22, true) !== 0 &&
    view.getUint16(26, true) === 1 &&
    BMP_INFO_BPP.has(view.getUint16(28, true))
  );
}

function sniffIsoBmff(bytes: Uint8Array): SniffedFormat | null {
  const brands = new Set<string>();
  const boxSize = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(0);
  const end = Math.min(bytes.length, boxSize === 0 ? bytes.length : boxSize, sniffByteLength);

  // The major brand sits at byte 8 and the compatible brands follow in four-byte groups.
  for (let offset = 8; offset + 4 <= end; offset += 4) {
    const brand = ascii(bytes, offset, 4);
    if (brand !== null) brands.add(brand);
  }

  for (const brand of brands) if (avifBrands.has(brand)) return "avif";
  for (const brand of brands) if (heicBrands.has(brand)) return "heic";

  return null;
}
