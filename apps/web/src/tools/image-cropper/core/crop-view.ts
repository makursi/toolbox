import { initialFrame, type CropFrame, type Size } from "./frame";
import { DEFAULT_RATIO, ratioAspects, reshapeFrame, type Ratio } from "./ratios";

/** A point in the stage's units or in the upright picture's source pixels. */
export type Point = { x: number; y: number };

/**
 * The crop view: the stage is the upright picture's box at 100% (0..width,
 * 0..height in stage units); the frame, the picture's display scale and its
 * top-left offset are all in those stage units.
 */
export type CropView = {
  picture: Size;
  frame: CropFrame;
  ratio: Ratio;
  scale: number;
  offset: Point;
};

export type Handle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

/** The eight handles in the order they are named: corners, edges, corners. */
export const HANDLES: readonly Handle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];

/** The furthest the picture may be enlarged from its 100% stage size. */
export const MAX_SCALE = 8;

/** One press of a zoom control or key multiplies the zoom by this factor. */
export const ZOOM_STEP = 1.1;

/** A fresh view: the whole picture inside a frame that exactly fills the stage. */
export function initialView(picture: Size): CropView {
  return {
    picture: { width: picture.width, height: picture.height },
    frame: initialFrame(picture),
    ratio: DEFAULT_RATIO,
    scale: 1,
    offset: { x: 0, y: 0 },
  };
}

/** Select a ratio for the frame, reshaping a fixed one around its centre and area. */
export function applyRatio(view: CropView, ratio: Ratio): CropView {
  if (view.ratio === ratio) return view;
  if (ratioAspects[ratio] === null) return { ...view, ratio };
  return { ...view, ratio, frame: reshapeFrame(view.frame, ratio, frameBounds(view)) };
}

/** The picture scale at which it exactly covers the frame. */
export function coverScale(view: CropView): number {
  return Math.max(view.frame.width / view.picture.width, view.frame.height / view.picture.height);
}

/** The largest scale the view may use, bounded so a crop never falls below one source pixel. */
export function maxScale(view: CropView): number {
  return Math.min(MAX_SCALE, view.picture.width, view.picture.height);
}

/** The zoom the readout shows: 1 is the scale where the picture exactly covers the frame. */
export function zoomOf(view: CropView): number {
  return view.scale / coverScale(view);
}

/** The zoom readout as a whole percentage. */
export function zoomPercent(view: CropView): number {
  return Math.round(zoomOf(view) * 100);
}

/** The picture's displayed rectangle in stage units. */
export function displayRect(view: CropView): CropFrame {
  return {
    x: view.offset.x,
    y: view.offset.y,
    width: view.picture.width * view.scale,
    height: view.picture.height * view.scale,
  };
}

/** The part of the stage where both the stage and the picture allow the frame to live. */
export function frameBounds(view: CropView): CropFrame {
  const picture = displayRect(view);
  const right = Math.min(view.picture.width, picture.x + picture.width);
  const bottom = Math.min(view.picture.height, picture.y + picture.height);
  const left = Math.max(0, picture.x);
  const top = Math.max(0, picture.y);

  return {
    x: left,
    y: top,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top),
  };
}

/** Whether the displayed picture still covers the whole frame. */
export function pictureCoversFrame(view: CropView): boolean {
  const picture = displayRect(view);
  return (
    picture.x <= view.frame.x &&
    picture.y <= view.frame.y &&
    picture.x + picture.width >= view.frame.x + view.frame.width &&
    picture.y + picture.height >= view.frame.y + view.frame.height
  );
}

/** The point in the upright source pixels under a stage point. */
export function toSource(view: CropView, point: Point): Point {
  return { x: (point.x - view.offset.x) / view.scale, y: (point.y - view.offset.y) / view.scale };
}

/** The stage point at which an upright source pixel is drawn. */
export function toView(view: CropView, point: Point): Point {
  return { x: view.offset.x + point.x * view.scale, y: view.offset.y + point.y * view.scale };
}

