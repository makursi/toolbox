/**
 * How much one picture may be: the file's bytes and the pixels one decode
 * would ask for. Each refusal names the real number and the limit it crossed.
 */

const MEGABYTE = 1024 * 1024;
const PIXELS_PER_WAN = 10_000;

/** The per-file byte limit, in megabytes, as the sentence names it. */
export const MAX_IMAGE_MEGABYTES = 20;

/** The per-file byte limit. */
export const MAX_IMAGE_BYTES = MAX_IMAGE_MEGABYTES * MEGABYTE;

/**
 * The most pixels one image may decode to. A header can name this many in a
 * few dozen bytes, so the count is read from the header before decoding and
 * again from the decoded bitmap.
 */
export const MAX_IMAGE_PIXELS = 40_000_000;

/** Why a file was refused because of its size. */
export function fileTooLargeSentence(bytes: number): string {
  return `这个文件有 ${megabytes(bytes)} MB，上限是 ${String(MAX_IMAGE_MEGABYTES)} MB。`;
}

/** Why an image was refused because one decode would be too large. */
export function imageTooManyPixelsSentence(width: number, height: number): string {
  return `这张图有 ${String(width)} × ${String(height)} 像素，上限是 ${String(MAX_IMAGE_PIXELS / PIXELS_PER_WAN)} 万。`;
}

function megabytes(bytes: number): string {
  const tenths = Math.ceil((bytes / MEGABYTE) * 10);

  return tenths % 10 === 0 ? String(tenths / 10) : (tenths / 10).toFixed(1);
}
