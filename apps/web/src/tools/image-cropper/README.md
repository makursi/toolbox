# Image cropper

Crops one picture in the browser. A picture is chosen, dropped or pasted; it is
shown fitted in the stage, and the visitor moves and resizes one crop frame over
it. The frame's shape follows 自由 or one of seven fixed ratios; rotating or
flipping moves the picture and frame together, except that a non-square fixed
ratio wins on a 90°/270° turn. The visitor can show a thirds grid, switch on a
circular avatar, and export PNG, JPEG or WebP at the crop's own pixels or at a
width they type. There is no zoom. Everything happens in the tab: nothing is
uploaded, nothing is stored, and a refresh starts empty.

The input is JPEG, PNG or WebP, decided by the file's first bytes and never by
its name or declared type; the file input has no `accept` attribute. AVIF, BMP,
GIF and HEIC are recognised as images this Tool does not take, and refused with
one sentence for all of them. One file may be 20 MB and 40 M pixels, both
checked at admission and the pixel limit again on the decoded bitmap; an
animated WebP or APNG is refused instead of silently taking its first frame. A
phone photo is shown upright: the header's EXIF turn is read (all eight values)
and the browser's decode applies it before the displayed size, the frame and the
export are computed.

A run re-encodes the picture through the browser's own canvas encoder. The
preview and the export read the same crop view, so the crop rectangle and the
orientation cannot disagree. PNG and WebP keep transparency; JPEG and every
circle export without alpha flatten transparent pixels to pure white. The export
file is named `原文件名-裁切.<ext>`, and after it is produced the result
feedback keeps the name, pixel size and byte count with a 下载 link — in the
right toolbar at 1280px and above, and in the full-width sticky result row below
1280px. Any change that would change the output takes that result away.

The Tool's own rules are in [`rules.md`](./rules.md); the manual checklist is in
[`qa-checklist.md`](./qa-checklist.md).

## Layout

Everything under `apps/web/src/tools/image-cropper/`, and the files outside it
this Tool owes:

```
ImageCropper.tsx        the page: the workbench's left / centre / right content and the empty state
meta.ts                 the Tool Registry entry
README.md               this file: what it does, its files, a run, and where the checklist is
rules.md                this Tool's own rules: framing model, input, export surface, copy
qa-checklist.md         what the gate asserts and what a person still checks

core/                   pure, browser-free logic; the part `pnpm test` covers
  admission.ts          one file's verdict, and the pixel re-check of the decoded bitmap
  bytes.ts              ascii and startsWith byte helpers
  circle.ts             the inscribed circle and its backdrop per format
  crop-view.ts          the framing model: initial view, move, handles, orientation, reset, cropOf
  export-size.ts        the output size and the width, side and pixel guards
  formats.ts            the export format table, the quality range, alpha and the flatten rule
  frame.ts              the Size and CropFrame types and the initial frame
  fresh-import.ts       the empty editor and the state a fresh picture starts from
  hints.ts              every visitor-facing sentence that is not a refusal
  image-header.ts       JPEG SOF and APP1/Exif, PNG IHDR and the WebP first chunk; animation detection
  import-generation.ts  the generation token that invalidates queued and removed reads
  invalidation.ts       sameOutput: when a produced file stops matching the screen
  keyboard.ts           the arrow-key delta in stage units
  limits.ts             the 20 MB and 40 M pixel limits and their sentences
  naming.ts             outputName: the source stem, the 裁切 suffix and the new extension
  orientation.ts        the eight EXIF states, their maps and the EXIF reader
  ratios.ts             the ratio table and reshapeFrame
  refusal.ts            the four refusal sentences
  sniff.ts              the first 96 bytes: JPEG, PNG, WebP, the refused images, or nothing
  __tests__/            one *.test.ts per module above

  crop-stage/crop-stage.tsx                     the stage, its frame and eight handles, drag and keyboard
  ratio-row/ratio-row.tsx                       the 常用比例 ToggleGroup
  orientation-controls/orientation-controls.tsx the four rotation and flip buttons
  thirds-grid/thirds-grid.tsx                   the 三分线 Switch
  circle-avatar/circle-avatar.tsx               the 圆形头像 Switch
  export-controls/export-controls.tsx           the 导出格式 ToggleGroup and the 质量 range
  export/encode-image.ts                        the canvas drawing and the browser's toBlob encoder

  hooks/                the Tool's React state
    use-picture-import/use-picture-import.ts    reading, admission, decode, the message, one picture
    use-export/use-export.ts                    one export run, its result, the download and invalidation

  __tests__/meta.test.ts                        the registry entry and its cover
```

