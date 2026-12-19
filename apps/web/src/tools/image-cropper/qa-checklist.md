# Manual QA checklist

This is the Image cropper's manual QA checklist; the Tool's contract — what it
does, its files, and how a run works — is in [`README.md`](./README.md), and its
private rules are in [`rules.md`](./rules.md).

`▣` marks what the browser gate asserts on every pull request, from
`apps/web/e2e/image-cropper.spec.ts`. An unmarked item is a person's: no machine
here re-runs it. A separate section below names what the rest of CI covers
besides this spec.

## The gate already asserts

### The page and the way in

- [ ] **▣** `/tools/image-cropper` has the title `图片裁切 | 马库斯的大书箱`,
      the h1 `图片裁切` and the
      description 裁切图片，调整比例与方向，导出 PNG、JPEG 或 WebP。; the media
      Category lists 封面生成器 first and 图片裁切 second with its description,
      and the sitemap lists the route.
- [ ] **▣** At 1280 × 900 the empty page shows the 选择图片 button and the
      hint 拖入图片，或粘贴剪贴板里的图片。 in the centre work area, the three
      named regions 左侧工具栏 / 工作区 / 右侧工具栏, and the side controls
      disabled in both toolbars; 导出裁切图片 is disabled with `先选择图片。`;
      there is exactly one `input[type=file]`, with no `accept` and no
      `multiple`. After one JPEG is chosen the file row and controls are
      enabled, the frame and readout are in the centre, and an export shows its
      generated sentence and 下载 link in the right toolbar inside the viewport.
- [ ] **▣** At 1024 × 900 and 900 × 600 the narrow page renders no
      `media-workbench` and no named side toolbars; the empty page is the drop
      zone alone, and after a JPEG is chosen the DOM order is file row → message
      → stage → settings → result row. The full-width `cropper-result` row is
      sticky at the viewport's bottom before and after the page scrolls, carries
      the export button, and shows the generated sentence and 下载 link in the
      same row.
- [ ] **▣** One JPEG through 选择图片 shows its file name and `原图 320 × 200`,
      the frame and the picture, the readout `裁切框 320 × 200 像素`; the frame
      has the picture's shape and the picture fills it. There is no zoom
      readout, no 缩小 or 放大 button. 导出裁切图片 downloads `photo-裁切.png`;
      its PNG header says 320 × 200, its decoded quadrants are the fixture's
      red, green, blue and yellow, the result line starts
      `已生成 photo-裁切.png，320 × 200 像素，` and 下载 is an `<a download>`
      over a blob URL that downloads the same bytes again when pressed.
- [ ] **▣** A dropped JPEG loads, 换一张 replaces it, 移除 returns to the empty
      state with 先选择图片。 and a disabled export, and a JPEG renamed to
      `.png` and declared `image/png` still loads from its bytes by paste.
- [ ] **▣** With a read held open the message line shows `正在读取…`, and it is
      gone once the picture is visible.
- [ ] **▣** An accepted replacement starts clean after every edit: 自由, the new
      picture whole in the frame, upright orientation, 圆形头像 off, PNG
      checked, the width field empty with the new width as its
      placeholder, 质量 back at 90, no zoom readout, and no result link or
      `已生成`. The same holds for a dropped and a pasted replacement.
- [ ] **▣** A refused replacement leaves the snapshot identical — crop, ratio,
      circle, format, width, quality, frame, picture box and the result — and
      leaves the displayed quadrants as they were; 移除 then starts the next
      picture from the clean defaults.
- [ ] **▣** Several pasted or dropped files take the first and show
      “一次只能裁一张，已取第一张。”; when the first is refused only its refusal
      sentence shows, the notice is absent and the second file is not tried.
- [ ] **▣** A still PNG and a still WebP load from their bytes and draw their
      pixels.
- [ ] **▣** While a replacement read is slow, 移除 returns to the empty state,
      clears 正在读取… and the late file never appears.

### Admission

- [ ] **▣** A file whose bytes are not an image
      shows 这个文件不是图片，换一个再试。; a GIF
      shows 这个格式的图片暂时不支持，请换成 JPEG、PNG 或 WebP 的图片。; a PNG
      that stops after its header
      shows 这张图片已经损坏，读不出来，换一张再试。.
- [ ] **▣** A PNG whose header claims 10000 × 5000 pixels shows 这张图有 10000 ×
      5000 像素，上限是 4000 万。; an APNG and an animated WebP each
      show 这张图是动图，只能裁静态图。; a 21 MB JPEG through the file input
      shows 这个文件有 21 MB，上限是 20 MB。. Each of those refusals while a
      picture and a produced result are present leaves both in place.
