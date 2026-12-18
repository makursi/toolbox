import { describe, expect, it } from "vitest";

import {
  HANDLES,
  type Handle,
  applyRatio,
  cropOf,
  frameBounds,
  initialView,
  moveFrame,
  orientView,
  orientedPicture,
  pictureCoversFrame,
  resetView,
  resizeFrame,
  type CropView,
} from "../crop-view";
import type { CropFrame, Size } from "../frame";
import {
  ACTION_ORIENTATIONS,
  ORIENTATIONS,
  applyOrientationAction,
  displaySize,
  orientPoint,
  type OrientationAction,
  type PictureOrientation,
} from "../orientation";
import { reshapeFrame } from "../ratios";

const PICTURE = { width: 320, height: 200 };
const BOUNDS: CropFrame = { x: 0, y: 0, width: 320, height: 200 };
const ACTIONS: readonly OrientationAction[] = [
  "rotate-left",
  "rotate-right",
  "flip-horizontal",
  "flip-vertical",
];

type Rect = CropFrame;

function expectRect(actual: Rect, expected: Rect, digits = 5): void {
  expect(actual.x).toBeCloseTo(expected.x, digits);
  expect(actual.y).toBeCloseTo(expected.y, digits);
  expect(actual.width).toBeCloseTo(expected.width, digits);
  expect(actual.height).toBeCloseTo(expected.height, digits);
}

function expectInside(frame: CropFrame, bounds: CropFrame): void {
  expect(frame.x).toBeGreaterThanOrEqual(bounds.x - 1e-9);
  expect(frame.y).toBeGreaterThanOrEqual(bounds.y - 1e-9);
  expect(frame.x + frame.width).toBeLessThanOrEqual(bounds.x + bounds.width + 1e-9);
  expect(frame.y + frame.height).toBeLessThanOrEqual(bounds.y + bounds.height + 1e-9);
}

