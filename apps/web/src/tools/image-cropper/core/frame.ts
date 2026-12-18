/** Pixel dimensions of an upright picture or a crop frame. */
export type Size = { width: number; height: number };

/** A crop rectangle in the upright picture's pixels; x and y are its top-left corner. */
export type CropFrame = { x: number; y: number; width: number; height: number };

/** The frame a fresh picture starts with: the whole picture from its own top-left corner. */
export function initialFrame(picture: Size): CropFrame {
  return { x: 0, y: 0, width: picture.width, height: picture.height };
}
