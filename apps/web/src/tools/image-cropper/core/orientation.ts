import { ascii, startsWith } from "./bytes";

/** The eight orientation values EXIF defines, in the order it defines them. */
export type ExifOrientation = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

/** Every value, for tests and for a caller that wants to walk the table. */
export const ORIENTATIONS = [1, 2, 3, 4, 5, 6, 7, 8] as const satisfies readonly ExifOrientation[];

/** Whether this value turns the picture by a quarter, swapping its two sides. */
export function swapsSides(orientation: ExifOrientation): boolean {
  return orientation >= 5;
}

/**
 * The picture's dimensions as a visitor sees them.
 *
 * The last four values turn the picture by a quarter, so the stored width and
 * height swap with it. The pixel count is unchanged, so the pixel limit holds
 * either way.
 */
export function displaySize(
  size: { width: number; height: number },
  orientation: ExifOrientation,
): { width: number; height: number } {
  return swapsSides(orientation)
    ? { width: size.height, height: size.width }
    : { width: size.width, height: size.height };
}

/**
 * Read the orientation out of one `APP1` segment's payload.
 *
 * `payload` starts at the segment's data, so it begins with the `Exif\0\0`
 * signature followed by a TIFF header and its first directory. A segment that
 * is not Exif, a directory that does not reach the tag, a tag of another type
 * and a value outside 1-8 all answer `null`: the caller then treats the
 * picture as upright.
 */
export function readExifOrientation(payload: Uint8Array): ExifOrientation | null {
  if (payload.byteLength < 14) return null;
  const signature = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00];
  if (!startsWith(payload, signature)) return null;

  const tiff = 6;
  const order = ascii(payload, tiff, 2);
  if (order !== "II" && order !== "MM") return null;

  const view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
  const little = order === "II";

  if (u16(view, tiff + 2, little) !== 42) return null;

  const directory = tiff + u32(view, tiff + 4, little);
  if (directory + 2 > payload.byteLength) return null;

  const count = u16(view, directory, little);
  if (directory + 2 + count * 12 > payload.byteLength) return null;

  for (let entry = 0; entry < count; entry += 1) {
    const at = directory + 2 + entry * 12;
    if (u16(view, at, little) !== 0x0112) continue;

    // Orientation is a SHORT with one value.
    if (u16(view, at + 2, little) !== 3 || u32(view, at + 4, little) < 1) return null;

    return asOrientation(u16(view, at + 8, little));
  }

  return null;
}

function asOrientation(value: number): ExifOrientation | null {
  return ORIENTATIONS.find((orientation) => orientation === value) ?? null;
}

function u16(view: DataView, offset: number, little: boolean): number {
  return little ? view.getUint16(offset, true) : view.getUint16(offset, false);
}

function u32(view: DataView, offset: number, little: boolean): number {
  return little ? view.getUint32(offset, true) : view.getUint32(offset, false);
}