The gate it owes:

```
apps/web/e2e/
  image-cropper-page.ts  fixtures, the page's actions, and the PNG, JPEG and WebP readers
  image-cropper.spec.ts  what the gate asserts on every pull request
  png-header.ts          the PNG signature and IHDR reader shared with cover-generator.spec.ts
```

The one asset this Tool ships:

```
apps/web/public/tools/image-cropper/cover.jpg   1440x1080 JPEG (quality 88), 4:3, wired by meta.cover;
                                                the owner's 1920x1080 source was centre-cropped once
                                                and no source copy is kept
```

Below 1280px the Tool keeps the pre-#399 single column: file row, message, stage
(capped at 604px), then the settings area
(常用比例, 旋转与翻转, 三分线and 圆形头像, 导出), the hidden file input, and the
full-width sticky result row at the end. No `media-workbench` or `media-fit` is
rendered there, so the empty page is the drop zone alone. From 1280px (`xl`) the
Tool uses the shared three-column workbench in
`apps/web/src/components/media-workbench/media-workbench.tsx` — its `labels.ts`
holds the region names 左侧工具栏 / 工作区 / 右侧工具栏 — with two equal fixed
rails around a flexible centre. The left rail carries the file row,
message, 常用比例, 旋转与翻转 and 三分线; the centre carries the stage and
its 裁切框 width × height readout; the right rail carries 圆形头像, 导出 (width,
format, quality, 重置裁切 and the export button) and the result feedback. At
1280×900 and 1440×900 with the site sidebar expanded or collapsed the whole Tool
page fits the viewport with no page or rail scrollbar: the stage fits the centre
box by shrinking at the picture's aspect ratio, with no zoom. At 1280px wide but
under 900px high the workbench stays and the page scrolls again. With no picture
the desktop workbench keeps its three-column skeleton: the centre shows the
upload empty state, both rails remain visible with their controls disabled, and
accepting a picture causes no layout jump because the empty left rail already
reserves the file-row slot.

A hook that knows nothing about this Tool goes to `src/hooks/` instead, and UI
that no route owns goes to `src/components/`. The threshold is ownership, not
how many places use it — the place that counts consumers is `packages/*`.

## How a run works

1. **Choose, drop or paste.** With no picture the 选择图片 button and the
   hint 拖入图片，或粘贴剪贴板里的图片。 sit in a dashed drop zone. Below 1280px
   the empty page is that one full-width zone; from 1280px the three-column
   workbench skeleton remains, the zone fills the centre, and the side controls
   stay visible but disabled. The button opens one hidden `input[type=file]`
   with no `accept` and no `multiple`; drop and paste are window listeners, so
   they work anywhere on the page in both states. Several files take the first
   only and show 一次只能裁一张，已取第一张。; when that first file is refused,
   only its refusal shows and the later files are not tried. Reading
   shows 正在读取… until the last queued read settles.

2. **Admit by bytes, then decode.** The first 96 bytes name the format
   (`core/sniff.ts`): JPEG, PNG and WebP are taken; AVIF, BMP, GIF and HEIC are
   recognised as images this Tool does not take; anything else is not an image.
   BMP requires a valid DIB header (a known DIB size, one plane, non-zero
   dimensions and a valid bit depth), so plain text beginning with `BM` is not
   an image. `core/admission.ts` is the single admission decision: the import
   hook hands it the sniffed format, header, animation flag and byte size
   without repeating the format or byte-limit checks. It decides in this order:
   not an image, unsupported format, the file's bytes over 20 MB, an animated
   picture, an unreadable header, then its pixels. One MB is 1024 × 1024 bytes
   and the sentence names the file's own size, rounded up to a tenth; 40 M is
   40,000,000 pixels and the sentence names the upright width and height.
   Exactly 20 MB and exactly 40 M pixels pass. A JPEG header yields the frame
   size and its `APP1/Exif` turn; PNG reads `IHDR` and WebP its first chunk, and
   neither is given an orientation. Animated WebP (`ANIM`, or the `VP8X`
   animation flag) and APNG (`acTL`) are refused with the sentence
   `这张图是动图，只能裁静态图。`; the first frame is never used. A header that
   stops before it gives a size, and a decode that throws, both get the damaged
   sentence. The file is then decoded once with
   `imageOrientation: "from-image"`, which applies all eight EXIF turns, and the
   decoded bitmap's upright size is checked against 40 M pixels again and
   becomes the picture's 原图 size.

   A refused replacement leaves the current picture, its view, its export
   choices and any produced result exactly as they were; only the sentence
   shows. An accepted picture is a fresh import: 自由, the whole picture in the
   frame, orientation 1, 圆形头像 off, PNG, the width field empty and 质量 90.
   The 三分线 switch is not reset, because it is a guide and not part of the
   output. 移除 returns to the empty state with the same defaults, and the
   switch still keeps its value. Every import and every 移除 advances a
   generation token (`core/import-generation.ts`): a queued read that settles
   after a newer import or after 移除 is ignored, and 移除 clears the reading
   state immediately.

