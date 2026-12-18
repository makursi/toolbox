import { initialFrame, type CropFrame, type Size } from "./frame";
import {
  ACTION_ORIENTATIONS,
  applyOrientationAction,
  displaySize,
  orientPoint,
  swapsSides,
  type OrientationAction,
  type PictureOrientation,
} from "./orientation";
import { DEFAULT_RATIO, ratioAspects, reshapeFrame, type Ratio } from "./ratios";

/** A point or a delta in oriented picture pixels. */
export type Point = { x: number; y: number };

/**
 * The crop view: the upright picture, its orientation, the crop frame in the
 * oriented picture's pixels, the frame's ratio, and the unrefitted frame
 * carried across consecutive quarter-turns of a fixed non-square ratio.
 */
export type CropView = {
  picture: Size;
  orientation: PictureOrientation;
  frame: CropFrame;
  ratio: Ratio;
  /** The unrefitted frame in the current oriented picture's pixels. */
  turnFrame?: CropFrame;
};

export type Handle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

/** The eight handles in the order they are named: corners, edges, corners. */
export const HANDLES: readonly Handle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];

/** A fresh view: the whole picture inside a frame that exactly fills the stage. */
export function initialView(picture: Size): CropView {
  return {
    picture: { width: picture.width, height: picture.height },
    orientation: 1,
    frame: initialFrame(picture),
    ratio: DEFAULT_RATIO,
  };
}

/** The picture's pixel box after its quarter turns and flips. */
export function orientedPicture(view: CropView): Size {
  return displaySize(view.picture, view.orientation);
}

/** Select a ratio for the frame, reshaping a fixed one around its centre and area. */
export function applyRatio(view: CropView, ratio: Ratio): CropView {
  if (view.ratio === ratio) return view;
  if (ratioAspects[ratio] === null) {
    return { picture: view.picture, orientation: view.orientation, frame: view.frame, ratio };
  }
  return {
    picture: view.picture,
    orientation: view.orientation,
    frame: reshapeFrame(view.frame, ratio, frameBounds(view)),
    ratio,
  };
}

/** The oriented picture's pixel box: the whole area the crop frame may occupy. */
export function frameBounds(view: CropView): CropFrame {
  const oriented = orientedPicture(view);
  return { x: 0, y: 0, width: oriented.width, height: oriented.height };
}

/** Whether the frame lies inside the oriented picture. */
export function pictureCoversFrame(view: CropView): boolean {
  const bounds = frameBounds(view);
  return (
    view.frame.x >= bounds.x &&
    view.frame.y >= bounds.y &&
    view.frame.x + view.frame.width <= bounds.x + bounds.width &&
    view.frame.y + view.frame.height <= bounds.y + bounds.height
  );
}

/** The middle of the frame in oriented picture pixels. */
export function frameCentre(view: CropView): Point {
  return { x: view.frame.x + view.frame.width / 2, y: view.frame.y + view.frame.height / 2 };
}

/** The frame clipped to the oriented picture: the crop the preview and the export share. */
export function cropOf(view: CropView): CropFrame {
  const oriented = orientedPicture(view);
  const left = clamp(view.frame.x, 0, oriented.width);
  const top = clamp(view.frame.y, 0, oriented.height);
  const right = clamp(view.frame.x + view.frame.width, 0, oriented.width);
  const bottom = clamp(view.frame.y + view.frame.height, 0, oriented.height);

  return {
    x: left,
    y: top,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top),
  };
}

/** Drag a handle by an oriented-picture-pixel delta, clamped to the picture bounds and the one-pixel floor. */
export function resizeFrame(view: CropView, handle: Handle, delta: Point): CropView {
  const aspect = ratioAspects[view.ratio];
  if (aspect !== null) return resizeLockedFrame(view, handle, delta, aspect);

  const { frame } = view;
  const bounds = frameBounds(view);
  const minWidth = 1;
  const minHeight = 1;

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
    picture: view.picture,
    orientation: view.orientation,
    frame: { x: left, y: top, width: right - left, height: bottom - top },
    ratio: view.ratio,
  };
}

function resizeLockedFrame(view: CropView, handle: Handle, delta: Point, aspect: number): CropView {
  const { frame } = view;
  const bounds = frameBounds(view);
  const minSide = 1;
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
  return { picture: view.picture, orientation: view.orientation, frame, ratio: view.ratio };
}

/** Move the frame by an oriented-picture-pixel delta, clamped inside the picture bounds. */
export function moveFrame(view: CropView, delta: Point): CropView {
  const bounds = frameBounds(view);
  const x = clamp(
    view.frame.x + delta.x,
    bounds.x,
    bounds.x + Math.max(0, bounds.width - view.frame.width),
  );
  const y = clamp(
    view.frame.y + delta.y,
    bounds.y,
    bounds.y + Math.max(0, bounds.height - view.frame.height),
  );
  if (x === view.frame.x && y === view.frame.y) return view;
  return {
    picture: view.picture,
    orientation: view.orientation,
    frame: { ...view.frame, x, y },
    ratio: view.ratio,
  };
}

/**
 * Turn or flip the frame with the picture, carrying the unrefitted frame through
 * consecutive quarter-turns so a half turn maps the original region exactly.
 */
export function orientView(view: CropView, action: OrientationAction): CropView {
  const before = orientedPicture(view);
  const orientation = applyOrientationAction(view.orientation, action);
  const after = displaySize(view.picture, orientation);
  const transform = ACTION_ORIENTATIONS[action];
  const aspect = ratioAspects[view.ratio];
  const refits = swapsSides(transform) && aspect !== null && aspect !== 1;
  const mapped = orientFrame(
    refits ? (view.turnFrame ?? view.frame) : view.frame,
    transform,
    before,
  );
  const frame = refits
    ? reshapeFrame(mapped, view.ratio, { x: 0, y: 0, width: after.width, height: after.height })
    : mapped;
  const next: CropView = { picture: view.picture, orientation, frame, ratio: view.ratio };
  if (refits) next.turnFrame = mapped;

  return next;
}

/** The axis-aligned box one frame maps to under an orientation's pixel transform. */
function orientFrame(frame: CropFrame, orientation: PictureOrientation, size: Size): CropFrame {
  const start = orientPoint(orientation, { x: frame.x, y: frame.y }, size);
  const end = orientPoint(
    orientation,
    { x: frame.x + frame.width, y: frame.y + frame.height },
    size,
  );
  return {
    x: Math.min(start.x, end.x),
    y: Math.min(start.y, end.y),
    width: Math.abs(end.x - start.x),
    height: Math.abs(end.y - start.y),
  };
}

/** Return orientation and frame to a fresh view, keeping the chosen ratio. */
export function resetView(view: CropView): CropView {
  return applyRatio(initialView(view.picture), view.ratio);
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), maximum);
}
