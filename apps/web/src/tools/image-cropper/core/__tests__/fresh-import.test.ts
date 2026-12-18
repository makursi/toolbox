import { describe, expect, it } from "vitest";

import { initialView } from "../crop-view";
import { DEFAULT_FORMAT, DEFAULT_QUALITY } from "../formats";
import { EMPTY_EDITOR, freshImport } from "../fresh-import";
import { DEFAULT_RATIO } from "../ratios";

const PICTURE = { width: 240, height: 180 };

describe("a newly accepted picture", () => {
  it("starts with the whole new picture and every editable field at its default", () => {
    const state = freshImport(PICTURE);

    expect(state.view.picture).toEqual(PICTURE);
    expect(state.view.orientation).toBe(1);
    expect(state.view.frame).toEqual({ x: 0, y: 0, width: 240, height: 180 });
    expect(state.view.ratio).toBe(DEFAULT_RATIO);
    expect(state.view.ratio).toBe("free");
    expect(state.view.scale).toBe(1);
    expect(state.view.offset).toEqual({ x: 0, y: 0 });
    expect(state.view).toEqual(initialView(PICTURE));

    expect(state.format).toBe(DEFAULT_FORMAT);
    expect(state.format).toBe("png");
    expect(state.quality).toBe(DEFAULT_QUALITY);
    expect(state.quality).toBe(90);
    expect(state.width).toBe("");
    expect(state.circle).toBe(false);
    expect(state.ratioBeforeCircle).toBe(DEFAULT_RATIO);
  });

  it("takes the new picture's own size, not the picture it replaces", () => {
    const state = freshImport({ width: 90, height: 300 });

    expect(state.view.picture).toEqual({ width: 90, height: 300 });
    expect(state.view.frame).toEqual({ x: 0, y: 0, width: 90, height: 300 });
    expect(state.view).toEqual(initialView({ width: 90, height: 300 }));
  });

  it("matches the empty editor's defaults after 移除", () => {
    expect(EMPTY_EDITOR.view).toBeNull();
    expect(EMPTY_EDITOR.format).toBe(DEFAULT_FORMAT);
    expect(EMPTY_EDITOR.quality).toBe(DEFAULT_QUALITY);
    expect(EMPTY_EDITOR.width).toBe("");
    expect(EMPTY_EDITOR.circle).toBe(false);
    expect(EMPTY_EDITOR.ratioBeforeCircle).toBe(DEFAULT_RATIO);
  });
});