/** The middle of the frame in stage units. */
export function frameCentre(view: CropView): Point {
  return { x: view.frame.x + view.frame.width / 2, y: view.frame.y + view.frame.height / 2 };
}

/** The frame in upright source pixels: the crop the preview and the export share. */
export function cropOf(view: CropView): CropFrame {
  const source = toSource(view, { x: view.frame.x, y: view.frame.y });
  const right = source.x + view.frame.width / view.scale;
  const bottom = source.y + view.frame.height / view.scale;
  const left = clamp(source.x, 0, view.picture.width);
  const top = clamp(source.y, 0, view.picture.height);
  const clippedRight = clamp(right, 0, view.picture.width);
  const clippedBottom = clamp(bottom, 0, view.picture.height);

  return {
    x: left,
    y: top,
    width: Math.max(0, clippedRight - left),
    height: Math.max(0, clippedBottom - top),
  };
}

/**
 * Zoom to a multiple of the cover scale, keeping the source point under the
 * anchor in place and clamping the picture so it still covers the frame.
 */
export function zoomTo(view: CropView, targetZoom: number, anchor = frameCentre(view)): CropView {
  const minimum = coverScale(view);
  const scale = clamp(targetZoom * minimum, minimum, Math.max(minimum, maxScale(view)));
  if (scale === view.scale) return view;

  const source = toSource(view, anchor);
  const desired = { x: anchor.x - source.x * scale, y: anchor.y - source.y * scale };

  return { ...view, scale, offset: clampOffset(view, scale, desired) };
}

/** Multiply the current zoom by a factor. */
export function zoomBy(view: CropView, factor: number): CropView {
  return zoomTo(view, zoomOf(view) * factor);
}

export function zoomIn(view: CropView): CropView {
  return zoomBy(view, ZOOM_STEP);
}

export function zoomOut(view: CropView): CropView {
  return zoomBy(view, 1 / ZOOM_STEP);
}

/** Move the picture by a stage-unit delta, clamped so no band of stage shows inside the frame. */
export function movePicture(view: CropView, delta: Point): CropView {
  const desired = { x: view.offset.x + delta.x, y: view.offset.y + delta.y };
  const offset = clampOffset(view, view.scale, desired);
  if (offset.x === view.offset.x && offset.y === view.offset.y) return view;
  return { ...view, offset };
}

/** Drag a handle by a stage-unit delta, clamped to the picture bounds and the one-pixel floor. */
export function resizeFrame(view: CropView, handle: Handle, delta: Point): CropView {
  const aspect = ratioAspects[view.ratio];
  if (aspect !== null) return resizeLockedFrame(view, handle, delta, aspect);

  const { frame } = view;
  const bounds = frameBounds(view);
  const minWidth = view.scale;
  const minHeight = view.scale;

  let left = frame.x;
  let right = frame.x + frame.width;
  let top = frame.y;
  let bottom = frame.y + frame.height;

  if (handle === "w" || handle === "nw" || handle === "sw") {
    left = clamp(left + delta.x, bounds.x, right - minWidth);
  }
  if (handle === "e" || handle === "ne" || handle === "se") {
    right = clamp(right + delta.x, left + minWidth, bounds.x + bounds.width);
  }
  if (handle === "n" || handle === "nw" || handle === "ne") {
    top = clamp(top + delta.y, bounds.y, bottom - minHeight);
  }
  if (handle === "s" || handle === "sw" || handle === "se") {
    bottom = clamp(bottom + delta.y, top + minHeight, bounds.y + bounds.height);
  }

  if (
    left === frame.x &&
    top === frame.y &&
    right === frame.x + frame.width &&
    bottom === frame.y + frame.height
  ) {
    return view;
  }

  return {
    ...view,
    frame: { x: left, y: top, width: right - left, height: bottom - top },
  };
}