3. **Put the picture in the stage and the frame on top of it.** A `CropView`
   holds the upright picture's size, an orientation from the eight quarter-turn
   and flip states, the crop frame in oriented picture pixels, and the ratio. It
   also carries the unrefitted frame through consecutive quarter-turns of a
   fixed non-square ratio. It holds no scale or offset. The stage draws the
   picture fitted to the stage width at the current orientation's aspect ratio:
   its box is `orientedPicture(view).width / height`, and a stage unit is one
   oriented picture pixel at that display size. At 1280px wide and at least
   900px high the stage is fitted into the centre box (`media-fit`): its width
   is the smaller of the box's width and its height times the picture's aspect
   ratio, so a tall or wide picture shows whole and smaller. Below that size, or
   at 1280px wide under 900px high, the stage uses its column width and the page
   scrolls. At a fresh view the picture fills the stage and the frame is the
   whole picture. The picture itself cannot be dragged or panned, and the stage
   has no wheel or pinch listener: a plain wheel scrolls the page, and a second
   pointer cancels the gesture instead of zooming.

   Dragging inside the frame moves the whole frame by the pointer delta; a drag
   that starts outside the frame does nothing and does not draw a new frame.
   Handle drags have precedence at the frame edges. The eight handles resize the
   frame from their own side or corner: in 自由 the two sides move
   independently, and in a fixed ratio the opposite edge or corner stays
   anchored while the other follows the ratio. The frame is clamped to
   `frameBounds` (the whole oriented picture box) and no side may be smaller
   than one source pixel. The readout under the stage is the crop's own pixels,
   rounded to whole pixels and at least one; `cropOf` is the one function that
   clips the frame to the oriented picture and returns that rectangle for the
   readout and export.

4. **Pick a ratio, turn, flip, reset.** The eight ratios are one single-select
   `ToggleGroup` in two columns: 自由, 1:1 头像, 3:4 小红书, 4:3 横图,
   16:9 封面, 9:16 竖屏, 2:3 海报, 5:7 证件. A fixed-ratio choice keeps the
   frame's centre and area: with width divided by height as the ratio, the new
   sides are √(area × ratio) and √(area ÷ ratio); when the new frame would leave
   the oriented picture it is scaled down to the largest frame of that shape
   that fits, and it is slid back inside the bounds. 自由 releases the
   width/height link without resizing. 重置裁切 returns orientation to upright
   and puts the frame at the largest centred frame of the current ratio that the
   whole picture holds; the ratio, 圆形头像, format, width, quality and
   the 三分线 switch keep their values. With zoom gone there is no scale or
   offset for reset to clear.

   向右旋转 90°, 向左旋转 90°, 水平翻转 and 垂直翻转 compose in the eight-state
   orientation group. A turn or flip transforms the picture and the crop frame
   together, and the stage reflows to the new oriented picture's width and
   height (a quarter turn swaps them). For 1:1, a 180° turn and both flips, the
   transformed frame keeps the exact selected region. For a 90°/270° turn of a
   non-square fixed ratio, the ratio lock wins: the mapped frame is refitted
   around its transformed centre to the active fixed ratio inside the turned
   picture, so the selected content changes while the ratio does not. The view
   keeps the pre-refit frame across consecutive quarter-turns and maps it
   cumulatively, so turning right twice — a 180° turn — restores the exact
   region: a full-width 16:9 frame on a 320 × 200 picture returns to 320 × 180,
   and four quarter turns restore the original frame. A flip, a real move or
   resize, a ratio switch and reset drop the carried frame; a clamped move that
   changes nothing and reselecting the same ratio keep it. The preview draws its
   CSS matrix and the export draws its canvas transform from the same
   `orientationTransform`, and both take their rectangle from `cropOf`.

