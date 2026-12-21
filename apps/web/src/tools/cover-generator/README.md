# Cover Generator

Composes a cover in the browser: two texts (left, right) around a centre icon on
a background, at one of four ratios (1:1, 4:3, 16:9, 21:9), exported as a PNG.
Nothing is uploaded — every asset the visitor brings is read with the File API
and encoded in this tab, and the page makes no outbound request (ADR-0005).

## Layout

```
CoverGenerator.tsx            the editor — wires the hooks to the controls
composition-canvas/           the composition itself, shared by the preview and the export
meta.ts                       the Tool Registry entry
rules.md                      this Tool's own rules — page structure, export surface, icon mechanism, the typography promise (ADR-0014)
README.md                     this file: how it works, and what to check by hand
core/                         pure, browser-free logic — the part `pnpm test` covers
hooks/                        the Tool's React state, one hook per concern
read-data-url.ts              the File → data: URL helper shared by the Tool's uploads
```

The threshold for sharing code is ownership, not the number of consumers — see
the toolbox `AGENTS.md`; nothing here becomes a `packages/*` entry until a
second consumer exists.

## How a run works

The page renders the ToolPage shell with the Tool's own title, and a live
composition canvas. The state lives in five single-responsibility hooks —
composition, export, icons, fonts, fit — and the composition itself is one
component rendered by both the preview and the off-screen export, so "the
preview and the export are the same composition" holds by construction. The
rendering engine is SnapDOM (`@zumer/snapdom`); the three engine experiments
(blob: backgrounds, data fonts under the CSP, backdrop-filter capture) are
recorded at the bottom of this file.

## Desktop workbench

From 1280px up the editor is the shared three-column media workbench
(`apps/web/src/components/media-workbench/media-workbench.tsx`): the left
toolbar holds 内容, the centre is the 预览画布, and the right toolbar
holds 样式 and then 导出. The two rails are equal and fixed at 288px each; the
centre takes the remaining width. All three groups — no tabs — are mounted
together and all routine controls are visible, laid out in compact grids (4-up,
3-up and 2-up) with inline labels on the rails. At 1280×900 and 1440×900 with
the site sidebar expanded or collapsed the whole page fits the viewport, with no
page or rail scrollbar; the preview takes the centre's width or height,
whichever limits it, at the composition's aspect ratio. At 1280px wide and under
900px high the workbench stays and the page scrolls instead.

The icon result list is the one deliberate internal scroller: on desktop it is
capped at 120px, scrolls with the wheel and the keyboard, hides its visible
scrollbar, and leaves the page at rest.