function resizeLockedFrame(view: CropView, handle: Handle, delta: Point, aspect: number): CropView {
  const { frame } = view;
  const bounds = frameBounds(view);
  const minSide = view.scale;
  const minWidth = Math.max(minSide, minSide * aspect);
  const centreX = frame.x + frame.width / 2;
  const centreY = frame.y + frame.height / 2;

  if (handle === "e" || handle === "w") {
    const right = handle === "e";
    const anchorX = right ? frame.x : frame.x + frame.width;
    const maxFromX = right ? bounds.x + bounds.width - anchorX : anchorX - bounds.x;
    const maxHalfHeight = Math.min(centreY - bounds.y, bounds.y + bounds.height - centreY);
    const maxWidth = Math.max(0, Math.min(maxFromX, 2 * maxHalfHeight * aspect));
    const desired = frame.width + (right ? delta.x : -delta.x);
    const width = clamp(desired, Math.min(minWidth, maxWidth), maxWidth);
    const height = width / aspect;
    return withFrame(view, {
      x: right ? anchorX : anchorX - width,
      y: centreY - height / 2,
      width,
      height,
    });
  }

  if (handle === "n" || handle === "s") {
    const south = handle === "s";
    const anchorY = south ? frame.y : frame.y + frame.height;
    const maxFromY = south ? bounds.y + bounds.height - anchorY : anchorY - bounds.y;
    const maxHalfWidth = Math.min(centreX - bounds.x, bounds.x + bounds.width - centreX);
    const maxHeight = Math.max(0, Math.min(maxFromY, (2 * maxHalfWidth) / aspect));
    const desired = frame.height + (south ? delta.y : -delta.y);
    const minHeight = Math.max(minSide, minSide / aspect);
    const height = clamp(desired, Math.min(minHeight, maxHeight), maxHeight);
    const width = height * aspect;
    return withFrame(view, {
      x: centreX - width / 2,
      y: south ? anchorY : anchorY - height,
      width,
      height,
    });
  }

  const right = handle === "ne" || handle === "se";
  const south = handle === "se" || handle === "sw";
  const anchorX = right ? frame.x : frame.x + frame.width;
  const anchorY = south ? frame.y : frame.y + frame.height;
  const maxFromX = right ? bounds.x + bounds.width - anchorX : anchorX - bounds.x;
  const maxFromY = south ? bounds.y + bounds.height - anchorY : anchorY - bounds.y;
  const maxWidth = Math.max(0, Math.min(maxFromX, maxFromY * aspect));
  const rawWidth = frame.width + (right ? delta.x : -delta.x);
  const rawHeight = frame.height + (south ? delta.y : -delta.y);
  const widthFromHeight = rawHeight * aspect;
  const desired =
    Math.abs(rawWidth - frame.width) >= Math.abs(widthFromHeight - frame.width)
      ? rawWidth
      : widthFromHeight;
  const width = clamp(desired, Math.min(minWidth, maxWidth), maxWidth);
  const height = width / aspect;
  return withFrame(view, {
    x: right ? anchorX : anchorX - width,
    y: south ? anchorY : anchorY - height,
    width,
    height,
  });
}

function withFrame(view: CropView, frame: CropFrame): CropView {
  if (
    frame.x === view.frame.x &&
    frame.y === view.frame.y &&
    frame.width === view.frame.width &&
    frame.height === view.frame.height
  ) {
    return view;
  }
  return { ...view, frame };
}

function clampOffset(view: CropView, scale: number, desired: Point): Point {
  const minX = view.frame.x + view.frame.width - view.picture.width * scale;
  const minY = view.frame.y + view.frame.height - view.picture.height * scale;

  return {
    x: clamp(desired.x, Math.min(minX, view.frame.x), view.frame.x),
    y: clamp(desired.y, Math.min(minY, view.frame.y), view.frame.y),
  };
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), maximum);
}