- [ ] **▣** A JPEG whose `APP1/Exif` orientation is 6 is shown at 原图 200 × 320
      with an upright frame, the rotated quadrants in the preview, and an
      exported PNG of 200 × 320 with the same upright quadrants.

### Framing and the fixed picture

- [ ] **▣** 常用比例 is one single-select radiogroup of eight radios in the
      order 自由, 1:1 头像, 3:4 小红书, 4:3 横图, 16:9 封面, 9:16 竖屏,
      2:3 海报, 5:7 证件; 自由 starts checked; Left and Right move both focus
      and the choice and wrap at both ends. The two-column, four-row drawing is
      the Instrument's `cropper-geometry` Claim.
- [ ] **▣** On a 320 × 200 picture, 3:4 becomes 150 × 200 and 4:3 becomes 200 ×
      150, each keeping the frame's centre and area and exporting those
      pixels; 自由 releases the link without resizing the frame or its export.
- [ ] **▣** Each of the eight named handles resizes only the edge or edges it
      owns, the picture still covers the frame and the readout agrees with the
      frame's new size in source pixels.
- [ ] **▣** Shrinking keeps the picture covering the frame and the exported PNG
      header equals the readout; growing a handle past the picture clamps back
      to the whole picture; dragging inside the frame moves it by the pointer
      delta over the fixed picture, stops at the picture's edge and drags back
      without a jump; a drag that starts on the picture outside the frame
      changes neither the frame nor the picture, and the readout agrees with the
      moved frame's size.
- [ ] **▣** At 900 × 600 (the narrow single-column layout), a plain wheel over
      the stage scrolls the page and leaves the crop and picture untouched;
      Ctrl + wheel and Meta + wheel over the stage are not canceled; `=`, `-`,
      Shift + `=` / `-` and the numpad add / subtract keys leave the picture and
      frame alone. There are no 缩小 / 放大 buttons, no
      `[data-slot="cropper-zoom-readout"]`, no visible 缩放比例, and the crop
      readout stays under the stage.
- [ ] **▣** On a touch-enabled 390 × 844 context a pinch dispatched inside the
      stage does not zoom, move or resize the frame, or scale or pan the
      picture; the crop readout stays 150 × 200, the export is unchanged, and no
      zoom controls or readout exist.
- [ ] **▣** 向右旋转 90° and 向左旋转 90° reflow the stage to the turned
      picture's shape, turn the preview and exported quadrants, swap the readout
      (320 × 200 becomes 200 × 320 for the whole-picture frame) and show the
      exported PNG at 200 × 320; four right turns restore the upright direction,
      stage and export, and 重置裁切 then 向左旋转 90° turns the other way.
- [ ] **▣** 水平翻转 and 垂直翻转 mirror the preview and exported pixels, leave
      the frame and the picture's box alone, and two of either restore the
      direction.
- [ ] **▣** A free-ratio frame turns with the picture and the stage reflows: a
      smaller 320 × 200 frame swaps its width and height, the frame turns inside
      the turned picture, the same selected content is exported rotated, arrow
      keys move the turned frame one screen pixel with the picture fixed, and a
      drag on the turned stage moves it by the screen delta.
- [ ] **▣** A 1:1 frame keeps the same selected region through a quarter turn, a
      half turn, 重置裁切 and both flips: the readout stays 200 × 200, the frame
      stays inside the turned picture and the exported quadrants follow the
      orientation.
- [ ] **▣** On a 16:9 frame, 向右旋转 90° keeps 16:9 checked and refits the
      frame around its transformed centre to 200 × 113 inside the 200 × 320
      turned picture; the export is 200 × 113 with the turned quadrants; a
      second 向右旋转 90° restores the exact 320 × 180 readout and export with
      the half-turned quadrants; 重置裁切 returns 320 × 180, and 向左旋转 90°
      also gives 200 × 113 with the other turn's quadrants.
- [ ] **▣** 三分线 is a switch, on by default; it draws two vertical and two
      horizontal hairlines at the thirds spanning the frame (the Instrument's
      `cropper-geometry` Claim), turning it off removes them, and exported
      pixels at the thirds equal the source's with the grid on and with it off.
- [ ] **▣** 重置裁切 clears rotation, flips and the frame back to the largest
      centred 3:4 frame of the whole picture, keeps 3:4, the width `640`,
      JPEG, 质量 `50` and the grid switch's off value, and the next export is a
      640 × 853 JPEG with the upright quadrants.
