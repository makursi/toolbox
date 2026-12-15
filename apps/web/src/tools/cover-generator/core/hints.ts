/**
 * The sentences that explain a disabled control, and why the system-font list is
 * empty: the Tool's own copy layer, in the pure half so a test holds the wording
 * (`apps/web/docs/design/components.md`).
 */

/** The browser has no Local Font Access API (not Chromium, or denied at launch). */
export function systemFontsUnsupported(): string {
  return "换用 Chrome 或 Edge。";
}

/** The API exists but the visitor refused permission. */
export function systemFontsDenied(): string {
  return "允许读取系统字体后重试。";
}

/**
 * Why the background's post-processing controls are disabled, or `null` when they
 * are not.
 *
 * Two states disable them and they are **different missing steps**, so they read
 * differently: one has a background but the visitor asked for it not to be
 * processed, the other has none to process. A single sentence covering both would
 * be the generic line the rule exists to prevent.
 */
export function backgroundProcessingReason(state: {
  transparent: boolean;
  hasBackground: boolean;
}): string | null {
  if (state.transparent) return "关闭「背景透明」后调整。";
  if (!state.hasBackground) return "先添加背景图。";
  return null;
}

/** Why the icon colour field is disabled, or `null` when it is not. */
export function iconColorReason(colorSync: boolean): string | null {
  return colorSync ? "关闭「颜色同步」后设置图标颜色。" : null;
}

/**
 * Why the system-font picker is disabled, or `null` when it is not.
 *
 * Silent while `hint` is set: that sentence already carries the reason (the API is
 * missing, or permission was refused), and two explanations for one disabled
 * control is one too many.
 */
export function systemFontPickerReason(state: {
  hasList: boolean;
  hint: string | null;
}): string | null {
  if (state.hasList || state.hint !== null) return null;
  return "先按「获取系统字体」。";
}
