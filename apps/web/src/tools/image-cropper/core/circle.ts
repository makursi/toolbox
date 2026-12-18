import { flattenBackground, keepsAlpha, type ExportFormat } from "./formats";
import type { Size } from "./frame";

/** The circle inscribed in an avatar export's bounds, in output pixels. */
export function circleMask(size: Size): { cx: number; cy: number; radius: number } {
  return {
    cx: size.width / 2,
    cy: size.height / 2,
    radius: Math.min(size.width, size.height) / 2,
  };
}

/** The colour outside the avatar circle for a format that cannot carry alpha; null keeps transparency. */
export function circleBackdrop(format: ExportFormat): string | null {
  return keepsAlpha(format) ? null : flattenBackground;
}