- [ ] **▣** Tab from 移除 walks 常用比例's focused radio, the four orientation
      buttons and 三分线, then reaches the `role="application"` named 裁切框;
      its arrow keys move the frame one screen pixel, or ten with Shift, keep
      the frame's size, leave the picture fixed, keep the frame inside the
      picture and keep the focus on the frame.
- [ ] **▣** Each of the eight named handle buttons takes arrow keys on its own
      side or corner for one screen pixel, or ten with Shift, and keeps the
      focus; 重置裁切 returns every handle's frame to the whole picture.
- [ ] **▣** The keyboard alone walks the named controls in their DOM order
      — 常用比例, the four orientation buttons, 三分线, the frame, all eight
      handles, 圆形头像, 导出宽度, 导出格式, 重置裁切, 导出裁切图片 and the file
      input — with no zoom controls or zoom readout in the order; a handle's
      Shift + arrow resizes the frame, Shift + ArrowRight moves the frame ten
      screen pixels, and Enter on the export produces the PNG the readout names.
- [ ] **▣** With a fixed 16:9 frame, handle arrow keys keep 16:9, a side handle
      keeps the perpendicular centre, a corner anchors its opposite corner, and
      growing stops at the picture's bounds.

### Circle

- [ ] **▣** 圆形头像 (a switch, operated by Space) locks the ratio to 1:1,
      checks 1:1 头像, disables all eight ratio radios (a programmatic click
      changes nothing), keeps JPEG selected, and keeps the frame square. The
      circle radii and the handles on the square bounds are the Instrument's
      `cropper-geometry` Claim.
- [ ] **▣** A locked handle keeps the square and the readout
      square; 重置裁切 gives a 200 × 200 square with the circle still on;
      turning the switch off restores 3:4 小红书 as 150 × 200, enables the ratio
      row and keeps JPEG, whose export is 150 × 200; 换一张 turns the circle
      off, 自由 on and PNG back on.
- [ ] **▣** A circular export of PNG and WebP has alpha 0 at all four corners,
      JPEG has pure white at all four corners, all three keep the four opaque
      quadrants and an opaque centre, and the alpha formats also contain
      partially transparent pixels at the circle's edge.
- [ ] **▣** With transparent PNG and WebP inputs, PNG and WebP keep the
      transparent half transparent and the red half opaque, while JPEG turns the
      transparent half pure white and keeps the red half.

### Export surface

- [ ] **▣** 导出格式 is one single-select radiogroup of three radios — PNG,
      JPEG, WebP — with PNG checked first; arrows move focus and the choice; PNG
      renders no 质量 field; JPEG and WebP render a native range named 质量 with
      min 0, max 100 and value 90. Equal format-item widths are the Instrument's
      `cropper-geometry` Claim.
- [ ] **▣** PNG, JPEG and WebP each download a valid file at the crop's own
      pixel size, named `photo-裁切.png`, `photo-裁切.jpeg` or
      `photo-裁切.webp`, whose decoded pixels are the fixture's quadrants.
- [ ] **▣** At quality 20 a noisy fixture gives a smaller JPEG and a smaller
      WebP than at the default 90 at the same pixels, the value survives
      switching between JPEG and WebP, and both still decode at the crop's size.
- [ ] **▣** 导出宽度（像素） has `inputmode="numeric"`, starts empty with the
      crop's width as its placeholder and carries the hint
      “留空用裁切框的原尺寸。”; `640` on a 320 × 200 crop downloads 640 × 400,
      `123` downloads 123 × 77, and the result line names the new size.
- [ ] **▣** `12.5`, `0`, `-4`, `8193` and `wide` each disable the export, mark
      the width invalid and show `宽度要在 1 到 8192 之间。` in the right
      toolbar's result feedback; `8192` on a 320 × 200 crop shows
      `导出图不能超过 4000 万像素。` and not the range sentence; clearing the
      field re-enables the export and removes the sentence.
- [ ] **▣** On a 200 × 320 picture, width `8192`
      gives 导出图的边长不能超过 8192 像素。 (not the pixel sentence); `300`
      enables the export and clears it.
- [ ] **▣** The empty result feedback (at the foot of the right toolbar) carries
      `先选择图片。` and exactly one polite live region; with a picture produced
      it names the file, its dimensions and the same byte count the download
      has.

### Result, run and failure

