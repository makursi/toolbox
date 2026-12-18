import { describe, expect, it } from "vitest";

import { initialFrame } from "../frame";

describe("initialFrame", () => {
  it("starts with the whole picture at its own origin", () => {
    expect(initialFrame({ width: 2284, height: 1280 })).toEqual({
      x: 0,
      y: 0,
      width: 2284,
      height: 1280,
    });
  });

  it("takes a square and a portrait picture whole too", () => {
    expect(initialFrame({ width: 512, height: 512 })).toEqual({
      x: 0,
      y: 0,
      width: 512,
      height: 512,
    });
    expect(initialFrame({ width: 1080, height: 1920 })).toEqual({
      x: 0,
      y: 0,
      width: 1080,
      height: 1920,
    });
  });

  it("returns a frame of its own rather than the picture it was given", () => {
    const picture = { width: 10, height: 20 };
    const frame = initialFrame(picture);

    expect(frame).not.toBe(picture);
    expect(picture).toEqual({ width: 10, height: 20 });
  });
});
