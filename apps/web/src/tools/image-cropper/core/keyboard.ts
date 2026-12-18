import type { Point } from "./crop-view";

const ARROW_SCREEN_PIXELS = 1;
const SHIFT_ARROW_SCREEN_PIXELS = 10;

/**
 * The stage-unit delta an arrow key asks for when the picture spans
 * `pictureWidth` units over a stage `stageWidth` wide: one screen pixel, or
 * ten with Shift. Null for any other key or a stage that is not laid out.
 */
export function arrowDelta(
  key: string,
  shift: boolean,
  pictureWidth: number,
  stageWidth: number,
): Point | null {
  let x = 0;
  let y = 0;
  switch (key) {
    case "ArrowLeft":
      x = -1;
      break;
    case "ArrowRight":
      x = 1;
      break;
    case "ArrowUp":
      y = -1;
      break;
    case "ArrowDown":
      y = 1;
      break;
    default:
      return null;
  }
  if (!(stageWidth > 0) || !(pictureWidth > 0)) return null;

  const step =
    (pictureWidth / stageWidth) * (shift ? SHIFT_ARROW_SCREEN_PIXELS : ARROW_SCREEN_PIXELS);
  return { x: x * step, y: y * step };
}

/** The next item in the arrow key's direction, wrapping at either end, or `null`. */
export function arrowChoice<T>(items: readonly T[], current: T, key: string): T | null {
  const direction =
    key === "ArrowRight" || key === "ArrowDown"
      ? 1
      : key === "ArrowLeft" || key === "ArrowUp"
        ? -1
        : 0;
  if (direction === 0 || items.length === 0) return null;

  const index = items.indexOf(current);
  if (index === -1) return null;

  return items[(index + direction + items.length) % items.length] ?? null;
}
