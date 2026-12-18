import { describe, expect, it } from "vitest";

import {
  HANDLES,
  MAX_SCALE,
  ZOOM_STEP,
  type Handle,
  applyRatio,
  coverScale,
  cropOf,
  displayRect,
  frameBounds,
  frameCentre,
  initialView,
  maxScale,
  movePicture,
  orientView,
  pictureCoversFrame,
  resetView,
  resizeFrame,
  toSource,
  toView,
  zoomBy,
  zoomIn,
  zoomOf,
  zoomOut,
  zoomPercent,
  zoomTo,
} from "../crop-view";
import { displaySize, orientPoint } from "../orientation";

const PICTURE = { width: 320, height: 200 };

type Rect = { x: number; y: number; width: number; height: number };

function expectRect(actual: Rect, expected: Rect, digits = 5): void {
  expect(actual.x).toBeCloseTo(expected.x, digits);
  expect(actual.y).toBeCloseTo(expected.y, digits);
  expect(actual.width).toBeCloseTo(expected.width, digits);
  expect(actual.height).toBeCloseTo(expected.height, digits);
}

describe("a crop view", () => {
  it("starts with the whole picture at 自由 and 100%, the picture filling the frame", () => {
    const view = initialView(PICTURE);

    expect(view.frame).toEqual({ x: 0, y: 0, width: 320, height: 200 });
    expect(view.scale).toBe(1);
    expect(view.offset).toEqual({ x: 0, y: 0 });
    expect(zoomOf(view)).toBe(1);
    expect(zoomPercent(view)).toBe(100);
    expect(cropOf(view)).toEqual({ x: 0, y: 0, width: 320, height: 200 });
    expect(pictureCoversFrame(view)).toBe(true);
    expect(coverScale(view)).toBe(1);
  });

  it("maps the stage to upright source pixels and back", () => {
    const view = initialView(PICTURE);
    expect(toSource(view, { x: 123.5, y: 56.25 })).toEqual({ x: 123.5, y: 56.25 });
    expect(toView(view, { x: 123.5, y: 56.25 })).toEqual({ x: 123.5, y: 56.25 });

    const zoomed = zoomTo(view, 2);
    expect(toSource(zoomed, { x: 0, y: 0 })).toEqual({ x: 80, y: 50 });
    expect(toSource(zoomed, { x: 320, y: 200 })).toEqual({ x: 240, y: 150 });
    expect(toView(zoomed, { x: 80, y: 50 })).toEqual({ x: 0, y: 0 });
    expect(toView(zoomed, { x: 240, y: 150 })).toEqual({ x: 320, y: 200 });
  });

  it("zooms about the frame centre, keeping the content under it in place", () => {
    const view = initialView(PICTURE);
    const zoomed = zoomTo(view, 2);

    expect(zoomOf(zoomed)).toBeCloseTo(2);
    expect(zoomPercent(zoomed)).toBe(200);
    expect(zoomed.frame).toEqual(view.frame);
    expect(toSource(zoomed, frameCentre(zoomed))).toEqual(toSource(view, frameCentre(view)));
    expectRect(cropOf(zoomed), { x: 80, y: 50, width: 160, height: 100 });
    expect(pictureCoversFrame(zoomed)).toBe(true);
  });

  it("honours an explicit zoom anchor", () => {
    const view = initialView(PICTURE);
    const anchor = { x: 100, y: 100 };
    const zoomed = zoomTo(view, 2, anchor);

    expect(toSource(zoomed, anchor)).toEqual(toSource(view, anchor));
    expect(toSource(zoomed, { x: 0, y: 0 })).toEqual({ x: 50, y: 50 });
  });

  it("cannot zoom out below the scale where the picture exactly covers the frame", () => {
    const view = initialView(PICTURE);

    expect(zoomTo(view, 0.5)).toBe(view);
    expect(zoomOut(view)).toBe(view);
    expect(zoomIn(view)).not.toBe(view);
    expect(zoomPercent(zoomOut(view))).toBe(100);
  });

  it("returns to 100% after a corner shrinks the frame, with the whole picture filling it", () => {
    const resized = resizeFrame(initialView(PICTURE), "nw", { x: 80, y: 50 });

    expect(resized.frame).toEqual({ x: 80, y: 50, width: 240, height: 150 });
    expect(coverScale(resized)).toBeCloseTo(0.75);
    expect(zoomPercent(resized)).toBe(133);

    const out = zoomTo(resized, 1);
    expect(out.scale).toBeCloseTo(0.75);
    expectRect(cropOf(out), { x: 0, y: 0, width: 320, height: 200 });
    expect(zoomPercent(out)).toBe(100);
    expect(pictureCoversFrame(out)).toBe(true);
    expectRect(frameBounds(out), { x: 80, y: 50, width: 240, height: 150 });
  });

  it("caps the picture scale so a zoom cannot run away", () => {
    const view = initialView(PICTURE);
    const furthest = zoomTo(view, 100);

    expect(furthest.scale).toBe(MAX_SCALE);
    expect(zoomPercent(furthest)).toBe(800);
    expect(zoomIn(furthest)).toBe(furthest);
    expect(zoomBy(furthest, 2)).toBe(furthest);
    expect(pictureCoversFrame(furthest)).toBe(true);
  });

  it("keeps the zoom smooth after a rotation raises the scale past the cap", () => {
    const turned = orientView(
      { ...initialView(PICTURE), frame: { x: 0, y: 0, width: PICTURE.width, height: 1 } },
      "rotate-right",
    );
    expect(turned.scale).toBeGreaterThan(maxScale(turned));

    const out = zoomOut(turned);
    expect(out.scale).toBeCloseTo(turned.scale / ZOOM_STEP);
    expect(out.scale).toBeGreaterThan(maxScale(turned));
    expect(zoomIn(turned)).toBe(turned);
    expect(pictureCoversFrame(out)).toBe(true);
  });

  it("caps a tiny picture so a crop always has at least one source pixel", () => {
    const tiny = initialView({ width: 4, height: 4 });
    expect(maxScale(tiny)).toBe(4);
    expect(zoomTo(tiny, 100).scale).toBe(4);
    expectRect(cropOf(zoomTo(tiny, 100)), { x: 1.5, y: 1.5, width: 1, height: 1 });
  });
});

