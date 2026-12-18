import { describe, expect, it } from "vitest";

import {
  HANDLES,
  type Handle,
  applyRatio,
  cropOf,
  displayRect,
  frameBounds,
  frameCentre,
  initialView,
  moveFrame,
  orientView,
  pictureCoversFrame,
  resetView,
  resizeFrame,
  toSource,
  toView,
} from "../crop-view";
import type { CropFrame } from "../frame";
import { orientPoint } from "../orientation";

const PICTURE = { width: 320, height: 200 };

type Rect = CropFrame;

function expectRect(actual: Rect, expected: Rect, digits = 5): void {
  expect(actual.x).toBeCloseTo(expected.x, digits);
  expect(actual.y).toBeCloseTo(expected.y, digits);
  expect(actual.width).toBeCloseTo(expected.width, digits);
  expect(actual.height).toBeCloseTo(expected.height, digits);
}

describe("a crop view", () => {
  it("starts with the whole picture in a frame that fills the stage", () => {
    const view = initialView(PICTURE);

    expect(view.picture).toEqual(PICTURE);
    expect(view.orientation).toBe(1);
    expect(view.ratio).toBe("free");
    expect(view.frame).toEqual({ x: 0, y: 0, width: 320, height: 200 });
    expect(cropOf(view)).toEqual({ x: 0, y: 0, width: 320, height: 200 });
    expect(pictureCoversFrame(view)).toBe(true);
  });

  it("maps the stage to upright source pixels and back", () => {
    const view = initialView(PICTURE);
    expect(toSource(view, { x: 123.5, y: 56.25 })).toEqual({ x: 123.5, y: 56.25 });
    expect(toView(view, { x: 123.5, y: 56.25 })).toEqual({ x: 123.5, y: 56.25 });
  });
});

describe("moving the crop frame over the fixed picture", () => {
  it("is a no-op while the frame is the whole picture", () => {
    const view = initialView(PICTURE);
    expect(moveFrame(view, { x: 40, y: 20 })).toBe(view);
    expect(moveFrame(view, { x: 0, y: 0 })).toBe(view);
  });

  it("moves the frame by the delta and leaves the picture where it is", () => {
    const shrunk = resizeFrame(initialView(PICTURE), "se", { x: -160, y: -100 });
    const pictureBefore = displayRect(shrunk);
    const moved = moveFrame(shrunk, { x: 50, y: 30 });

    expectRect(moved.frame, { x: 50, y: 30, width: 160, height: 100 });
    expect(displayRect(moved)).toEqual(pictureBefore);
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
});

describe("turning and flipping the picture under the frame", () => {
  it("turns right about the frame centre, keeping the frame and raising the picture to cover", () => {
    const view = initialView(PICTURE);
    const centre = frameCentre(view);
    const content = toSource(view, centre);
    const turned = orientView(view, "rotate-right");

    expect(turned.picture).toEqual(view.picture);
    expect(turned.frame).toEqual(view.frame);
    expect(turned.orientation).toBe(6);
    expect(turned.scale).toBeCloseTo(1.6);
    expect(pictureCoversFrame(turned)).toBe(true);
    expectRect(displayRect(turned), { x: 0, y: -156, width: 320, height: 512 });
    expect(toSource(turned, frameCentre(turned))).toEqual(orientPoint(6, content, PICTURE));
    expect(toSource(turned, frameCentre(turned)).x).toBeCloseTo(100);
    expect(toSource(turned, frameCentre(turned)).y).toBeCloseTo(160);
    expectRect(cropOf(turned), { x: 0, y: 97.5, width: 200, height: 125 });
  });

  it("keeps a smaller frame covered and maps its centre's content", () => {
    const shrunk = resizeFrame(initialView(PICTURE), "se", { x: -160, y: -100 });
    const centre = frameCentre(shrunk);
    const content = toSource(shrunk, centre);
    const turned = orientView(shrunk, "rotate-right");

    expect(turned.frame).toEqual(shrunk.frame);
    expect(turned.orientation).toBe(6);
    expect(turned.scale).toBeCloseTo(1.6);
    expect(pictureCoversFrame(turned)).toBe(true);
    expect(toSource(turned, frameCentre(turned))).toEqual(orientPoint(6, content, PICTURE));
  });

  it("flips about the frame centre when the frame is off centre", () => {
    const view = resizeFrame(initialView(PICTURE), "se", { x: -220, y: -100 });
    const flipped = orientView(view, "flip-horizontal");

    expect(flipped.frame).toEqual(view.frame);
    expect(flipped.orientation).toBe(2);
    expect(flipped.scale).toBeCloseTo(1);
    expect(flipped.offset).toEqual({ x: -220, y: 0 });
    expect(pictureCoversFrame(flipped)).toBe(true);
    expect(toSource(flipped, frameCentre(flipped)).x).toBeCloseTo(270);
    expect(toSource(flipped, frameCentre(flipped)).y).toBeCloseTo(50);
  });

  it("composes turns and flips, then resets orientation and the frame", () => {
    let view = initialView(PICTURE);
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

    const edited = resizeFrame(view, "se", { x: -80, y: -50 });
    expect(resetView(edited)).toEqual(initialView(PICTURE));
  });

  it("resets to the largest centred frame of the kept ratio after turns", () => {
    const framed = applyRatio(initialView(PICTURE), "3:4");
    expectRect(framed.frame, { x: 85, y: 0, width: 150, height: 200 });
    let view = orientView(framed, "rotate-right");
    expect(view.ratio).toBe("3:4");
    view = orientView(view, "flip-vertical");
    expect(view.ratio).toBe("3:4");

    const reset = resetView(view);
    expect(reset.ratio).toBe("3:4");
    expect(reset.orientation).toBe(1);
    expect(reset.frame).toEqual(framed.frame);
    expect(pictureCoversFrame(reset)).toBe(true);
  });
});

describe("resizing the frame from its handles", () => {
  it("offers the eight handles in corner, edge, corner order", () => {
    expect(HANDLES).toEqual(["nw", "n", "ne", "e", "se", "s", "sw", "w"]);
  });

  it("moves only the edges the chosen handle owns", () => {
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
      expect(next.scale).toBe(view.scale);
      expect(next.offset).toEqual(view.offset);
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