- [ ] **▣** Reselecting the current ratio or format, and switching 三分线, leave
      the result line and 下载 in place. A frame resize, a frame move, a ratio,
      a rotation, a flip, the circle switch either way, a format, a width, a
      quality and a new picture each remove the link and the generated sentence,
      and re-arm 导出裁切图片 with its label.
- [ ] **▣** Width spellings that plan the same export — empty versus the crop's
      own width, leading zeros, surrounding spaces — leave the result line
      and 下载 in place; a width that changes the planned size or availability
      clears them.
- [ ] **▣** With `toBlob` held for 600 ms the button reads `正在导出…` and is
      disabled, a forced click starts nothing, a no-op ratio selection does not
      cancel the run, exactly one download lands, and the enabled button and the
      link come back. A real change while a second run is in flight leaves its
      result absent and lands no second download.
- [ ] **▣** A `toBlob` that answers `null` shows `导出失败，请再试一次。`,
      offers no download and no `已生成`, leaves only the console holding the
      encoder's own text, raises no page error, restores 导出裁切图片 enabled,
      and a retry after the encoder recovers downloads the file.

## The rest of CI covers

These steps are not in `image-cropper.spec.ts`, and are not repeated as `▣`
items above:

- `apps/web/e2e/no-outbound-requests.spec.ts` opens the page, imports a JPEG
  through 选择图片 and exports it, and asserts no request leaves the origin and
  no console error, warning, page error or unhandled rejection appears.
- `apps/web/e2e/accessibility.spec.ts` runs axe (WCAG 2.2 AA) on
  `/tools/image-cropper` in light and dark at 1280 × 900.
- `apps/web/e2e/site-shell.spec.ts`, `categories.spec.ts` and the shared `TOOLS`
  in `apps/web/e2e/site-fixtures.ts` hold the route's title, description,
  Category and Tool Card.
- The hit-area instrument (`apps/web/scripts/touch-targets.mjs`) measures the
  loaded page and the empty page at seven viewport sizes in both schemes, and at
  the three narrow sizes on a second, touch pass. Both entries declare
  `mediaWorkbench` with a 272px rail and `resultRow: true`, so
  `media-workbench`, `cropper-workbench` and `cropper-empty-workbench` read at
  1280 × 900 and 1440 × 900, expanded and collapsed. Its `image-cropper` entry
  names 换一张, 移除, the eight handles, the eight ratios, the four orientation
  buttons, PNG, JPEG, WebP, 重置裁切, 导出裁切图片, 质量 and the shell's
  controls after switching to JPEG
  through 导出格式; 导出宽度, 三分线 and 圆形头像 are declared carriers
  (`#cropper-export-width`, `#cropper-thirds-grid`, `#cropper-circle-avatar`),
  every one with `.touch-target`. Its `image-cropper-empty` entry has no file
  input and names 选择图片 (empty state only) with the shell's controls. The
  loaded and empty entries both scan `outgoing: ["body"]`; `resultRow` and its
  `pinned-result-row` Claim cover only the below-1280px sticky row: a scrolling
  loaded page keeps the row's bottom on the viewport's bottom at the top and
  halfway readings, and the non-scrolling empty page keeps it on the bottom at
  all three readings; `--falsify` injects `position: static` at 390 × 900 on the
  loaded page and `margin-top: 0` at 1024 × 900 on the empty page.

  The `media-workbench` Claim reads the three-column row, the two equal 272px
  rails holding while the centre grows 208px when the navigation collapses, the
  accessible names 左侧工具栏 / 工作区 / 右侧工具栏, no page or rail scrollbar
  in either direction, and the fitted media at its aspect ratio (width =
  min(available width, available height × aspect); ±2px). Its `--falsify`
  entries narrow the left rail to 200px, pin the centre, give the left rail a
  200px height, make the workbench 1200px tall, push the Cover preview to 150%
  or 1:1, cap the cropper stage at 200px or force 1:1, and inject only under
  `data-sidebar="collapsed"`. `cropper-workbench` checks the loaded
  allocation: 常用比例, 旋转与翻转 and 三分线 in the left
  rail; 圆形头像 and 导出 in the right; file row and message left; the result
  feedback in the right rail and inside the viewport; stage, fit box, stage view
  and crop readout in the centre with the readout text matching. Its `--falsify`
  entries move 常用比例 out of the left rail, hide the readout, move the result
  out, hide 圆形头像 and hide the result only when collapsed.
  `cropper-empty-workbench` checks the empty entry: the centre's upload empty
  state with an enabled 选择图片 button, no stage or picture, and visible
  disabled controls inside both rails; its `--falsify` entries hide the left
  controls, the pick button and the right rail. The `cropper-geometry` Claim
  still toggles 圆形头像 on the loaded page and measures the ratio grid's two
  columns of four rows, the three equal format-item widths, the square circle
  frame with circular outline and mask radii, the eight handles on the square
  bounds, and the four grid hairlines at the thirds spanning the frame,
  restoring the switch; `--falsify` injects `grid-template-columns: 1fr` on the
  ratio group at 1440 × 900. `cropper-load-stable` runs on the empty entry at
  1280 × 900 and 1440 × 900: it reads the three rails, file row, message, five
  groups and result feedback, loads the shared fixture through the page's own
  file input, reads them again, then presses 移除 to restore the empty state;
  every box keeps its left, top and width within 1px, the fixed skeleton slots
  keep their height, and the export section / result feedback may shrink in
  height as the disabled reason gives way to the live region; `cropper-empty` is
  present before and the stage after. Its `--falsify` entry sets the file row's
  `min-height` to 0 at 1280 × 900, collapsing the empty slot while the loaded
  row keeps its content height.