/** The axis-aligned box one rectangle maps to under an orientation transform. */
function mappedRect(rect: CropFrame, orientation: PictureOrientation, size: Size): CropFrame {
  const corners = [
    { x: rect.x, y: rect.y },
    { x: rect.x + rect.width, y: rect.y },
    { x: rect.x + rect.width, y: rect.y + rect.height },
    { x: rect.x, y: rect.y + rect.height },
  ].map((corner) => orientPoint(orientation, corner, size));
  const xs = corners.map((corner) => corner.x);
  const ys = corners.map((corner) => corner.y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);

  return { x: left, y: top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
}

describe("a crop view", () => {
  it("starts with the picture, orientation, frame and ratio, with the frame in oriented pixels", () => {
    const view = initialView(PICTURE);

    expect(view).toEqual({
      picture: PICTURE,
      orientation: 1,
      frame: { x: 0, y: 0, width: 320, height: 200 },
      ratio: "free",
    });
    expect(view.turnFrame).toBeUndefined();
    expect(cropOf(view)).toEqual(view.frame);
    expect(frameBounds(view)).toEqual(BOUNDS);
    expect(pictureCoversFrame(view)).toBe(true);
  });

  it("takes the oriented picture box as the frame's bounds after a quarter turn", () => {
    const turned = orientView(initialView(PICTURE), "rotate-right");

    expect(turned.orientation).toBe(6);
    expect(orientedPicture(turned)).toEqual({ width: 200, height: 320 });
    expect(frameBounds(turned)).toEqual({ x: 0, y: 0, width: 200, height: 320 });
    expect(cropOf(turned)).toEqual({ x: 0, y: 0, width: 200, height: 320 });
    expect(turned.frame).toEqual(frameBounds(turned));
  });
});

describe("moving the crop frame over the fixed picture", () => {
  it("is a no-op while the frame is the whole picture", () => {
    const view = initialView(PICTURE);
    expect(moveFrame(view, { x: 40, y: 20 })).toBe(view);
    expect(moveFrame(view, { x: 0, y: 0 })).toBe(view);
  });

  it("moves the frame by the delta and leaves the oriented picture alone", () => {
    const shrunk = resizeFrame(initialView(PICTURE), "se", { x: -160, y: -100 });
    const moved = moveFrame(shrunk, { x: 50, y: 30 });

    expectRect(moved.frame, { x: 50, y: 30, width: 160, height: 100 });
    expect(orientedPicture(moved)).toEqual(orientedPicture(shrunk));
    expect(cropOf(moved)).toEqual({ x: 50, y: 30, width: 160, height: 100 });
  });

  it("clamps the frame at every edge of the picture", () => {
    const shrunk = resizeFrame(initialView(PICTURE), "se", { x: -160, y: -100 });

    expectRect(moveFrame(shrunk, { x: 9999, y: 9999 }).frame, {
      x: 160,
      y: 100,
      width: 160,
      height: 100,
    });
    expectRect(moveFrame(moveFrame(shrunk, { x: 9999, y: 9999 }), { x: -9999, y: -9999 }).frame, {
      x: 0,
      y: 0,
      width: 160,
      height: 100,
    });
    expectRect(moveFrame(shrunk, { x: -50, y: -30 }).frame, {
      x: 0,
      y: 0,
      width: 160,
      height: 100,
    });
  });

  it("does not accumulate overshoot when the pointer pulls back", () => {
    const shrunk = resizeFrame(initialView(PICTURE), "se", { x: -160, y: -100 });
    const overshot = moveFrame(shrunk, { x: 9999, y: 0 });
    const pulledBack = moveFrame(overshot, { x: -30, y: 0 });

    expect(overshot.frame.x).toBe(160);
    expect(pulledBack.frame.x).toBe(130);
    expect(pictureCoversFrame(overshot)).toBe(true);
    expect(pictureCoversFrame(pulledBack)).toBe(true);
  });

  it("keeps a moved frame inside the picture after a ratio switch", () => {
    const shrunk = resizeFrame(initialView(PICTURE), "se", { x: -160, y: -100 });
    const moved = moveFrame(shrunk, { x: 80, y: 40 });
    const framed = applyRatio(moved, "3:4");
    const bounds = frameBounds(framed);
    const frame = framed.frame;

    expect(frame.x).toBeGreaterThanOrEqual(bounds.x);
    expect(frame.y).toBeGreaterThanOrEqual(bounds.y);
    expect(frame.x + frame.width).toBeLessThanOrEqual(bounds.x + bounds.width);
    expect(frame.y + frame.height).toBeLessThanOrEqual(bounds.y + bounds.height);
    expect(pictureCoversFrame(framed)).toBe(true);
    expect(frameAreaOf(frame)).toBeCloseTo(frameAreaOf(moved.frame));
  });

  it("clamps moves and resizes to the turned picture and its one-pixel floor", () => {
    const turned = orientView(
      resizeFrame(initialView(PICTURE), "se", { x: -160, y: -100 }),
      "rotate-right",
    );
    expectRect(turned.frame, { x: 100, y: 0, width: 100, height: 160 });
    expect(frameBounds(turned)).toEqual({ x: 0, y: 0, width: 200, height: 320 });

    expectRect(moveFrame(turned, { x: 9999, y: 9999 }).frame, {
      x: 100,
      y: 160,
      width: 100,
      height: 160,
    });
    expectRect(moveFrame(turned, { x: -9999, y: -9999 }).frame, {
      x: 0,
      y: 0,
      width: 100,
      height: 160,
    });
    expect(resizeFrame(turned, "e", { x: -9999, y: 0 }).frame).toEqual({
      x: 100,
      y: 0,
      width: 1,
      height: 160,
    });
    expect(resizeFrame(turned, "se", { x: -9999, y: -9999 }).frame).toEqual({
      x: 100,
      y: 0,
      width: 1,
      height: 1,
    });
    expect(resizeFrame(turned, "nw", { x: 9999, y: 9999 }).frame).toEqual({
      x: 199,
      y: 159,
      width: 1,
      height: 1,
    });
    expectRect(resizeFrame(turned, "se", { x: 9999, y: 9999 }).frame, {
      x: 100,
      y: 0,
      width: 100,
      height: 320,
    });
    expect(pictureCoversFrame(turned)).toBe(true);
  });
});

describe("turning and flipping the picture with the frame", () => {
  const START_FRAME: CropFrame = { x: 20, y: 30, width: 100, height: 60 };

  it("maps a free frame through all eight orientation states and all four actions", () => {
    const frame = START_FRAME;

    for (const orientation of ORIENTATIONS) {
      const view: CropView = { ...initialView(PICTURE), orientation, frame };
      const before = orientedPicture(view);

      for (const action of ACTIONS) {
        const next = orientView(view, action);
        const expected = mappedRect(frame, ACTION_ORIENTATIONS[action], before);
        const nextOrientation = applyOrientationAction(orientation, action);

        expect(next.orientation, `${orientation} then ${action}`).toBe(nextOrientation);
        expect(orientedPicture(next)).toEqual(displaySize(PICTURE, nextOrientation));
        expectRect(next.frame, expected);
        expectRect(cropOf(next), expected);
        expect(pictureCoversFrame(next)).toBe(true);
      }
    }
  });

  it("keeps the exact selected region for 1:1, both flips and a 180° turn", () => {
    for (const orientation of ORIENTATIONS) {
      const square: CropView = {
        ...initialView(PICTURE),
        orientation,
        ratio: "1:1",
        frame: { x: 20, y: 30, width: 100, height: 100 },
      };
      const squareBefore = orientedPicture(square);
      for (const action of ACTIONS) {
        const next = orientView(square, action);
        expect(next.ratio).toBe("1:1");
        expectRect(
          cropOf(next),
          mappedRect(cropOf(square), ACTION_ORIENTATIONS[action], squareBefore),
        );
      }

      const shaped: CropView = {
        ...initialView(PICTURE),
        orientation,
        ratio: "4:3",
        frame: { x: 40, y: 25, width: 120, height: 90 },
      };
      const shapedBefore = orientedPicture(shaped);
      for (const action of ["flip-horizontal", "flip-vertical"] as const) {
        const next = orientView(shaped, action);
        expect(next.ratio).toBe("4:3");
        expectRect(
          cropOf(next),
          mappedRect(cropOf(shaped), ACTION_ORIENTATIONS[action], shapedBefore),
        );
      }
    }

    const framed: CropView = {
      ...initialView(PICTURE),
      ratio: "4:3",
      frame: { x: 20, y: 20, width: 120, height: 90 },
    };
    for (const action of ["rotate-left", "rotate-right"] as const) {
      const twice = orientView(orientView(framed, action), action);
      expect(twice.orientation).toBe(3);
      expect(twice.ratio).toBe("4:3");
      expectRect(cropOf(twice), mappedRect(cropOf(framed), 3, orientedPicture(framed)));
    }
  });

  it("keeps the exact region through a half turn of a non-square fixed ratio", () => {
    const framed = applyRatio(initialView(PICTURE), "16:9");
    expectRect(framed.frame, { x: 0, y: 10, width: 320, height: 180 });

    for (const action of ["rotate-left", "rotate-right"] as const) {
      const twice = orientView(orientView(framed, action), action);

      expect(twice.orientation).toBe(3);
      expect(twice.ratio).toBe("16:9");
      expectRect(cropOf(twice), mappedRect(cropOf(framed), 3, orientedPicture(framed)));
      expectRect(cropOf(twice), { x: 0, y: 10, width: 320, height: 180 });
      expect(pictureCoversFrame(twice)).toBe(true);
    }
  });

  it("keeps the exact mapped region for an arbitrary fixed frame through a half turn and four quarter turns", () => {
    const framed = moveFrame(
      resizeFrame(applyRatio(initialView(PICTURE), "4:3"), "se", { x: -60, y: -45 }),
      { x: 20, y: 15 },
    );

    for (const action of ["rotate-left", "rotate-right"] as const) {
      const twice = orientView(orientView(framed, action), action);
      expect(twice.orientation).toBe(3);
      expect(twice.ratio).toBe("4:3");
      expectRect(cropOf(twice), mappedRect(cropOf(framed), 3, orientedPicture(framed)));
      expect(pictureCoversFrame(twice)).toBe(true);
    }

    let view: CropView = framed;
    for (let turn = 0; turn < 4; turn += 1) view = orientView(view, "rotate-right");
    expect(view.orientation).toBe(1);
    expect(view.ratio).toBe("4:3");
    expectRect(cropOf(view), cropOf(framed));
  });

  it("keeps the carried region through a clamped no-op move but drops it on a real frame or ratio change", () => {
    const framed = applyRatio(initialView(PICTURE), "16:9");
    const turned = orientView(framed, "rotate-right");
    expectRect(cropOf(turned), { x: 0, y: 103.75, width: 200, height: 112.5 });

    const unchanged = moveFrame(turned, { x: 9999, y: 0 });
    expect(unchanged).toBe(turned);
    expectRect(cropOf(orientView(unchanged, "rotate-right")), {
      x: 0,
      y: 10,
      width: 320,
      height: 180,
    });

    const flipped = orientView(turned, "flip-horizontal");
    const flippedTurn = orientView(flipped, "rotate-right");
    expectRect(cropOf(flipped), mappedRect(cropOf(turned), 2, orientedPicture(turned)));
    expectRect(cropOf(flippedTurn), {
      x: 60,
      y: 43.75,
      width: 200,
      height: 112.5,
    });

    const moved = moveFrame(turned, { x: 0, y: -10 });
    expectRect(cropOf(orientView(moved, "rotate-right")), {
      x: 70,
      y: 43.75,
      width: 200,
      height: 112.5,
    });

    const resized = resizeFrame(turned, "e", { x: -100, y: 0 });
    const resizedTurn = orientView(resized, "rotate-right");
    expectRect(cropOf(resizedTurn), { x: 110, y: 21.875, width: 100, height: 56.25 });

    const reshaped = applyRatio(turned, "4:3");
    const reshapedMapped = mappedRect(
      cropOf(reshaped),
      ACTION_ORIENTATIONS["rotate-right"],
      orientedPicture(reshaped),
    );
    const reshapedTurn = orientView(reshaped, "rotate-right");
    expect(reshapedTurn.ratio).toBe("4:3");
    expectRect(
      cropOf(reshapedTurn),
      reshapeFrame(reshapedMapped, "4:3", frameBounds(reshapedTurn)),
    );
  });

  it("refits a non-square fixed frame around its transformed centre after a 90° or 270° turn", () => {
    const framed = applyRatio(initialView(PICTURE), "3:4");
    expectRect(framed.frame, { x: 85, y: 0, width: 150, height: 200 });
    const before = orientedPicture(framed);

    for (const action of ["rotate-left", "rotate-right"] as const) {
      const turned = orientView(framed, action);
      const mapped = mappedRect(cropOf(framed), ACTION_ORIENTATIONS[action], before);
      const crop = cropOf(turned);

      expect(turned.ratio).toBe("3:4");
      expectRect(crop, turned.frame);
      expect(pictureCoversFrame(turned)).toBe(true);
      expect(crop.width / crop.height).toBeCloseTo(3 / 4);
      expect(mapped.width / mapped.height).toBeCloseTo(4 / 3);
      expect(crop.x + crop.width / 2).toBeCloseTo(mapped.x + mapped.width / 2);
      expect(crop.y + crop.height / 2).toBeCloseTo(mapped.y + mapped.height / 2);
      expect(crop.width * crop.height).toBeCloseTo(mapped.width * mapped.height);
      expectRect(crop, { x: 25, y: 60, width: 150, height: 200 });
    }
  });

  it("shrinks and clamps the refit frame inside the turned picture", () => {
    const framed = applyRatio(initialView(PICTURE), "16:9");
    expectRect(framed.frame, { x: 0, y: 10, width: 320, height: 180 });

    const turned = orientView(framed, "rotate-right");
    const crop = cropOf(turned);

    expect(turned.ratio).toBe("16:9");
    expect(crop.width / crop.height).toBeCloseTo(16 / 9);
    expectInside(crop, frameBounds(turned));
    expectRect(crop, { x: 0, y: 103.75, width: 200, height: 112.5 });
    expect(crop.width * crop.height).toBeLessThan(320 * 180);
  });

  it("composes turns and flips back to upright without changing the whole-picture frame", () => {
    let view: CropView = initialView(PICTURE);
    for (const action of [
      "rotate-right",
      "flip-horizontal",
      "rotate-left",
      "flip-vertical",
    ] as const) {
      view = orientView(view, action);
      expect(pictureCoversFrame(view)).toBe(true);
    }

    expect(view.orientation).toBe(1);
    expect(view.frame).toEqual(BOUNDS);
  });

  it("resets orientation and frame to the largest centred frame of the kept ratio", () => {
    let view = applyRatio(initialView(PICTURE), "3:4");
    view = resizeFrame(view, "se", { x: -40, y: -50 });
    view = moveFrame(view, { x: 10, y: 10 });
    view = orientView(view, "rotate-right");
    view = orientView(view, "flip-horizontal");
    expect(view.orientation).not.toBe(1);

    const reset = resetView(view);

    expect(reset).toEqual(applyRatio(initialView(PICTURE), "3:4"));
    expect(reset).not.toHaveProperty("scale");
    expect(reset).not.toHaveProperty("offset");
    expect(reset.orientation).toBe(1);
    expect(reset.ratio).toBe("3:4");
    expect(reset.frame).toEqual({ x: 85, y: 0, width: 150, height: 200 });

    const freed = resetView(orientView(initialView(PICTURE), "rotate-left"));
    expect(freed).toEqual(initialView(PICTURE));
    expect(freed.orientation).toBe(1);
    expect(freed.frame).toEqual(BOUNDS);
  });
});

describe("resizing the frame from its handles", () => {
  it("offers the eight handles in corner, edge, corner order", () => {
    expect(HANDLES).toEqual(["nw", "n", "ne", "e", "se", "s", "sw", "w"]);
  });

  it("moves only the edges the chosen handle owns and leaves the picture alone", () => {
    const view = initialView(PICTURE);
    const cases: [Handle, { x: number; y: number }, Rect][] = [
      ["nw", { x: 40, y: 30 }, { x: 40, y: 30, width: 280, height: 170 }],
      ["n", { x: 0, y: 30 }, { x: 0, y: 30, width: 320, height: 170 }],
      ["ne", { x: -40, y: 30 }, { x: 0, y: 30, width: 280, height: 170 }],
      ["e", { x: -40, y: 0 }, { x: 0, y: 0, width: 280, height: 200 }],
      ["se", { x: -40, y: -30 }, { x: 0, y: 0, width: 280, height: 170 }],
      ["s", { x: 0, y: -30 }, { x: 0, y: 0, width: 320, height: 170 }],
      ["sw", { x: 40, y: -30 }, { x: 40, y: 0, width: 280, height: 170 }],
      ["w", { x: 40, y: 0 }, { x: 40, y: 0, width: 280, height: 200 }],
    ];

    for (const [handle, delta, expected] of cases) {
      const next = resizeFrame(view, handle, delta);
      expectRect(next.frame, expected);
      expect(orientedPicture(next)).toEqual(orientedPicture(view));
      expect(pictureCoversFrame(next)).toBe(true);
    }
  });

  it("clamps every edge to the picture so no empty band shows", () => {
    const view = initialView(PICTURE);

    expect(resizeFrame(view, "w", { x: -500, y: 0 }).frame).toEqual(view.frame);
    expect(resizeFrame(view, "e", { x: 500, y: 0 }).frame).toEqual(view.frame);
    expect(resizeFrame(view, "n", { x: 0, y: -500 }).frame).toEqual(view.frame);
    expect(resizeFrame(view, "s", { x: 0, y: 500 }).frame).toEqual(view.frame);

    const shrunk = resizeFrame(view, "se", { x: -100, y: -50 });
    expectRect(shrunk.frame, { x: 0, y: 0, width: 220, height: 150 });
    expectRect(resizeFrame(shrunk, "se", { x: 9999, y: 9999 }).frame, view.frame);
    expect(pictureCoversFrame(resizeFrame(shrunk, "se", { x: 9999, y: 9999 }))).toBe(true);
  });

  it("lets an inset edge grow back out to the whole picture's edge", () => {
    const inset = resizeFrame(initialView(PICTURE), "nw", { x: 80, y: 50 });
    const partial = resizeFrame(inset, "w", { x: -60, y: 0 });

    expectRect(frameBounds(inset), { x: 0, y: 0, width: 320, height: 200 });
    expectRect(partial.frame, { x: 20, y: 50, width: 300, height: 150 });
    expectRect(resizeFrame(inset, "w", { x: -500, y: 0 }).frame, {
      x: 0,
      y: 50,
      width: 320,
      height: 150,
    });
    expect(pictureCoversFrame(partial)).toBe(true);
  });

  it("keeps at least one source pixel in each direction when dragged through the frame", () => {
    const flat = resizeFrame(initialView(PICTURE), "e", { x: -9999, y: 0 });
    expect(flat.frame).toEqual({ x: 0, y: 0, width: 1, height: 200 });

    const tiny = resizeFrame(initialView(PICTURE), "se", { x: -9999, y: -9999 });
    expect(tiny.frame).toEqual({ x: 0, y: 0, width: 1, height: 1 });
    expect(cropOf(tiny)).toEqual({ x: 0, y: 0, width: 1, height: 1 });
    expect(pictureCoversFrame(tiny)).toBe(true);
  });
});

function frameAreaOf(frame: CropFrame): number {
  return frame.width * frame.height;
}
