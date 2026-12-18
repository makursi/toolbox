import type { Size } from "./frame";
import { exportPixelLimit, exportSideLimit, widthRange } from "./hints";

const MIN_EXPORT_WIDTH = 1;
const MAX_EXPORT_WIDTH = 8192;
const MAX_EXPORT_SIDE = 8192;
const MAX_EXPORT_PIXELS = 40_000_000;

export type ExportPlan = {
  /** The requested width, or `null` when the field is empty. */
  width: number | null;
  /** The output pixels, or `null` when a guard refuses the export. */
  size: Size | null;
  /** The approved sentence for a refused export. */
  reason: string | null;
};

/**
 * The pixel size an export is drawn at: the crop's own pixels when `width` is
 * empty, otherwise that width with the height following the crop's shape.
 * Every side is rounded to whole pixels and is at least one.
 */
export function exportSize(crop: Size, width?: number | null): Size {
  if (width !== undefined && width !== null) {
    return {
      width,
      height: Math.max(1, Math.round((width * crop.height) / crop.width)),
    };
  }

  return {
    width: Math.max(1, Math.round(crop.width)),
    height: Math.max(1, Math.round(crop.height)),
  };
}

/**
 * Decides the output size from the width field: an empty field uses the crop's
 * own pixels, a whole width from 1 to 8192 scales the height, and a size with
 * a side over 8192 or a total over 40 million pixels is refused.
 */
export function exportPlan(crop: Size, widthInput: string): ExportPlan {
  const trimmed = widthInput.trim();
  if (trimmed === "") return bounded(exportSize(crop), null);

  if (!/^\d+$/.test(trimmed)) return refused();

  const width = Number(trimmed);
  if (!Number.isSafeInteger(width) || width < MIN_EXPORT_WIDTH || width > MAX_EXPORT_WIDTH) {
    return refused();
  }

  return bounded(exportSize(crop, width), width);
}

function bounded(size: Size, width: number | null): ExportPlan {
  if (Math.max(size.width, size.height) > MAX_EXPORT_SIDE) {
    return { size: null, width: null, reason: exportSideLimit };
  }
  if (size.width * size.height > MAX_EXPORT_PIXELS) {
    return { size: null, width: null, reason: exportPixelLimit };
  }
  return { size, width, reason: null };
}

function refused(): ExportPlan {
  return { size: null, width: null, reason: widthRange };
}