5. **Circle and the guide grid.** 圆形头像 saves the ratio in force, applies 1:1
   through the same centre-and-area reshape and disables the whole ratio row
   while it is on. The frame keeps square bounds and its eight handles stay on
   them; its outline, the outside mask and the clipped guide grid are drawn as a
   circle. Turning the switch off applies the saved ratio again, so a previous
   3:4 is restored, and it never changes the export format. In a circle export
   the area outside the circle is transparent in PNG and WebP and pure white in
   JPEG; more generally every export format without alpha fills the canvas pure
   white before the picture is drawn. 三分线 closes the left toolbar
   after 旋转与翻转 (圆形头像 opens the right toolbar), starts on, draws two
   vertical and two horizontal hairlines at the thirds inside the frame (clipped
   to the circle when there is one) and is never part of an export.

6. **Export.** 导出宽度（像素） takes an optional integer. Empty means the
   crop's own pixels, rounded to whole pixels with each side at least one, and
   the placeholder shows that width. A typed width must be digits from 1 to
   8192; the height becomes `round(width × crop height ÷ crop width)`, at least
   1, so a larger-than-crop width upscales without a warning. The size is then
   refused with 导出图的边长不能超过 8192 像素。 when its longest side passes
   8192, and with 导出图不能超过 4000 万像素。 when its total passes 40 M; both
   guards also apply to a crop's own pixels when the width is empty. An invalid
   width shows 宽度要在 1 到 8192 之间。 in the right-toolbar result feedback
   and marks the input invalid. 导出格式 is a single-select group of three equal
   items, PNG first and the default, then JPEG and WebP. 质量 is a labelled
   native range from 0 to 100, step 1, starting at 90, shown only when the
   format is JPEG or WebP; its value is passed to the encoder divided by 100 and
   survives a format switch. PNG renders no quality row at all.

   The export decodes the source file again with
   `imageOrientation: "from-image"`, makes a canvas the planned size, and draws
   the source through the same orientation transform and crop rectangle.
   When 圆形头像 is on it clips to the inscribed circle and, for a format
   without alpha, fills pure white behind it; otherwise a format without alpha
   fills the whole canvas white. It then asks the browser's own `toBlob` for the
   chosen MIME type, with the quality for JPEG and WebP. There is no Worker,
   WASM codec or new dependency. While the run is in flight the button
   reads 正在导出… and is disabled; a second start is refused.

7. **Name it and show the result.** The name is the source name without its last
   extension, then `-裁切`, then the chosen format's extension (`png`, `jpeg` or
   `webp`); there is no file-name field. On success the browser starts the
   download and the result feedback shows
   `已生成 photo-裁切.png，1628 × 1053 像素，142 KB。` with 下载 as a real
   `<a download>` over the same bytes. At 1280px and above the feedback block
   sits at the foot of the right toolbar and holds the disabled reason
   (先选择图片。 with no picture, the width sentence on an invalid width) above
   a polite live region for the generated or failed sentence; the full-width
   sticky row is gone there. Below 1280px the pre-#399 sticky result row is
   kept: it carries the export button, the disabled reason and the live region.
   The page fills the remaining height of `ToolPage` (`fill`); at 1280×900 and
   above the workbench root is `flex-1`/`min-h-0`, so the right-toolbar feedback
   is visible without scrolling. In the empty state below 1280px the drop zone
   is the whole page.

8. **The result cannot go stale.** `core/invalidation.ts` compares an output
   snapshot: the picture by identity, the view's orientation, ratio, picture
   size and frame, then the format, quality, circle and the effective export
   plan (`cropOf(view)` with `exportPlan(crop, width)`). Width strings that plan
   the same output — whitespace, leading zeros, empty versus a width equal to
   the crop's own width — are the same output; a change to the planned size or
   its availability is a change. Any real change — a frame move or resize, a
   ratio, a rotation or flip, the circle switch, the format, the width or the
   quality, or a new picture — clears the link and the generated sentence and
   re-arms the button. A no-op such as selecting the ratio already selected, and
   the guide grid, are not output changes and leave the result alone. A change
   made while an export is running makes that run set no result and start no
   download when it finishes. A failed encode shows 导出失败，请再试一次。 with
   no download, puts the encoder's or browser's own error in the console only,
   and leaves the button ready to try again. `useExport` holds one running
   export at a time.

## Verification

See [the QA checklist](./qa-checklist.md) for manual checks and automated
coverage. Browser behaviour lives in `apps/web/e2e/image-cropper.spec.ts`, pure
geometry and encoding checks in `core/__tests__/`, and rendered measurements in
`apps/web/docs/design/instruments.md`. See [Tool rules](./rules.md) for the
current layout and its design history.