Low-frequency advanced controls may move into collapsible subsections inside a
rail only as the recorded fit fallback. No such subsection exists today; adding
one must not introduce a scrollbar, a one-group tab page or a page scroll at the
target viewports. Below 1280px the previous layout is unchanged: from 768px a
320px editor column sits at the left of the preview, below 768px the preview
comes first, and the three sections stay the sticky tab row whose unselected
panels are not mounted. The record
`Media workbench — side toolbars around a fitted work area` (2026-12-19; spec
#398) settles this and supersedes the older all-width 320px tabbed editor column
rule; the site rule is in `apps/web/docs/design/layout.md` and this Tool's
allocation in [`rules.md`](./rules.md).

No visible copy is added: 内容, 样式 and 导出 are the group headings the tabs
used to carry; the only new strings are the shared workbench's region
names 左侧工具栏 / 工作区 / 右侧工具栏.

## What CI covers, and what is still yours

CI runs `fmt:check`, `check:readme`, `lint`, `typecheck`, `test`, `build` and
`pnpm e2e`. The cover generator's behaviour gate (`e2e/cover-generator.spec.ts`)
asserts the full compose-and-download flow with zero off-origin requests and
zero console noise; the pure modules in `core/` are covered by `pnpm test`;
everything browser-shaped is the checklist below.

Since #400 the gate also drives the desktop workbench at 1280×900 and 1440×900
with the site sidebar expanded and collapsed: no tabs, all three groups on their
toolbars, every routine control visible and in the viewport, the page at rest,
the preview inside the centre at its aspect ratio, the icon list scrolling
internally with its scrollbar hidden, and the short-height page-scroll fallback.
The old one-section-at-a-time assertions now run at 1279×900, for the narrow
layout.

The touch specs (`#172`/`#175`) assert that a slider follows a finger drag
without scrolling the page, and that a touch on the track — not the thumb —
still scrolls it. Both are driven through Chromium's touch input channel, not a
real device, so the mobile touch drag is still a hand check below, not a machine
one.

The instruments cover the desktop workbench too: the `cover` entry declares
`mediaWorkbench` (288px) and its desktop anchors, and `media-workbench`,
`cover-workbench` and `cover-icon-results` run at 1280×900 and 1440×900 in both
site-sidebar states. `cover-workbench` checks the complete declared
routine-control inventory — both text fields, weight, icon controls,
background/font controls, every appearance/style control, colours, shadow,
filename, transparency, ratio, export scale and download — each present once,
visible and inside its declared rail; the thresholds are in
`apps/web/docs/design/instruments.md`. The fingerprint baseline is local:
capture a new one with `pnpm --filter @toolbox/web fingerprint capture` when the
page changes. `touch-targets` still measures the page's hit areas at seven
widths in both schemes and, at 1280×900 and 1440×900, with the sidebar collapsed
as well.

## Manual QA checklist

- [ ] The route renders the ToolPage shell with the Tool's own heading and a
      16:9 canvas frame with the ratio badge.
- [ ] The 媒体工具 Category page shows the Tool as its only Tool Card, in the
      grid (two columns from `sm` up; one cell is one Tool).
- [ ] The page makes no outbound request and prints nothing to the console (the
      gate's converter spec stays green).
- [ ] `touch-targets` measures the shell's controls — the wordmark, the
      colour-scheme switch, the six Categories and the sidebar toggle at every
      width — at ≥44px at seven widths in both schemes.

### Compose and export (#52, the composition tracer)

- [ ] Editing either text, the weight slider or the ratio updates the preview
      immediately.
- [ ] The badge shows the current ratio and its pixel size (e.g.
      `16:9 · 1280×720`).
- [ ] 「下载 16:9」 produces a PNG at the chosen ratio's pixel size (e.g.
      1280×720), named by the rule (`16-9-示例文本.png`), and it opens in an
      image viewer.
- [ ] The preview and the export show the same composition (the export captures
      the same DOM at full size, off screen).
- [ ] The preview scales down without horizontal overflow at 360 / 375 / 390 /
      768 / 1024 / 1280.
- [ ] The flow leaves the page reachable by keyboard: the text inputs and the
      ratio control are focusable, and the download button is a real button.

### Editor layout — below 1280px (#53)

- [ ] Below 1280px the old layout is unchanged: at 768px and up the 320px
      configuration column sits left of the preview; below 768px the preview
      comes first and the configuration column follows; the canvas column is
      still sticky below the top of the viewport.
- [ ] Below 1280px the three sections remain one tab row with 内容 picked at
      first and only that panel mounted; the tab row still pins below the
      preview, the labels still have tab semantics, and the 390px preview cap
      still holds.
- [ ] At 1279×900 the tabs are there and at 1280×900 they are gone; the
      workbench replaces them at 1280px.
- [ ] The download button, the shell controls and the section tabs all keep
      ≥44px hit areas.
- [ ] Tab and Enter reach the text inputs, the section tabs, the ratio control
      and the download button.

### Desktop workbench (#398, #400)

- [ ] At 1280×900 and 1440×900, with the site sidebar expanded and collapsed,
      the whole page fits the viewport with no page scrollbar and no scrollbar
      in either rail. At 1280×800 the three columns stay and the page scrolls.
- [ ] From 1280px up the three columns are 内容 on the left, the 预览画布 in the
      centre, and 样式 then 导出 on the right. The rails are equal width — 288px
      each — and the centre takes the rest. No tab row or tab is on the page.
- [ ] All routine controls are visible together inside their rails: the two text
      inputs, 字重, the icon switches, 选择图标, 搜索图标, 背景图, the font
      buttons and 系统字体; the four size sliders, 等比缩放, the background
      controls, 颜色同步, the three
      colours, 阴影范围 and 阴影颜色; 文件名, 背景透明, 比例, 导出缩放 and 下载 16:9.
      No element id is duplicated.
- [ ] The compact grids and inline labels read well at both widths: the 4-up
      size row, the 3-up background and colour rows, the 2-up text inputs, the
      inline labels in their narrow column; nothing is clipped and every control
      keeps its 44px hit area.
- [ ] The 预览画布 takes the centre's available width or height — whichever
      limits it — at the composition's aspect ratio and is never clipped;
      switching 1:1 / 4:3 / 16:9 / 21:9 re-fits it.
- [ ] Searching 图标 (e.g. `image`) shows the icon result list: the wheel and
      the keyboard scroll the list, its scrollbar stays hidden, and neither the
      page nor the rails move. This is the one deliberate internal scroller.
- [ ] No collapsible subsection exists today. If the recorded fit fallback is
      ever used for low-frequency advanced controls, opening it must not add a
      page or rail scrollbar and the workbench must still fit both target widths
      in both sidebar states.

### Icons (#54)

- [ ] 搜索图标 (e.g. `image`) surfaces lucide icons; picking one renders it in
      the preview and in the exported PNG, in the text colour (monochrome, no
      "original colour" switch).
- [ ] 上传图标 renders with its own colours in both preview and export.
- [ ] 显示图标 and 图标背景 switches change the composition and the export.
- [ ] The lucide chunk (~0.6 MB) loads from this origin; DevTools shows no
      outbound request and no console warnings on this page.

### Background (#56)

- [ ] 拖拽或点击上传背景图：出现在预览与导出 PNG 里（`blob:`
      捕获已由实验 #55 验证）。
- [ ] 清除（有背景图时才出现的按钮，#73）移除背景图，并把模糊与灰度两个强度一起归零；按钮随后消失。
- [ ] 背景不透明度 0–100%（样式节）只作用于背景层，并随导出生效。
- [ ] 背景模糊 / 背景灰度（样式节，0–100）：拖动即更新预览与导出；文字与图标保持清晰，只有背景被糊/去色。
- [ ] 无背景图或「背景透明」打开时，模糊/灰度两个 slider 处于禁用态。
- [ ] 超过 10 MB 的背景图被拒，给出「这个背景图有 N MB，上限是 10
      MB。」（copy 有单测）。

### Fonts (#58)

- [ ] 上传字体 renders in preview and export; the export matches the same family
      chosen from 系统字体 (guarded by the gate, #346).
- [ ] A font over 20 MB is refused with its size named; an unreadable font
      shows 「这个字体文件无法载入。」.
- [ ] 获取系统字体: where Local Font Access exists, picking a family applies it;
      elsewhere it shows 「换用 Chrome 或 Edge。」 — a hint, not a dead control.
- [ ] 系统字体列表是一个可搜索的下拉（#78）：默认折叠，输入关键字按子串、大小写不敏感过滤（`ya`
      命中 `Yatra`），无匹配时显示「换个关键词。」，选中即收起并应用。
- [ ] 下拉在点「获取系统字体」之前是禁用态（占位文案「先获取系统字体」）；上传字体不写进下拉的值，两条路径互不干扰。
- [ ] The typography promise in the README and `rules.md` matches behaviour: the
      exported glyphs depend on the machine that drew them.

### Styles (#59)

- [ ] 字体大小 / 图标大小 / 图标圆角 / 间距 sliders change the preview and the
      export identically; 等比缩放 links them (pure `proportionalSizes`,
      unit-tested).
- [ ] On a touch screen, dragging any slider thumb moves the value and does not
      scroll the page; vertical scrolling still works outside the slider itself
      (real device, not just the CI spec).
- [ ] 颜色同步 plus 文字 / 图标 / 背景 colours: with sync on the library icon
      follows the text colour; a colour the visitor picks lands in the exported
      pixels.
- [ ] 阴影 scope (全部 / 文字 / 图标 / 无) and colour render in both preview and
      export.

### Export finish (#60)

- [ ] 文件名 is pre-filled by the rule and editable, sanitized for the
      filesystem; 背景透明 exports alpha for PNG (and only PNG — the option says
      so).
- [ ] The largest base ratio (21:9 → 2560×1080) matches the pixel cap constant
      (unit-tested); the cap pins the ratio table only, not a scaled export.

### Export scale (#75, #76)

- [ ] 导出缩放 sits in the export section, below the ratio control and above the
      download button: 1x / 2x / 3x / 4x, 1x by default.
- [ ] The exported PNG's pixel size is the ratio base multiplied by the scale,
      for every ratio (16:9 @2x → 2560×1440), and it opens in an image viewer.
- [ ] The preview is unchanged by the scale — it affects export resolution only.
- [ ] Above 1x the default filename gains `@Nx` (`16-9-示例文本@2x.png`) and the
      button reads 「下载 16:9 @2x」; at 1x both are exactly as before.
- [ ] No pixel ceiling is added at the top scale: SnapDOM's own clamp is the
      guard (the decision in #75).

The design decisions live in `rules.md`. The spec is issue #50 (tickets
#51–#61); the slices after it have their own issues: #63 (hooks and the
composition canvas), #66–#71 (background blur and grayscale), #73 (clear the
background), #75 (export scale), #78 (searchable system-font picker).

**引擎实验 #55（2026-09-22，通过，随后被 #61 门禁修正）**：`blob:` 背景图与
`blob:`
上传图标都能被 SnapDOM 捕获。方法：无头 Chrome（chromium-1243）里用 canvas 生成绿色 320×180 背景图与红色 64×64 图标（都是
`blob:` URL），SnapDOM 320×180 PNG 导出后读像素：中心 `[0,255,0,255]`、图标位
`[255,0,0,255]`、`warnings: []`。

**✅ 修正已落地（#61，2026-09-22）**：上面的实验跑在**无 CSP 的 about:blank**
上；真实站点的 CSP（`connect-src 'self'`）会拦 SnapDOM 对 `blob:` 的
`fetch()`。因此上传（背景图 + 图标）改为 `FileReader.readAsDataURL` 存 `data:`
URL（`img-src 'self' blob: data:` 放行、无需 fetch），导出选项加
`reconcile: true`
消除 SnapDOM 的文字重排警告。e2e 门禁对全流程（含上传与导出）断言零 outbound + 零 console 噪音。

**引擎实验 #57（2026-09-22 首测，2026-12-15 修正结论）**：`FontFace(ArrayBuffer)`
注册的字体在页面内能正常渲染，但 SnapDOM 不会自动把它嵌进导出。首测方法：无头 Chrome 对着
`next start` 的**生产构建**（CSP `font-src 'self'` 生效），字节来自同源
`fetch()`
的页内字体，注册后画「字形甲乙」再导出 PNG：采样最暗像素 17（字形已绘制）、`warnings: []`、零 console 噪音（CSP 没拦）。那次采样只证明文字被画出来了，没有证明是哪个字体画的；页面字体集里的面不在 SnapDOM 的嵌入来源里（它只认 CSS
`@font-face`、它自己创建的面，或显式传入的 `localFonts`），所以「`embedFonts`
会把它内联进文件」的结论不成立。上传字体的面必须在导出时显式传给捕获器（#346）。两条引擎实验（#55、#57）均已闭合。

**引擎实验 #69（2026-09-26，通过）**：`backdropFilter` 的 `blur()` 与
`grayscale()`
都能被 SnapDOM（v3.1.0）忠实捕获进导出 PNG。方法：无头 Chrome（Playwright 钉的 chromium-1243）里
`blob:` URL 载入 `dist/snapdom.mjs`，画「红/蓝硬边界 +
`backdropFilter: blur(30px)`」与「纯红 +
`backdropFilter: grayscale(100%)`」两个用例，导出 PNG 读像素：边界处
`[129,0,126]`（红蓝混，证明 blur 真糊了）、纯红变
`[54,54,54]`（中性灰，证明 grayscale 真去色了）、`warnings: []`。结论：`backdrop-filter`
在简单 blur/grayscale 下不触发 `backdrop-filter-failed`
降级，覆盖层方案（背景在文字/图标之后被糊/去色）成立。
