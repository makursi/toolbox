import { describe, expect, it } from "vitest";

import {
  applyRatio,
  initialView,
  moveFrame,
  orientView,
  resizeFrame,
  type CropView,
} from "../crop-view";
import { DEFAULT_FORMAT, DEFAULT_QUALITY } from "../formats";
import { sameOutput, type OutputState } from "../invalidation";

const picture = { name: "photo.jpg", width: 320, height: 200 };
const view = initialView(picture);

function state(overrides: Partial<OutputState> = {}): OutputState {
  return {
    picture,
    view,
    format: DEFAULT_FORMAT,
    quality: DEFAULT_QUALITY,
    width: "",
    circle: false,
    ...overrides,
  };
}

function viewWith(overrides: Partial<CropView>): CropView {
  return { ...view, ...overrides };
}

describe("sameOutput", () => {
  it("holds when a fresh snapshot carries the same values", () => {
    expect(sameOutput(state(), state())).toBe(true);
    expect(
      sameOutput(
        state(),
        state({ view: viewWith({ frame: { ...view.frame }, offset: { ...view.offset } }) }),
      ),
    ).toBe(true);
  });

  it("treats reselecting the current ratio as a no-op", () => {
    expect(applyRatio(view, "free")).toBe(view);
    expect(sameOutput(state(), state({ view: applyRatio(view, "free") }))).toBe(true);
  });

  it("sees a change in every field the export is made from", () => {
    const edits: Array<[string, Partial<OutputState>]> = [
      ["a different picture object of the same size", { picture: { ...picture } }],
      ["the crop frame", { view: viewWith({ frame: { ...view.frame, width: 160 } }) }],
      ["the ratio", { view: applyRatio(view, "1:1") }],
      ["the orientation", { view: orientView(view, "rotate-right") }],
      ["the display scale", { view: viewWith({ scale: 2 }) }],
      ["the offset", { view: viewWith({ offset: { x: 1, y: 0 } }) }],
      ["the circle switch", { circle: true }],
      ["the format", { format: "jpeg" }],
      ["the width", { width: "160" }],
      ["the quality", { quality: 80 }],
    ];

    for (const [label, edit] of edits) {
      expect(sameOutput(state(), state(edit)), label).toBe(false);
      expect(sameOutput(state(edit), state()), `${label} is not directional`).toBe(false);
    }
  });

  it("treats a changed view picture box and scale as output changes", () => {
    expect(
      sameOutput(state(), state({ view: viewWith({ picture: { width: 640, height: 400 } }) })),
    ).toBe(false);
    expect(sameOutput(state(), state({ view: viewWith({ scale: 2 }) }))).toBe(false);
  });

  it("sees a moved frame with the same size as a change", () => {
    const smaller = resizeFrame(view, "se", { x: -120, y: -80 });
    const moved = moveFrame(smaller, { x: 20, y: 10 });

    expect(sameOutput(state({ view: smaller }), state({ view: moved }))).toBe(false);
  });

  it("holds a pictureless page equal to another pictureless page", () => {
    const empty = state({ picture: null, view: null });
    expect(sameOutput(empty, state({ picture: null, view: null }))).toBe(true);
    expect(sameOutput(state(), empty)).toBe(false);
    expect(sameOutput(empty, state())).toBe(false);
  });

  it("ignores width spellings that plan the same export", () => {
    expect(sameOutput(state(), state({ width: "320" }))).toBe(true);
    expect(sameOutput(state({ width: "640" }), state({ width: "0640" }))).toBe(true);
    expect(sameOutput(state({ width: "640" }), state({ width: " 640 " }))).toBe(true);
  });

  it("sees a width change that changes the planned size or its availability", () => {
    expect(sameOutput(state(), state({ width: "640" }))).toBe(false);
    expect(sameOutput(state(), state({ width: "0" }))).toBe(false);
    expect(sameOutput(state({ width: "8192" }), state({ width: "640" }))).toBe(false);
  });
});
