import { describe, expect, it } from "vitest";

import { arrowDelta } from "../keyboard";

const PICTURE_WIDTH = 320;
const STAGE_WIDTH = 604;
const ONE_PIXEL = PICTURE_WIDTH / STAGE_WIDTH;

describe("an arrow key over the stage", () => {
  it("moves a picture drawn at the stage's width by one screen pixel in the arrow's direction", () => {
    expect(arrowDelta("ArrowLeft", false, PICTURE_WIDTH, STAGE_WIDTH)).toEqual({
      x: -ONE_PIXEL,
      y: 0,
    });
    expect(arrowDelta("ArrowRight", false, PICTURE_WIDTH, STAGE_WIDTH)).toEqual({
      x: ONE_PIXEL,
      y: 0,
    });
    expect(arrowDelta("ArrowUp", false, PICTURE_WIDTH, STAGE_WIDTH)).toEqual({
      x: 0,
      y: -ONE_PIXEL,
    });
    expect(arrowDelta("ArrowDown", false, PICTURE_WIDTH, STAGE_WIDTH)).toEqual({
      x: 0,
      y: ONE_PIXEL,
    });
  });

  it("takes ten screen pixels when Shift is held", () => {
    expect(arrowDelta("ArrowRight", true, PICTURE_WIDTH, STAGE_WIDTH)).toEqual({
      x: ONE_PIXEL * 10,
      y: 0,
    });
    expect(arrowDelta("ArrowUp", true, PICTURE_WIDTH, STAGE_WIDTH)).toEqual({
      x: 0,
      y: -ONE_PIXEL * 10,
    });
  });

  it("has no delta for another key or a stage with no width", () => {
    expect(arrowDelta("a", false, PICTURE_WIDTH, STAGE_WIDTH)).toBeNull();
    expect(arrowDelta("Enter", true, PICTURE_WIDTH, STAGE_WIDTH)).toBeNull();
    expect(arrowDelta("ArrowRight", false, PICTURE_WIDTH, 0)).toBeNull();
    expect(arrowDelta("ArrowRight", false, PICTURE_WIDTH, -1)).toBeNull();
  });
});