describe("moving the picture under the frame", () => {
  it("moves with the pointer and clamps at the picture's edge", () => {
    const zoomed = zoomTo(initialView(PICTURE), 2);

    expect(movePicture(zoomed, { x: 50, y: 30 }).offset).toEqual({ x: -110, y: -70 });

    const topLeft = movePicture(zoomed, { x: 9999, y: 9999 });
    expect(topLeft.offset).toEqual({ x: 0, y: 0 });
    expect(pictureCoversFrame(topLeft)).toBe(true);
    expectRect(cropOf(topLeft), { x: 0, y: 0, width: 160, height: 100 });

    const bottomRight = movePicture(zoomed, { x: -9999, y: -9999 });
    expect(bottomRight.offset).toEqual({ x: -320, y: -200 });
    expect(pictureCoversFrame(bottomRight)).toBe(true);
    expectRect(cropOf(bottomRight), { x: 160, y: 100, width: 160, height: 100 });
  });

  it("does not move at all while 100% is the cover floor", () => {
    const view = initialView(PICTURE);
    expect(movePicture(view, { x: 40, y: 20 }).offset).toEqual({ x: 0, y: 0 });
  });

  it("does not accumulate an overshoot, so dragging back follows the pointer without a jump", () => {
    const zoomed = zoomTo(initialView(PICTURE), 2);
    const overshot = movePicture(zoomed, { x: 9999, y: 0 });
    const pulledBack = movePicture(zoomed, { x: 100, y: 0 });

    expect(overshot.offset.x).toBe(0);
    expect(pulledBack.offset.x).toBeCloseTo(-60);
    expect(pictureCoversFrame(overshot)).toBe(true);
    expect(pictureCoversFrame(pulledBack)).toBe(true);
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
    expect(zoomPercent(turned)).toBe(100);
    expect(pictureCoversFrame(turned)).toBe(true);
    expectRect(displayRect(turned), { x: 0, y: -156, width: 320, height: 512 });
    expect(toSource(turned, frameCentre(turned))).toEqual(orientPoint(6, content, PICTURE));
    expect(toSource(turned, frameCentre(turned)).x).toBeCloseTo(100);
    expect(toSource(turned, frameCentre(turned)).y).toBeCloseTo(160);
    expectRect(cropOf(turned), { x: 0, y: 97.5, width: 200, height: 125 });
  });

  it("keeps the zoom when a smaller frame is still covered, and raises only as far as covering needs", () => {
    const shrunk = resizeFrame(initialView(PICTURE), "se", { x: -160, y: -100 });
    const centre = frameCentre(shrunk);
    const content = toSource(shrunk, centre);
    const turned = orientView(shrunk, "rotate-right");

    expect(turned.frame).toEqual(shrunk.frame);
    expect(turned.orientation).toBe(6);
    // The 160×100 frame needs 1.6 to be covered by the rotated portrait
    // picture while the old centre's content stays under the frame centre.
    expect(turned.scale).toBeCloseTo(1.6);
    expect(pictureCoversFrame(turned)).toBe(true);
    expect(toSource(turned, frameCentre(turned)).x).toBeCloseTo(orientPoint(6, content, PICTURE).x);
    expect(toSource(turned, frameCentre(turned)).y).toBeCloseTo(orientPoint(6, content, PICTURE).y);
  });

  it("keeps an already sufficient scale on a rotation and a flip", () => {
    const zoomed = zoomTo(initialView(PICTURE), 2);
    const turned = orientView(zoomed, "rotate-right");

    expect(turned.scale).toBeCloseTo(2);
    expect(pictureCoversFrame(turned)).toBe(true);
    expect(toSource(turned, frameCentre(turned))).toEqual(
      orientPoint(6, toSource(zoomed, frameCentre(zoomed)), PICTURE),
    );

    const flipped = orientView(zoomed, "flip-horizontal");
    expect(flipped.orientation).toBe(2);
    expect(flipped.frame).toEqual(zoomed.frame);
    expect(flipped.scale).toBe(2);
    expect(pictureCoversFrame(flipped)).toBe(true);
    expect(toSource(flipped, frameCentre(flipped)).x).toBeCloseTo(320 - 160);
    expect(toSource(flipped, frameCentre(flipped)).y).toBeCloseTo(100);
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

  it("composes turns and flips, then resets orientation, zoom and the frame", () => {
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
    expect(displaySize(view.picture, view.orientation)).toEqual(PICTURE);

    const edited = resizeFrame(zoomTo(orientView(view, "rotate-right"), 1.5), "se", {
      x: -80,
      y: -50,
    });
    expect(resetView(edited)).toEqual(initialView(PICTURE));
  });

  it("resets to the largest centred frame of the kept ratio after turns and zoom", () => {
    const framed = applyRatio(initialView(PICTURE), "3:4");
    expectRect(framed.frame, { x: 85, y: 0, width: 150, height: 200 });
    let view = orientView(zoomTo(framed, 2), "rotate-right");
    expect(view.ratio).toBe("3:4");
    view = orientView(view, "flip-vertical");
    expect(view.ratio).toBe("3:4");

    const reset = resetView(view);
    expect(reset.ratio).toBe("3:4");
    expect(reset.orientation).toBe(1);
    expect(reset.scale).toBe(1);
    expect(reset.offset).toEqual({ x: 0, y: 0 });
    expectRect(reset.frame, framed.frame);
    expect(pictureCoversFrame(reset)).toBe(true);
    expect(zoomPercent(reset)).toBe(100);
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

  it("clamps every edge to the picture and the stage so no empty band shows", () => {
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

  it("clamps to the picture's own edge where the stage is larger", () => {
    const shrunk = resizeFrame(initialView(PICTURE), "nw", { x: 80, y: 50 });
    const atMinZoom = zoomTo(shrunk, 1);

    expectRect(displayRect(atMinZoom), { x: 80, y: 50, width: 240, height: 150 });
    expectRect(frameBounds(atMinZoom), { x: 80, y: 50, width: 240, height: 150 });

    const resisted = resizeFrame(atMinZoom, "w", { x: -60, y: 0 });
    expectRect(resisted.frame, { x: 80, y: 50, width: 240, height: 150 });
    expect(pictureCoversFrame(resisted)).toBe(true);
  });

  it("keeps at least one source pixel in each direction when dragged through the frame", () => {
    const flat = resizeFrame(initialView(PICTURE), "e", { x: -9999, y: 0 });
    expect(flat.frame.width).toBeCloseTo(1);
    expect(flat.frame.height).toBeCloseTo(200);

    const zoomed = zoomTo(initialView(PICTURE), 2);
    const tiny = resizeFrame(zoomed, "se", { x: -9999, y: -9999 });
    expect(tiny.frame.width).toBeCloseTo(zoomed.scale);
    expect(tiny.frame.height).toBeCloseTo(zoomed.scale);
    expectRect(cropOf(tiny), { x: 80, y: 50, width: 1, height: 1 });
    expect(pictureCoversFrame(tiny)).toBe(true);
  });
});
