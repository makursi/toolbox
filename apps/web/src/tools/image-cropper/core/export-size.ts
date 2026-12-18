import type { Size } from "./frame";

/**
 * The pixel size an export is drawn at: the crop's own pixels, rounded to whole
 * pixels with every side at least one.
 */
export function exportSize(crop: Size): Size {
  return {
    width: Math.max(1, Math.round(crop.width)),
    height: Math.max(1, Math.round(crop.height)),
  };
}
