import { ascii, startsWith } from "./bytes";
import type { Size } from "./frame";

/** The eight orientation values EXIF defines, in the order it defines them. */
export type ExifOrientation = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

/** Every value, for tests and for a caller that wants to walk the table. */
export const ORIENTATIONS = [1, 2, 3, 4, 5, 6, 7, 8] as const satisfies readonly ExifOrientation[];

/** The eight ways the upright picture can be turned and flipped; 1 is upright. */
export type PictureOrientation = ExifOrientation;

/** The four controls that reorient the picture. */
export type OrientationAction =
  | "rotate-left"
  | "rotate-right"
  | "flip-horizontal"
  | "flip-vertical";

/** The state each control applies to a fresh picture, in the EXIF numbering. */
export const ACTION_ORIENTATIONS: Record<OrientationAction, PictureOrientation> = {
  "rotate-left": 8,
  "rotate-right": 6,
  "flip-horizontal": 2,
  "flip-vertical": 4,
};

/** The affine map from upright source pixels to oriented pixels. */
export type OrientationTransform = {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
};

const matrices: Record<PictureOrientation, readonly [number, number, number, number]> = {
  1: [1, 0, 0, 1],
  2: [-1, 0, 0, 1],
  3: [-1, 0, 0, -1],
  4: [1, 0, 0, -1],
  5: [0, 1, 1, 0],
  6: [0, 1, -1, 0],
  7: [0, -1, -1, 0],
  8: [0, -1, 1, 0],
};

/** Compose one control after the picture's current orientation. */
export function applyOrientationAction(
  current: PictureOrientation,
  action: OrientationAction,
): PictureOrientation {
  const actionMatrix = matrices[ACTION_ORIENTATIONS[action]];
  const currentMatrix = matrices[current];
  const [a1, b1, c1, d1] = actionMatrix;
  const [a2, b2, c2, d2] = currentMatrix;
  const product: [number, number, number, number] = [
    a1 * a2 + c1 * b2,
    b1 * a2 + d1 * b2,
    a1 * c2 + c1 * d2,
    b1 * c2 + d1 * d2,
  ];

  const next = ORIENTATIONS.find((orientation) =>
    matrices[orientation].every((value, index) => value === product[index]),
  );
  if (next === undefined) throw new Error("the orientation matrices are not closed");
  return next;
}

/**
 * The affine map from upright source pixels to oriented pixels:
 * x' = a x + c y + e, y' = b x + d y + f.
 */
export function orientationTransform(
  orientation: PictureOrientation,
  size: Size,
): OrientationTransform {
  const [a, b, c, d] = matrices[orientation];
  const oriented = displaySize(size, orientation);

  return {
    a,
    b,
    c,
    d,
    e: oriented.width / 2 - (a * size.width + c * size.height) / 2,
    f: oriented.height / 2 - (b * size.width + d * size.height) / 2,
  };
}

/** The oriented pixel under an upright source pixel. */
export function orientPoint(
  orientation: PictureOrientation,
  point: { x: number; y: number },
  size: Size,
): { x: number; y: number } {
  const { a, b, c, d, e, f } = orientationTransform(orientation, size);
  return { x: a * point.x + c * point.y + e, y: b * point.x + d * point.y + f };
}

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
