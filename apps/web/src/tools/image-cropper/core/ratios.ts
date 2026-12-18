import type { CropFrame } from "./frame";

/** The ratio choices in display order; 自由 is the default and releases the width/height link. */
export const RATIOS = ["free", "1:1", "3:4", "4:3", "16:9", "9:16", "2:3", "5:7"] as const;

export type Ratio = (typeof RATIOS)[number];

export const DEFAULT_RATIO: Ratio = "free";

/** Width divided by height for each fixed ratio; 自由 has no fixed aspect. */
export const ratioAspects: Record<Ratio, number | null> = {
  free: null,
  "1:1": 1,
  "3:4": 3 / 4,
  "4:3": 4 / 3,
  "16:9": 16 / 9,
  "9:16": 9 / 16,
  "2:3": 2 / 3,
  "5:7": 5 / 7,
};

/** The frame's area in squared frame units. */
export function frameArea(frame: CropFrame): number {
  return frame.width * frame.height;
}

/**
 * Reshapes `frame` to `ratio` around the same centre and area, scaled down and
 * clamped into `bounds` when the new shape would leave them; 自由 returns the
 * frame unchanged.
 */
export function reshapeFrame(frame: CropFrame, ratio: Ratio, bounds: CropFrame): CropFrame {
  const aspect = ratioAspects[ratio];
  if (aspect === null) return frame;

  const centre = { x: frame.x + frame.width / 2, y: frame.y + frame.height / 2 };
  const area = frameArea(frame);
  let width = Math.sqrt(area * aspect);
  let height = Math.sqrt(area / aspect);
  const scale = Math.min(1, bounds.width / width, bounds.height / height);
  width *= scale;
  height *= scale;

  return {
    x: clamp(centre.x - width / 2, bounds.x, bounds.x + bounds.width - width),
    y: clamp(centre.y - height / 2, bounds.y, bounds.y + bounds.height - height),
    width,
    height,
  };
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), maximum);
}
