import { describe, expect, it } from "vitest";

import {
  backgroundProcessingReason,
  iconColorReason,
  systemFontPickerReason,
  systemFontsDenied,
  systemFontsUnsupported,
} from "../hints";

describe("system-font hints", () => {
  it("distinguishes a missing API from a refused permission", () => {
    expect(systemFontsUnsupported()).not.toBe(systemFontsDenied());
  });

  it("says it in the language of the interface", () => {
    // The same discipline as `failures.test.ts`, with the two browser names the
    // approved sentence carries as its only Latin.
    for (const sentence of [systemFontsUnsupported(), systemFontsDenied()]) {
      expect(sentence.replace(/\s*(Chrome|Edge)\s*/g, "")).toMatch(/^[^\sA-Za-z]+$/);
    }
  });

  it("names the browser for the missing-API case", () => {
    expect(systemFontsUnsupported()).toBe("换用 Chrome 或 Edge。");
  });

  it("names the refusal for the denied case", () => {
    expect(systemFontsDenied()).toBe("允许读取系统字体后重试。");
  });
});

/**
 * The three sentences a disabled control on this page says, and that two states
 * disabling one control read *differently*
 * (`apps/web/docs/design/components.md`).
 */
describe("disabled-control reasons", () => {
  it("says nothing while the background's post-processing is enabled", () => {
    expect(backgroundProcessingReason({ transparent: false, hasBackground: true })).toBeNull();
  });

  it("reads differently for the two states that disable it", () => {
    const transparent = backgroundProcessingReason({ transparent: true, hasBackground: true });
    const noBackground = backgroundProcessingReason({ transparent: false, hasBackground: false });
    expect(transparent).not.toBeNull();
    expect(noBackground).not.toBeNull();
    expect(transparent).not.toBe(noBackground);
  });

  it("names the step for each of those states", () => {
    expect(backgroundProcessingReason({ transparent: true, hasBackground: true })).toBe(
      "关闭「背景透明」后调整。",
    );
    expect(backgroundProcessingReason({ transparent: false, hasBackground: false })).toBe(
      "先添加背景图。",
    );
  });

  it("ties the icon colour to the switch that takes it over", () => {
    expect(iconColorReason(false)).toBeNull();
    expect(iconColorReason(true)).toBe("关闭「颜色同步」后设置图标颜色。");
  });

  it("explains the font picker only while nothing else does", () => {
    expect(systemFontPickerReason({ hasList: true, hint: null })).toBeNull();
    expect(systemFontPickerReason({ hasList: false, hint: "换用 Chrome 或 Edge。" })).toBeNull();
    expect(systemFontPickerReason({ hasList: false, hint: null })).toBe("先按「获取系统字体」。");
  });

  it("keeps every sentence in the language of the interface", () => {
    const sentences = [
      backgroundProcessingReason({ transparent: true, hasBackground: true }),
      backgroundProcessingReason({ transparent: false, hasBackground: false }),
      iconColorReason(true),
      systemFontPickerReason({ hasList: false, hint: null }),
    ];
    for (const sentence of sentences) {
      expect(sentence).toMatch(/^[^\sA-Za-z]+$/);
    }
  });
});
