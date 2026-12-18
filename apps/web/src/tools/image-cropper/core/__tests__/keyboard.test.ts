import { describe, expect, it } from "vitest";

import { arrowChoice, arrowDelta } from "../keyboard";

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

describe("an arrow key over a choice group", () => {
  const choices = ["first", "second", "third"] as const;

  it("moves to the next choice and wraps at both ends", () => {
    expect(arrowChoice(choices, "first", "ArrowRight")).toBe("second");
    expect(arrowChoice(choices, "first", "ArrowDown")).toBe("second");
    expect(arrowChoice(choices, "third", "ArrowRight")).toBe("first");
    expect(arrowChoice(choices, "first", "ArrowLeft")).toBe("third");
    expect(arrowChoice(choices, "second", "ArrowUp")).toBe("first");
  });

  it("answers null for another key or a choice outside the group", () => {
    expect(arrowChoice(choices, "first", "Enter")).toBeNull();
    expect(arrowChoice(choices, "other", "ArrowRight")).toBeNull();
    expect(arrowChoice([], "first", "ArrowRight")).toBeNull();
  });
});
