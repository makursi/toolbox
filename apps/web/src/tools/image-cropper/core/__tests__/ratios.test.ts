import { describe, expect, it } from "vitest";

import {
  applyRatio,
  frameBounds,
  initialView,
  moveFrame,
  pictureCoversFrame,
  resizeFrame,
} from "../crop-view";
import type { CropFrame } from "../frame";
import { DEFAULT_RATIO, RATIOS, frameArea, ratioAspects, reshapeFrame } from "../ratios";

const PICTURE = { width: 320, height: 200 };
const BOUNDS: CropFrame = { x: 0, y: 0, width: 320, height: 200 };

function expectRect(actual: CropFrame, expected: CropFrame, digits = 5): void {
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

describe("ratio choices", () => {
  it("lists 自由 followed by the seven fixed ratios", () => {
    expect(RATIOS).toEqual(["free", "1:1", "3:4", "4:3", "16:9", "9:16", "2:3", "5:7"]);
    expect(DEFAULT_RATIO).toBe("free");
    expect(ratioAspects.free).toBeNull();
    expect(ratioAspects["1:1"]).toBe(1);
    expect(ratioAspects["3:4"]).toBeCloseTo(3 / 4);
    expect(ratioAspects["4:3"]).toBeCloseTo(4 / 3);
    expect(ratioAspects["16:9"]).toBeCloseTo(16 / 9);
    expect(ratioAspects["9:16"]).toBeCloseTo(9 / 16);
    expect(ratioAspects["2:3"]).toBeCloseTo(2 / 3);
    expect(ratioAspects["5:7"]).toBeCloseTo(5 / 7);
  });
});

describe("reshapeFrame", () => {
  it("keeps the frame's centre and area when the new shape fits", () => {
    const frame = { x: 80, y: 50, width: 160, height: 100 };
    const next = reshapeFrame(frame, "1:1", BOUNDS);
    const side = Math.sqrt(160 * 100);

    expect(next.width).toBeCloseTo(side);
    expect(next.height).toBeCloseTo(side);
    expect(frameArea(next)).toBeCloseTo(16000);
    expect(next.x + next.width / 2).toBeCloseTo(160);
    expect(next.y + next.height / 2).toBeCloseTo(100);
    expectInside(next, BOUNDS);
  });

  it("scales down to the largest frame of the chosen shape that fits the bounds", () => {
    const threeFour = reshapeFrame(BOUNDS, "3:4", BOUNDS);
    expectRect(threeFour, { x: 85, y: 0, width: 150, height: 200 });
    expectInside(threeFour, BOUNDS);

    const cover = reshapeFrame(BOUNDS, "16:9", BOUNDS);
    expectRect(cover, { x: 0, y: 10, width: 320, height: 180 });
    expectInside(cover, BOUNDS);
  });

  it("clamps a frame that would leave the bounds without losing its area", () => {
    const frame = { x: 0, y: 0, width: 100, height: 100 };
    const next = reshapeFrame(frame, "16:9", BOUNDS);
    const width = Math.sqrt(10000 * (16 / 9));
    const height = Math.sqrt(10000 / (16 / 9));

    expectRect(next, { x: 0, y: 50 - height / 2, width, height });
    expect(frameArea(next)).toBeCloseTo(10000);
    expectInside(next, BOUNDS);
    expect(next.x).toBeLessThanOrEqual(50);
    expect(next.x + next.width).toBeGreaterThanOrEqual(50);
    expect(next.y).toBeLessThanOrEqual(50);
    expect(next.y + next.height).toBeGreaterThanOrEqual(50);
  });

  it("keeps the centre where the bounds allow while scaling down", () => {
    const frame = { x: 120, y: 0, width: 200, height: 200 };
    const next = reshapeFrame(frame, "3:4", BOUNDS);

    expectRect(next, { x: 145, y: 0, width: 150, height: 200 });
    expect(next.x + next.width / 2).toBeCloseTo(220);
    expect(next.y + next.height / 2).toBeCloseTo(100);
  });

  it("returns the frame unchanged for 自由", () => {
    const frame = { x: 10, y: 20, width: 30, height: 40 };
    expect(reshapeFrame(frame, "free", BOUNDS)).toBe(frame);
  });
});

describe("switching ratio on a crop view", () => {
  it("starts at 自由 with the whole picture", () => {
    const view = initialView(PICTURE);
    expect(view.ratio).toBe("free");
    expect(view.frame).toEqual(BOUNDS);
  });

  it("keeps centre and area between fixed ratios, and 自由 releases the link without resizing", () => {
    let view = applyRatio(initialView(PICTURE), "3:4");
    expect(view.ratio).toBe("3:4");
    expectRect(view.frame, { x: 85, y: 0, width: 150, height: 200 });
    expect(pictureCoversFrame(view)).toBe(true);

    const threeFour = view.frame;
    view = applyRatio(view, "free");
    expect(view.ratio).toBe("free");
    expect(view.frame).toBe(threeFour);

    view = applyRatio(view, "3:4");
    expect(view.ratio).toBe("3:4");
    expectRect(view.frame, threeFour);

    view = applyRatio(view, "4:3");
    expectRect(view.frame, { x: 60, y: 25, width: 200, height: 150 });
    expect(frameArea(view.frame)).toBeCloseTo(30000);
    expect(view.frame.x + view.frame.width / 2).toBeCloseTo(160);
    expect(view.frame.y + view.frame.height / 2).toBeCloseTo(100);
    expect(pictureCoversFrame(view)).toBe(true);

    const landscape = view.frame;
    expect(applyRatio(view, "4:3")).toBe(view);
    expect(applyRatio(view, "free").frame).toBe(landscape);
  });

  it("keeps a moved frame's reshape inside the picture", () => {
    const shrunk = resizeFrame(initialView(PICTURE), "se", { x: -160, y: -100 });
    const moved = moveFrame(shrunk, { x: 80, y: 40 });
    const next = applyRatio(moved, "3:4");

    expect(pictureCoversFrame(next)).toBe(true);
    expectInside(next.frame, frameBounds(next));
    expect(frameArea(next.frame)).toBeCloseTo(frameArea(moved.frame));
  });
});

describe("resizing the frame with a fixed ratio", () => {
  it("locks an edge handle to the ratio and clamps it to the picture bounds", () => {
    const view = applyRatio(initialView(PICTURE), "3:4");
    const narrowed = resizeFrame(view, "e", { x: -30, y: 0 });

    expectRect(narrowed.frame, { x: 85, y: 20, width: 120, height: 160 });
    expect(narrowed.frame.width / narrowed.frame.height).toBeCloseTo(3 / 4);
    expect(pictureCoversFrame(narrowed)).toBe(true);

    const clamped = resizeFrame(view, "se", { x: 999, y: 999 });
    expectRect(clamped.frame, view.frame);
  });

  it("locks a corner resize to the ratio while keeping the opposite corner fixed", () => {
    const view = applyRatio(initialView(PICTURE), "1:1");
    expectRect(view.frame, { x: 60, y: 0, width: 200, height: 200 });

    const smaller = resizeFrame(view, "se", { x: -40, y: -40 });
    expectRect(smaller.frame, { x: 60, y: 0, width: 160, height: 160 });
    expect(pictureCoversFrame(smaller)).toBe(true);
    expectInside(smaller.frame, frameBounds(smaller));
  });

  it("resizes freely again after 自由 releases the width/height link", () => {
    const view = applyRatio(applyRatio(initialView(PICTURE), "3:4"), "free");
    const widened = resizeFrame(view, "e", { x: 30, y: 0 });

    expectRect(widened.frame, { x: 85, y: 0, width: 180, height: 200 });
  });
});