- `pnpm test` runs the `core/__tests__/` suite (sniffing, admission and both
  limits, animation, all eight orientation states and the EXIF reader, frame
  moving and clamping, handle resizing with and without a ratio lock, frame
  mapping through every orientation action, the exact region for 1:1 / 180° /
  flips, the fixed non-square 90°/270° refit, the pre-refit frame carried
  through consecutive quarter turns, ratio reshape, reset, `cropOf`, keyboard
  delta and arrow-choice wrap, fresh-import defaults, import-generation
  cancellation, export size and guards, circle, formats, naming, invalidation
  with equivalent export plans, BMP header validation and the visitor sentences)
  and `__tests__/meta.test.ts`.

The fingerprint (`apps/web/scripts/ui-fingerprint.mjs`) is a local instrument,
not a CI step. Below 1280px its loaded `anchors` are the pre-#399 set — file
row, message, workbench, stage column, stage, stage view, picture, frame mask,
frame, frame outline, grid, crop readout, `cropper-settings`, ratios,
orientation, thirds, circle, export, export controls and result — plus
`tool-page` and the shell; the old zoom readout anchor is gone (#395). At 1280px
`desktopAnchors` replaces `cropper-settings` with the shared `media-workbench`
and its left / centre / right regions and `cropper-stage-fit`. `emptyAnchors`
reads `cropper-empty` once at 1280 × 900 light before the file is set.

## A person must still check

- [ ] **A real screen reader.** The gate reads accessible names and roles with
      locators, not announcements. Listen to the page: the three workbench
      regions are announced as 左侧工具栏, 工作区 and 右侧工具栏; with no
      picture the side controls are announced as disabled; the crop frame is a
      named application (裁切框) whose arrow keys move the frame; each of the
      eight handle buttons, the ratios, the orientation buttons, both switches,
      the width field, the format radios, 重置裁切 and 导出裁切图片 are
      announced with their names and states; the removed zoom controls and zoom
      readout are absent from the accessibility tree; the message line politely
      reads 正在读取…, every refusal and the many-files notice; the result
      feedback politely reads `已生成 …` and `导出失败，请再试一次。` when
      either appears; and the disabled reason and invalid width appear in the
      result feedback and beside the field. A person judges whether the frame's
      application role and its two-mode arrow keys work in their screen reader's
      browse mode, and whether the live regions repeat or interrupt.
- [ ] **A real touch device.** The gate's pinch is CDP-dispatched touch input on
      a 390 × 844 Chromium context, not the platform's gesture arbitration. On a
      real phone, two fingers must not zoom or move the frame or picture; one
      finger dragged inside the crop frame moves it, one on a handle resizes the
      frame, one outside the frame does nothing, the 44 px targets land under a
      real finger, and scrolling outside the stage still scrolls the page. Try
      it on iOS Safari and Android Chrome.
- [ ] **The visual quality of resampling.** The gate asserts dimensions,
      quadrants and transparency, not that a photograph looks right. Inspect a
      real photo cropped and exported at its own pixels, at a small width, and
      upscaled past the crop (e.g. 2 ×): detail, edge jaggedness, ringing or
      halos, moiré on patterns and text. Compare PNG against JPEG and WebP at
      quality 20 and 90; look at the circle's anti-aliased edge over transparent
      and over the pure-white JPEG, on both page schemes, and at an upscaled
      circle. Check a large downscale (a 4000 万-pixel photo cropped small) and
      a near-8192 output for smoothness, seams, memory and time. The browser's
      `drawImage` and encoders own the result; this Tool adds no filter or
      sharpening.
- [ ] **Real photos' orientation.** The gate's only EXIF fixture is a canvas
      JPEG with one synthetic value 6. Use real phone photos that carry 3, 6, 8
      and the mirrored 2, 4, 5 and 7: 原图, the frame, the preview and the
      exported pixels must all be upright and the original size right. Open a
      real progressive JPEG, a real WebP from a camera or editor, a
      partial-alpha PNG from a design tool, and a HEIC named `.jpg` (it must be
      refused as a format this Tool does not take).
- [ ] **The two limits through the page.** Try a file at exactly 20 MB and one
      just over (the sentence's tenth-of-an-MB figure), an image at exactly 40 M
      pixels and one just over, the 20 MB / 40 M boundary after decoding, and an
      output at exactly 40 M pixels and one over 8192 on a side. On a phone try
      a large PNG or WebP: the browser's canvas area ceiling is lower than 40 M
      and may fail decode or export before this Tool's own limit. Note whether
      the page stays responsive and whether the failure is the one sentence.
- [ ] **The real picker, drag and clipboard.** With the operating system's file
      dialog, open 选择图片, cancel it and confirm nothing changes; choose the
      same file twice and confirm it reloads. Drag several real files from a
      file manager onto the page and paste a real screenshot from the clipboard:
      the first arrives, the notice shows, and a refused first hides the others.
      The gate dispatches drop and paste events and sets the file input
      directly.
- [ ] **The browsers' own encoders.** Run a real export in Chromium, Firefox and
      Safari: WebP encoding exists there, the chosen quality changes the file,
      alpha survives in PNG and WebP and becomes pure white in JPEG, the
      downloaded file opens in an image viewer, and the canvas stays within each
      browser's own limits. CI runs Chromium only.
- [ ] **Both colour schemes and the breakpoints.** At 1280px and up — 1280×900
      and 1440×900, with the site sidebar expanded and collapsed — the shared
      three-column workbench shows 左侧工具栏 (272px), the 工作区 with the stage
      and its readout, and 右侧工具栏 (272px) with 圆形头像, 导出 and the result
      feedback. The whole page fits the viewport with no page or rail scrollbar;
      the stage is fitted by shrinking to its available width or height at the
      picture's aspect ratio and is never clipped, with no zoom control. Check
      that the frame, the eight handles and the focus ring stay fully visible
      and are comfortable to hit at the fitted size; the readout stays under the
      stage. With no picture the skeleton stays and the side controls are
      visibly disabled. Below 1280px the single column returns with the file row
      and message above the stage, the settings after it, and the full-width
      sticky result row at the end (and below 768px the mobile layout, unchanged
      apart from the removed zoom row and the interaction model); at 1280×800
      the three columns stay and the page scrolls. Look at the mask's dimming,
      the hairline frame, the thirds lines on busy and plain photos, the round
      avatar's outline and handles, the file row's truncation, the message line,
      the result feedback in the right rail at 1280px and above and in the
      sticky row below it, with its text and 下载 link, in both colour schemes.
      The instruments print the measurements; whether it reads well is a
      person's.
- [ ] **A long run and failure by hand.** Use a large photo so 正在导出… is
      visible long enough to read; change the ratio or width during the run and
      confirm no download lands and the button returns enabled; use a real
      browser failure (a very large canvas or a browser without that encoder) to
      reach 导出失败，请再试一次。 with no download, the encoder's text only in
      the console, and a retry that succeeds. The gate wraps `toBlob` to delay
      and fail.
- [ ] **No upload and nothing stored.** With DevTools open, import, crop and
      export: no request is made off the origin and none carries the picture;
      the Application panel holds no localStorage, sessionStorage or IndexedDB
      record; a reload returns the empty page with no picture and no result. The
      no-outbound spec asserts requests on the wire, not storage.
- [ ] **A real mouse and trackpad.** Drag inside the frame to move it over the
      fixed picture, drag outside the frame and confirm nothing changes, drag
      every handle and past the picture's edge and back, then use a plain wheel
      and a two-finger scroll over the stage: the page scrolls when it should,
      Ctrl + wheel or a trackpad pinch does not zoom, `+` / `-` do nothing, the
      picture stays fixed, the crop does not jump and no pointer capture is left
      behind.
