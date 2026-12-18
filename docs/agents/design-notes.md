# Design notes

The design tree a session settled, written down so the next session does not
re-derive it. One section per tree: the question, the branches that are settled,
the branches still open, and the branches that were rejected with the reason
they were rejected. A note is a record of a decision, not a spec — the spec is
the GitHub issue the tree produced.

Conventions: dates are absolute. "Rejected" branches are the ones a future
reader would otherwise propose again.

## Index

The interface areas by their own terms, and the tree that settled each. Grep the
area here, then read the tree it names from its heading below. Every tree is
named once; a row that names two trees is an area both settled.

| 界面区域                                                   | 定下它的树                                            |
| ---------------------------------------------------------- | ----------------------------------------------------- |
| 选中工具栏 / 浮动工具栏（「转换为」、节点选区与量具读数）  | `V7`, `a node selection's only surface`               |
| 编辑器工具栏 / 吸顶行 / 浮动层（斜杠菜单的两组）           | `V5`                                                  |
| 命令表 / 草稿与保存                                        | `Rich Text Editor`                                    |
| 块手柄与块菜单 / 高亮 / 对齐（含选中工具栏的横向滚动）     | `V3`                                                  |
| 块操作与转换为（六个动作、标题级别、代码语言）             | `V4`                                                  |
| 斜杠菜单（cap、滚动与量具的 `slash-menu-box`）/ 块手柄横排 | `V6`, `V8`                                            |
| 菜单面与 registry 组件                                     | `The editor's menus against the shadcn registry`      |
| UI 组件选择（shadcn 优先、手绘例外）                       | `shadcn components first for UI/UX`                   |
| 图片、表格与图片面板                                       | `V2`                                                  |
| 图片格式转换 / 格式卡行（1024px 起一行五张）               | `Image converter formats`                             |
| 图片裁切（要做的 Tool、裁切模型与输入）                    | `Image cropper`                                       |
| 图片裁切交互 / 工具页宽度（固定图片、移动框、两列设置区）  | `Image cropper — fixed picture and a wider workbench` |
| 图像上传 / 上传块（读取路由）                              | `Image upload`                                        |
| 封面与图片资源                                             | `Image assets`, `Asset processing`                    |
| 封面生成器的三处文件上传（形状、文案、反馈）               | `Cover uploads`                                       |
| 封面生成器的字体（系统字体与上传字体）                     | `Cover fonts`                                         |
| 图片转 PDF / 页面尺寸行（原始尺寸与结果行）                | `Image to PDF`                                        |
| 量具的知识（注释、skill 与清单）                           | `The instruments' knowledge`                          |
| 注释的规则（一句机制、知识的归处、指针可解析）             | `One mechanism per comment`                           |
| 首页 / 页脚 / 工具页文案（描述、承诺、小字）               | `Quiet site copy`                                     |
| 首页 / 侧边栏 / 分类页（全站侧栏、桌面外壳）               | `Global sidebar`, `Desktop shell`                     |
| 分类侧栏组件 / 外壳（shadcn Sidebar）                      | `shadcn Sidebar replaces the hand-drawn sidebar`      |

---

# Image to PDF — is the toolbox gaining a third Tool, and in what shape (2026-11-14)

## The question

The owner wants an `image-to-pdf` Tool. The input was a product document
(outside the repo, `2026-11-14 产品文档.md`) proposing a four-region single page
— upload, image list, PDF settings, result — with page size (A4 / A3 / Letter /
original), orientation, margins, fit-to-page vs fill-page as P0, custom filename
as P0, rotation as P1, and compression / HEIC / GIF / long-image pagination as
P2, against limits of 20 images, 20 MB each, 100 MB total.

The tree settled over four rounds the same day. The spec it produced is issue
**#191**; the decisions below are what that spec has to satisfy.

## Settled branches

1. **The Tool exists, and its output surface is one axis.** Page size only: A4
   (default), Letter, or 原始尺寸. No orientation control, no margin control, no
   fill-page. Orientation follows each page's own image, so a mixed document is
   legal and nobody is asked a question the image already answers.
2. **原始尺寸 is 96 dpi** (1 px = 0.75 pt), the conversion that makes "the size
   of the image" mean what a visitor expects on screen. A control-line explains
   the two words, because "original size" reads as paper to some and pixels to
   others.
3. **One page holds one image.** N images produce N pages; page order equals
   list order. Imposition (several images on one page) is a different
   capability, not a switch.
4. **The list row is a page, not a thumbnail.** Its box is drawn from the same
   pure geometry function the PDF writer uses, so the preview cannot disagree
   with the download, and the geometry is unit-testable instead of
   pixel-compared in the gate.
5. **Five regions, and the action row is pinned.** ToolPage header, input region
   (a full drop zone while empty, one "continue adding" line once files exist),
   the page list, the page-size row, the result row. The result row stays on
   screen while the list scrolls.
6. **The page-size row is a single-select** built on the vendored toggle group,
   each item carrying the hit-area class itself; selected state is expressed
   without colour, because the site's only colour semantics is error.
7. **The PDF is written by this repository.** No runtime PDF dependency: PDF
   1.7, classic xref table, no object streams, a binary comment line, exact
   `/Length` per stream. About 280 lines plus its structural tests, in the same
   tradition as the hand-written BMP encoder.
8. **JPEG goes through unchanged.** Original bytes as a `DCTDecode` stream; all
   eight EXIF orientations are expressed as a content-stream matrix, so a phone
   photo neither lies down nor loses a generation.
9. **Progressive (SOF2) and CMYK/YCCK JPEGs leave the passthrough path** and are
   decoded by the browser, then written as raw samples — never re-encoded as
   JPEG, which would be a loss on top of a loss.
10. **PNG and WebP are decoded by the browser and flattened onto white**,
    written as raw RGB through `FlateDecode`. The PNG-predictor passthrough that
    would keep the original bytes is deliberately not used (see rejected
    branches).
11. **One dedicated Worker builds the whole PDF.** One message in, one PDF out,
    one progress message per finished page; cancel terminates the Worker and
    replaces it. Progress and cancel are load-bearing, not decoration: a page of
    non-JPEG images costs a browser decode plus a deflate each.
12. **Ordering is drag with a keyboard path** (drag-and-drop toolkit, pointer
    and keyboard sensors). Each row's handle is a real button, carries the
    hit-area class itself, and uses one accessible name across rows so the
    instrument can declare it once.
13. **Limits: 20 images, 20 MB each, 100 MB total, 40 M pixels each.** The image
    count is also a page count, which is what makes it meaningful here; the
    total matches the existing tool's single number; the pixel cap bounds one
    decode, which bytes alone cannot.
14. **Three formats, one refusal sentence.** JPEG, PNG and WebP are accepted by
    byte sniffing (no `accept` attribute); everything else — AVIF, BMP, HEIC,
    GIF — is refused with the same sentence, because a list of refused formats
    expires.
15. **The file names itself** `图片-YYYY-MM-DD.pdf`. No filename input.
16. **Any change invalidates the result.** Changing the page size or touching
    the list clears the download and re-arms the button: downloading a file that
    does not match the preview is the worst failure this page can produce.
17. **Nothing is extracted into a Package.** The new Tool writes its own pure
    core and its own thumbnail hook; the second consumer is a signal that a
    Package is worth having, and it is its own pull request, made once the
    second shape is known rather than guessed.
18. **The gate parses the download with a library the site does not ship** — the
    PDF library goes in as a dev dependency, so production bytes stay ours and
    the gate checks us against a second implementation.
19. **The vendored toggle group's radio roles were enough for a single choice.**
    It renders `role="radiogroup"` with `role="radio"` items carrying
    `aria-checked`; the gate asserts that the arrow keys change the choice and
    the checked state. The hand-rolled radiogroup was the fallback if
    pressed-state wording did not read as one choice, and it was not needed. A
    real screen reader remains a manual checklist item, not an open design
    question.
20. **The pinned-row claim's injected style is written, not deferred.** The
    falsification run injects `position: static` on `[data-slot="pdf-result"]`
    at 390×900, and the claim has been watched go red.
21. **The cover arrived after the Tool did.** The spec's out-of-scope list said
    no cover shipped and none was invented; on 2026-11-14 the owner supplied an
    illustration of the site's mark character, cropped here to 4:3 at 1440×1080.
    It joins the recorded exception class: it keeps its own colour, is not
    desaturated, and is not re-licensed by the repository
    (`apps/web/docs/design/assets.md`).

## Open branches

- **The 40 M pixel number** is reasoned, not measured. It becomes a real number
  the first time someone feeds a 40 MP image through the page on a phone.
- **The iOS canvas area ceiling** (roughly 16.7 M pixels) is a known risk
  recorded in the Tool's own rules, not defended by a cap, because capping to it
  would refuse images that desktop handles fine. If a mobile blank page shows
  up, this is the first suspect.

## Rejected branches, and why

- **The full settings panel from the product document** (size + orientation +
  margin + fit/fill). It is the shape the site's one tool-scoped ADR on output
  surfaces already got away from, and only one of its four axes answers a
  question the image does not already answer.
- **Fill-the-page as a second layout.** Cropping pixels is destructive and
  invisible in the result; a visitor whose photo lost an edge would not know
  why.
- **A4 as one of four paper sizes including A3.** A3 nearly doubles the pixel
  need per page for a use this site has no evidence of; it returns when someone
  asks.
- **Imposition / several images per page.** A different capability; it would
  muddy the three words ordering already has to keep apart.
- **Paste from clipboard.** Desktop-only path for a photo tool, deferred with a
  reason rather than dropped silently.
- **A custom filename input.** The cheapest control to add later, and the most
  expensive row to keep on 390px now.
- **`pdf-lib` as a runtime dependency.** Frozen upstream since 2021, 177 KB gzip
  of which most is font metrics never used, a known bundler fault through its
  pako dependency, and it still would not handle EXIF or WebP — leaving us
  owning the two hard parts anyway.
- **The maintained fork of that library.** Same embedders, same two gaps,
  twenty-six megabytes unpacked.
- **`pdfkit`**, the one library that rotates JPEGs by EXIF itself.
  Node-flavoured entry, ten megabytes unpacked, and a streaming API to contort
  around a one-image-per-page document.
- **PNG predictor passthrough** (reusing the PNG's own compressed stream as the
  image stream). Legal per the PDF specification and proven in one open-source
  reader, but the support in the browser's own PDF engine and in the desktop
  viewer on this machine could not be verified; unverified correctness is not
  worth a few hundred kilobytes.
- **A Worker pool**, like the image converter's. The document is one output
  stream, so the work is sequential; parallelising the deflate buys a few
  seconds for a protocol nobody reads.
- **Main-thread generation with a spinner.** Half a minute of frozen page,
  cancel included.
- **Unique accessible names per drag handle** ("page 3 handle"). The instrument
  declares controls by name and would have nothing to declare.
- **A main action whose name changes with state** ("choose images" vs "add
  more"). Whichever name the instrument declared, the other state would fail.
- **A hand-rolled radiogroup for a three-way choice** while the component layer
  already has one that does it.
- **Accepting whatever the browser can decode** (AVIF, the first frame of a
  GIF). It turns "what this site supports" into a fact about the visitor's
  decoder.
- **A sticky-row threshold without a claim.** A threshold nobody runs is not a
  check; the alternative was dropping the pinned row entirely, and the row earns
  its 64 pixels.
- **Reopening the "no output settings" ADR.** It binds one tool and says so;
  this Tool's larger surface is its own decision, recorded in its own rules
  file, not an exception carved into someone else's.

---

# Image assets — which ones are unused, and where a source of record lives (2026-11-14)

## The question

The owner asked for the site's images to be "处理": first delete the ones
nothing uses, then move or create directories so the rest are managed. Stated
that way the tree was assumed to be untidy; the inventory said otherwise. Three
of that day's facts decided the rest:

- **Every tracked image is wired.** `SiteHeader` reads `/brand/makursi.png`; the
  Next icon convention reads `icon1.png`, `icon2.png` and `apple-icon.png` out
  of `src/app`; each of the three `meta.cover` fields names its cover;
  `apps/web/assets/brand/makursi.png` is the master the exports come from.
  Nothing under `public/`, `src/app/` or `assets/brand/` is dead.
- **The only unused files were in `assets/inbox/`, which is gitignored**
  (`.gitignore`, "a drop box, only its README is tracked"), so deleting them
  there is irreversible. Measured by SHA-256 and size: `cover-anime.jpg` is
  byte-identical to both `微信图片_20260917102852_91_6.jpg` and the shipped
  `public/tools/image-converter/cover.jpg` (`415c740f78a4…`);
  `cover-anime-warm.jpg` is the 660×495 desaturated variant the design rules
  rejected; `cover-from-tool.jpg` is a 2640×1980 screenshot of the Image
  Converter page, never wired, and superseded by that Tool's illustration cover.
- **One inbox file is the only copy of something shipped.** `image-to-pdf.webp`
  (1920×1080) is the source the 1440×1080 cover was cropped from; the export
  cannot be un-cropped.

## Settled branches

1. **"Unused" means no wiring anywhere _and_ not the source of record for
   something wired.** Under that definition the deletion set is three files, all
   inside the drop box. `.next/cache/images/` is build output, not an asset.
2. **The three are deleted**: the byte-identical copy, the rejected tonal
   variant, and the unused screenshot. `cover-from-tool.jpg` is the only
   judgement call; it is unused and the Tool it depicts already has a cover, and
   the drop box is not an archive.
3. **Sources of record enter git**, at
   `apps/web/assets/tools/<slug>/cover.<ext>`. The two are
   `image-converter/cover.jpg` (byte-identical to the export — the cover was
   never re-encoded) and `image-to-pdf/cover.webp` (the export is the 4:3 crop
   of it).
4. **Order is data safety, not style**: commit the sources before deleting
   anything. Deletions of gitignored files leave no diff, which is exactly why a
   deletion must never be the step that makes something unrecoverable.
5. **`assets/` mirrors `public/` by the ownership rule.**
   `assets/brand/makursi.png` ↔ `public/brand/makursi.png` already held;
   `assets/tools/<slug>/` completes the shape. The master does not move, so no
   citation changes.
6. **A source is named after its export, keeping its own extension**:
   `cover.webp` beside `cover.jpg` says "converted", and two identical names say
   "not". The WeChat timestamp filename is gone; provenance is a row in
   `apps/web/docs/design/assets.md`.
7. **`assets/inbox/` stays the drop box** and stays gitignored, emptied to its
   README once the sources moved. It is a staging area; it was never the record.
8. **`ToolMeta.cover` stays a `public/` path string.** The ownership rule does
   not reach the covers yet.
9. **The icons stay in `src/app`.** The file convention is Next's interface;
   `icon2.png`'s byte-identical twin in `public/brand/` is the doubled export it
   requires.
10. **Two assertions are added**, in
    `apps/web/src/lib/__tests__/public-assets.test.ts`: every file under
    `public/` appears as a URL somewhere the App is described, and every
    declared `cover` resolves to a file that exists (until now only the path's
    _shape_ was checked, so a typo would render an empty frame and pass).
11. **Documentation counts as a reference.** `assets.md`'s table is where these
    files are registered; the assertion's job is to catch the file nothing
    mentions at all.
12. **No ADR and no spec issue.** The change touches no contract and adds no new
    decision worth re-litigating; the two commits are a cleanup plus its check.

## Open branches

- **`cover-generator` has no source of record.** Its shipped cover is a
  1920×1080 16:9 frame whose 4:3 1320×990 replacement is still described as
  better in `meta.ts`; nothing was ever kept on disk. If that source arrives it
  lands at `assets/tools/cover-generator/cover.<ext>`.
- **How far the "referenced" assertion reaches** — today `public/`, later
  possibly `src/app`'s icons and a growing `assets/`.
- **Whether the image-to-pdf cover should be re-cropped** from the committed
  source. Nothing asks for it yet.

## Rejected branches, and why

- **Deleting the inbox wholesale, sources included.** It is the one place a
  deletion cannot be undone; the site would lose the only 1920×1080 copy of a
  cover in use.
- **Moving covers into `src/tools/<slug>/` as static imports.** It would make
  the ownership rule cover artwork too, but it changes `ToolMeta.cover`'s type
  and the registry test's contract for a prettier path — an ADR-level change,
  and its own pull request.
- **Dropping the Next icon convention for `metadata.icons`** so every image
  lives in one tree. Hand-written `sizes`/`rel` against the convention's
  automatic `<head>`, bought for tidiness.
- **`assets/sources/<slug>.<ext>`, flat.** Fewer directories, but the source
  stops corresponding to its export by position; the mirror costs one level and
  answers "does this have a source?" in one hop.
- **Keeping the original filenames** (`微信图片_20260917102852_91_6.jpg`). The
  name would record where a file came from and nothing about what it is.
- **Scanning only `src/` for references** and treating docs as non-references.
  `assets.md` is the register; a file mentioned nowhere at all is the orphan
  worth failing on.
- **A generated manifest** listing each asset and its wiring. A second place to
  update, and one that goes stale silently.

---

# Rich Text Editor — does the toolbox gain a writing Tool, and in what shape (2026-11-27)

## The question

The owner wants a new Tool whose product document
(`nuxt-editor-product-spec-simplified.md`, outside the repo) describes a modular
rich-text editor written against the Nuxt Editor Template, with no AI features.
This site is Next.js + React, has no server, no accounts and a CSP that forbids
any request after load, so the document's host responsibilities (identity,
permissions, persistence, image storage) have no host here. The tree settled the
same day over four rounds. Its spec is #205; the slices it produced are
#206–#212.

## Settled branches

1. **It is a Tool, bounded like one.** One local draft at a time, no document
   list, no accounts, no host API; the draft lives in this browser and the
   deliverable is an exported file. The editor is a self-contained component by
   design (props in, events out), but it is not extracted to a package: the page
   is the only consumer.
2. **React + TipTap in this repo.** The product document's Nuxt 4 / Vue 3 / Nuxt
   UI table describes the reference product, not this site. The site's own layer
   carries the UI; TipTap carries the document model.
3. **The slug is `rich-text-editor`, the title 「富文本编辑器」.** The reference
   product's name is not usable: it names its framework.
4. **V1 is the writing core**, plus links, autosave and import/export. Images,
   tables, the emoji picker and the block drag menu are V1.1; Mention is never
   built, because the product document's own clause drops it when no host
   supplies data.
5. **The page keeps the shared Tool shell**, and the editor adds one pinned
   toolbar row: undo/redo, a block-type menu, the inline marks, the lists, the
   insert actions, and at the right end the save status and a file menu. The
   document title is the canvas's first line; there is no second title input.
6. **ProseMirror JSON is the canonical document.** Markdown and HTML are derived
   on export and parsed back on import; the draft is private to the editor and
   need not be portable.
7. **The draft lives in IndexedDB**, one record under one key. Save is debounced
   800ms and flushed when the page becomes hidden; the states
   are 未保存, 保存中, 已保存到本机 and 保存失败 with a retry, and the product
   document's 正在编辑 is a resting state rather than a status.
8. **Restore is silent**; 清空 sits in the file menu.
9. **Markdown export is GFM**, with underline written as inline HTML (the one
   construct GFM has no form for), task lists as `- [ ]`, and fenced code
   carrying its language. HTML export is a complete document with an embedded
   stylesheet.
10. **The filename is derived, never asked for**: the sanitised title plus
    today's date, falling back to `文档-YYYY-MM-DD`. The title part is capped at
    **40 characters** — a settled number from the session, not a value the
    implementation was left to choose: long enough for a real title, short
    enough that the name stays one a filesystem accepts. The cap is on the
    title, so the date and the extension are never the part that gets cut.
11. **Import replaces the draft after a confirmation** when the draft is not
    empty; pasted HTML goes through the editor's own sanitising paste.
12. **One command table feeds both the toolbar and the slash menu**, so the two
    cannot disagree.
13. **The component's surface is `initialContent` and `onChange` only.** The
    product document's ten host configuration items wait for a real host; the
    repo's rule against fields for later applies.
14. **The TipTap tree is the one dependency expansion**, at V1's minimum, with
    literal versions rather than the catalog.
15. **No document size limit.** The browser's quota is the only boundary, and
    its refusal is the failure state.
16. **No new test seam.** The pure core carries the logic in Vitest, the page
    carries behaviour in the gate, and the instruments carry the two drawing
    claims.

## Open branches

- **The instruments' reach into the file menu.** Its items exist only while the
  menu is open; the hit-area instrument may need a small hook beside `convert`,
  or the menu items stay the gate's. The ticket that lands the menu decides.
- **The 720px reading measure** is a design number chosen from the product
  document's "suitable for long-form reading", not measured against this site's
  960px column yet.
- **The TipTap extension set** is V1's minimum; V1.1's images and tables will
  add extensions, and that is when the dependency list is revisited.

## Rejected branches, and why

- **A separate Nuxt app (or a second deployable).** ADR-0001 settles one site;
  the product document's stack is a fact about its reference product.
- **The full PRD V1.0 in one slice.** Images have no upload service here, tables
  need their own insert and row/column surfaces, and an emoji picker needs a
  self-hosted dataset. Each is its own decision, not a checkbox.
- **Mention.** No host supplies the data, and the product document says not to
  enable it without one.
- **localStorage for the draft.** It makes 保存中 a lie and cannot hold V1.1's
  images.
- **HTML or Markdown as the canonical document.** HTML makes every load a
  re-parse of user HTML; Markdown cannot express underline or task state.
- **A full top operation bar** (title, save, undo/redo, import/export, more)
  above the toolbar. On 390px it is two or three rows of chrome over the writing
  surface.
- **A second title input** beside the canvas. The title is content; one place to
  type it means one answer to "what is the exported title".
- **A host configuration object now.** It would be an API for a consumer that
  does not exist.
- **Extracting the editor to a package now.** The second-consumer threshold is
  the repo's rule, and the page is the first consumer.
- **A document size cap.** A number picked without evidence would refuse
  ordinary long documents; the quota refusal is the real boundary.

---

# Rich Text Editor V2 — images and tables (2026-11-27)

## The question

V1 landed (#205, slices #206–#212, merged to main), and #214 lists what the
product document still lacks. The owner asked for V2. Three rounds settled the
scope and the mechanics: images and tables are this slice, Emoji is cut, and the
block menu waits for V3.

## Settled branches

1. **V2 is images and tables.** They share one acceptance line ("the document
   can hold something that is not text"), and both change the two writers and
   the two parsers, so splitting them would edit the same code twice.
2. **Emoji is cut** (owner decision, 2026-11-27). The OS/IME emoji panel already
   inserts characters into the document; an in-app dataset and picker buys only
   "searchable", and the dataset must be self-hosted.
3. **The block menu is V3**, and then only the handle and moving, not "block
   settings". The slash menu already converts block types.
4. **An image is a data URL inside the document JSON.** The draft record is the
   image store: one truth, synchronous export, undo/redo works, and 清空 deletes
   one record. The cost is that every debounced save clones the bytes again,
   which the limits in 5 bound.
5. **Admission is a rule set, not a progress bar.** JPEG/PNG/WebP up to 5 MB
   each, GIF up to 2 MB (the owner's addition), at most 10 images and 40 MB
   total per document; the type is sniffed, the size is read before the file,
   and four refusals live in the pure copy layer.
6. **Tables are `@tiptap/extension-table` plus two UI surfaces**: a grid picker
   (1–10 × 1–10) in the insert group, and, while the caret is inside a table,
   the same trigger becomes a 表格 menu with add row above/below, add column
   before/after, delete row, delete column, delete table. No merged cells, no
   formulas, no column widths, no cell styling.
7. **Images arrive three ways** — the insert-group button (a file input), drag
   onto the canvas, paste from the clipboard — and all three go through the same
   admission. Selecting an image shows 替换 / 替代文本 / 删除 and width presets
   25/50/75/100 %.
8. **No free drag-to-resize.** Pointer math plus a touch fallback is the control
   class this repo's instrument has already caught shrinking below its hit area;
   presets are the accessible, testable equivalent.
9. **Export inlines.** Markdown writes `![alt](data:…)` and GFM pipe tables with
   the first row as the header; HTML writes `<img src="data:…">` and `<table>`.
   Dropping images from Markdown was rejected: it is silent loss, and "some
   renderers strip data URIs" is the renderer's call.
10. **Import accepts data: images only.** GFM pipe tables and HTML tables are
    learned; a remote image is dropped and its alt text remains as text, because
    the CSP cannot draw it and a broken image is not content.
11. **The draft record keeps `version: 1`.** The record's shape does not change;
    only the node types inside the JSON grow, and that is the TipTap schema's
    concern. A bump is for a shape change — a new field, or JSON plus blobs —
    which 4 removed.
12. **Two new packages, no new seam.** `@tiptap/extension-image` and
    `@tiptap/extension-table` at 3.35; the pure core carries admission, both
    writers and both parsers, the gate carries behaviour, the instruments carry
    hit areas and anchors.

## Open branches

- The grid picker's exact interaction (hover to size vs click each cell), and
  where the table menu anchors.
- Where the refusal sentence is shown on the page (an inline line under the
  toolbar vs beside the canvas), and whether it needs a dismiss.
- The image and table fixtures in the gate: images built in a separate page (the
  Gotchas rule), and a fixture that really exceeds a limit for each refusal.
- Whether the image panel needs "open in a new tab" for inspecting a large
  image.

## Rejected branches, and why

- **Blob in IndexedDB plus an id on the node.** It buys write performance with
  an ownership problem: deleted or replaced images leave orphan blobs, and a GC
  that could collect one an undo resurrects is exactly the state this Tool
  refuses elsewhere.
- **Image-by-URL only.** The CSP's `img-src 'self'` blocks every off-origin
  image, so a URL can only be a data URL anyway.
- **An in-app Emoji picker.** The OS/IME panel covers insertion; the dataset
  would be a self-hosted megabyte for a capability the platform already has.
- **Free drag-to-resize.** See 8.
- **Dropping images from the Markdown export.** Silent loss; the PRD asks for
  format fidelity with a documented degradation, not deletion.
- **Bumping the draft version for new node types.** The record's shape is
  unchanged; the version guards the record, not the schema.
- **Accepting remote images on import.** They cannot render, and keeping them is
  keeping a broken image.
- **Merged cells, formulas, column widths.** The product document's own "basic
  tables only".
- **A second store, a second record type, or a documents list.** One draft
  remains the model.

---

# Asset processing — should cover work be scripted, and how is the frame proven (2026-11-28)

## The question

The Rich Text Editor's cover was cropped with a one-off PowerShell + GDI+
command whose crop box was computed by hand, on one platform, and then lost; the
rules that make a cover a cover were prose, and no check could tell a correct
cover from a 100×100 thumbnail. The owner asked for the processing to become a
reusable script and for the workflow to absorb it. One round of five questions
settled the shape. The spec is #222; the slices are #223 and #224.

## Settled branches

1. **A repository-level Python + Pillow script, invoked bare**
   (`python scripts/assets.py`); no package-manifest entry, no `pnpm` wrapper,
   no CI job.
2. **The `cover` contract**: slug, input, ratio (default 4:3), width (default
   1440, never upscaling), quality (default 88), a dry run, and a move flag.
3. **Geometry**: EXIF orientation applied, alpha flattened onto white, the
   largest centred box, refused if that box is under 1320×990.
4. **Two files**: the source of record at the mirror path, the served cover in
   `public/`; copy by default, `--move` consumes the drop box so the inbox has
   an executor.
5. **The rule lives in the assets register; the Tool contract's cover row names
   the command**; the agent instructions get no third copy, because the routing
   table already points at the register.
6. **The frame is a test**: every declared cover, cropped to a centred 4:3 box,
   is at least 1320×990, read from the file's own header by a hand-written
   JPEG/PNG/WebP reader. The claim is "covers the box", not "is 4:3", so the
   16:9 Cover Generator cover — a recorded choice the card crops — passes.
7. **Icons are not scripted yet.** The rule is "asset transformations are
   scripted, one subcommand per operation"; `icons` waits for a brand change.

## Open branches

- Whether the 16:9 Cover Generator cover should eventually be recropped to 4:3
  rather than cropped by the card.
- The `icons` subcommand's shape, once a brand change makes it real.
- Whether the script should ever gain a "rebuild every cover and compare" mode.

## Rejected branches, and why

- **A `pnpm` wrapper.** A second invocation surface for a local command that
  never runs in CI.
- **A Python test runner.** A second test seam for one command; the Node
  assertion reads what the command produced.
- **Hand-computed crop boxes.** The arithmetic error class the script deletes.
- **GDI+ (the previous method).** Windows-only, and no EXIF handling.
- **`sharp` or `image-size` as a dependency.** The script already has Pillow,
  and the reader is 80 lines of header parsing.
- **An `icons` subcommand now.** An API for a brand change that has not
  happened.

---

# Rich Text Editor V3 — the block menu, highlight and alignment (2026-11-28)

## The question

V2 landed (#215, PR #221), and #214's checklist still lists three unbuilt items:
the block-level operation menu (§4.4), text colour or highlight (§4.2 and §4.5,
both marked optional in the document), and alignment (§4.2, which the document
itself defers to a later version). The owner asked to continue with the
checklist. One round of six questions settled the shape; the spec is #228, the
slices are #229 (block handle, block menu, drag) and #230 (highlight,
alignment).

## Settled branches

1. **Two slices, not one.** A is the block handle, its menu and drag-to-reorder;
   B is highlight and alignment. They touch the same two files (`toolbar.tsx`,
   `core/commands.ts`) but in different regions, and each is a complete path
   through the layers on its own.
2. **The block menu is a handle with four abilities.**
   上移, 下移, 删除 and 转换为 — the last rendering the command table's existing
   `block` group rather than a second list of block types. The two PRD
   directions left out are deliberate: 添加新内容块 is what Enter already does,
   and 块设置 has nothing to set, because an image's width and alt text are its
   own panel's.
3. **Free drag-to-reorder — the owner's choice, asked directly.** The question
   offered up/down-only (which is what the repo's "presets instead of free
   resize" precedent would suggest) and the owner took the drag. The
   menu's 上移/下移 stay as the keyboard path rather than as an alternative to
   the gesture.
4. **The drag is ours.** A pointer drag on the handle with a 4px click/drag
   threshold, a pure drop-boundary function over the blocks' vertical midpoints,
   and one transaction so one 撤销 undoes the move. No new package in slice A.
5. **The handle is one element, always in the DOM, never over text.** It sits in
   the page gutter beside the canvas when the gutter holds it (52px: the control
   plus 8px of clearance, reached at an 856px viewport), and inside a 52px left
   inset of the canvas below that — the text measure narrows rather than the
   handle covering a glyph. One pure placement function, two homes; on 390px the
   reserved strip does not shrink the handle into a 36px control.
6. **The block operations are a second executor map**, keyed by their own union
   and living in a pure module — the shape the table's seven operations already
   established — not rows of the command table, because they act on the block
   the handle names.
7. **Highlight is one mark, not a colour.** The mark means _highlighted_; the
   fill is a site token per scheme, so the document carries no colour, both
   exports cannot disagree about one, and Markdown's `<mark>` needs no
   attribute. A palette would have made the colour a document value and turned
   Markdown into a second, lossier degradation.
8. **Alignment is an attribute of paragraphs and headings 1–3**, left being its
   absence, chosen from one toolbar trigger that shows the value in force. Three
   44px buttons were rejected: the toolbar is already at its column's width, and
   a secondary formatting action does not get 132px of it.
9. **Markdown writes `<mark>`; Markdown drops alignment.** `<mark>` is
   underline's sibling, not a new precedent — the writer already owns exactly
   one inline-HTML construct for a mark GFM cannot express. Alignment is dropped
   the way the image width is dropped: a degradation of the format, recorded,
   with the words intact. The HTML export carries both, and both parsers learn
   both.
10. **Two new packages**, `@tiptap/extension-highlight` and
    `@tiptap/extension-text-align`, at the tree's 3.35 line.
11. **The highlight fill is a measured pair**, declared in the token module and
    walked by the token test in both schemes, so an unmeasured colour fails a
    test instead of shipping.
12. **No new test seam.** The pure core carries the writers, the parsers, the
    block arithmetic, the copy and the tokens; the gesture, the menu and the
    presses are the gate; the handle's geometry is the hit-area instrument.
13. **The selection toolbar scrolls at 360 and 375px — an amendment, not
    something the spec asked for.** The sixth mark made the row six marks plus
    the link: 375px of 44px controls, and the rule that the row stays inside the
    viewport with 8px on either side wants 391px, which neither 360 nor 375 can
    give. The row was not shrunk (44px is the site's floor), not wrapped (it
    would cover the words), and not allowed past the viewport's edge (that is
    the claim `selection-toolbar-clearance` reads). Instead its box is capped at
    `calc(100vw - 16px)` and scrolls sideways, the gesture the toolbar's middle
    already has. Measured in both widths on the #230 build: at 360px the box is
    `8..352`, at 390px `8..382`. A phone with the sixth control is therefore a
    row that scrolls, which is a layout decision this slice made; nothing in
    #228 or #230 asked for it. **This answers the open question the slice
    started with** — whether 高亮 belongs in the selection toolbar at 390px — in
    favour of keeping it there and giving the row the scroll container the
    toolbar's middle already had.

## Open branches

- Whether the handle should also appear on a block that a touch user has tapped,
  or whether the caret-block rule is enough on a phone. The spec takes the
  caret-block rule; a real device check may ask for more.
- Whether the drag should gain auto-scroll once long documents are real in this
  Tool; the slice deliberately stops at the blocks on screen.
- How the handle behaves on a table row or a code block — the block it names is
  the top-level node, which is the answer the slice assumes and the gate does
  not yet probe.
- **The "current value" popover is written three times**
  — 块类型 (正文 / 标题 1–3), 对齐 (左 / 居中 / 右) and the block menu's four
  block-type rows. They share a shape rather than a module: a trigger whose
  accessible name carries the value in force, rows from `commandsInGroup`, and
  `aria-current` on the one in force. Deferred rather than done in the review
  pass: the three read different groups and different state (the caret's block,
  the caret's alignment, the block the handle names), so a shared component
  needs an owner and an API decided first — and a review pass that also
  restructures three surfaces would be one change with two reasons, which is how
  a fix list stops being reviewable.
- **`block-handle.tsx` is one 670-line component** carrying placement, hover,
  the menu, the drag and the drag's decoration. `hooks/use-viewport-reposition`
  is the shape a gesture hook would take — a small module with one job and its
  own tests — and the drag is the piece that would move first. Deferred for the
  same reason, plus a sharper one: the drag's behaviour is held by the gate and
  its geometry by the instrument, so a cut made before those seams are re-read
  is a refactor nobody could prove. It is recorded here so the size is a known
  branch rather than an accident of the slice. **Closed by #238**: the drag
  moved to `hooks/use-block-drag/use-block-drag.ts` (325 non-empty lines) and
  the component came down to 992, and the three "current value" popovers above
  became one `value-menu` component in the same version; the remaining size is
  placement, hover and the menu, which is what the component is.

## Rejected branches, and why

- **`@tiptap/extension-drag-handle` plus its React binding.** The obvious buy,
  and its required peers would pull `@tiptap/extension-node-range` and the
  collaboration pair (`@tiptap/extension-collaboration`, `@tiptap/y-tiptap`)
  into an editor with no collaboration. The layer it replaces is a rectangle and
  some arithmetic.
- **Up/down only, with no drag.** The owner chose the gesture; it is recorded
  here so a later session does not re-open it as an oversight.
- **Auto-scroll during the drag.** A control class of its own — edge cases,
  timers, and a second way to move a block.
- **Three alignment buttons in the toolbar.** 132px of a bar that is already
  full, for a state the popover already shows.
- **A multi-colour highlight, or text colour.** The product document offers
  "colour _or_ highlight"; one mark is the complete version of the feature, and
  a colour stored in the document is a second degradation in Markdown and a
  palette to measure twice.
- **A block settings panel.** Nothing on a paragraph or a heading is
  configurable; an image's settings live in the panel that already exists.
- **Adding a block from the menu.** Enter at the end of a block is the same
  action with no menu.
- **Folding slice B's alignment into the existing `block` command group.** It
  would have put 左/居中/右 into the 块类型 popover and into the slash menu,
  which the group's own predicate decides.

---

# Rich Text Editor V4 — what the template does not decide, and what the document still cannot reach (2026-11-29)

## The question

The owner asked for a status check against `nuxt-ui-templates/editor` — the
reference template this Tool was written against — and for the gap to be
grilled. The question the session actually had to answer was narrower than it
looked: **what does "unfinished" mean when the thing being compared to is a
different product?**

The template is a Nuxt UI showcase: a Nuxt server, a Vercel AI Gateway key, a
blob store, a PartyKit room, a single page whose document is a `ref` when no
room is set. This site has no server (ADR-0001), no accounts, and a CSP that
forbids any request after load (ADR-0005). Four of the template's eleven README
features therefore cannot exist here at all, and its Mention menu means three
hard-coded GitHub users whose avatars are fetched from
`avatars.githubusercontent.com` — an origin this site cannot draw. Its own
README overstates it too: the "Fixed Toolbars — common actions" row ships undo,
redo and one insert.

The tree settled over three rounds. The spec is #233; the slices are #234–#237;
two issues sit beside it (#238, #239). The V1.0 ledger (#214) is corrected in
the same session.

## Settled branches

1. **The template is a menu, not a completion bar.** The completion bar stays
   the product document's V1.0 list (#214) plus this Tool's own recorded
   branches. The template is useful for one question only: is there a capability
   that is neither built here nor written down as rejected? Under that question
   the gap was three items, not seven — and one of the four "impossible" ones is
   not impossible, merely rejected (see 9).
2. **Internal debt counts as unfinished, and lands in its own issue.** The
   design notes' open branches mix three things that had been read as one:
   branches that are **decided but unbuilt** (debt), branches that are **not
   decided** (product questions), and claims that are **decided but unproven**
   (the gate's gaps). Only the first is debt; #238 takes four rows of it, one
   pull request each, never folded into a feature slice.
3. **Name every heading level; do not normalise the schema.** `Heading`'s
   `levels` option is not a validator: it decides which tags `parseHTML` accepts
   and what `renderHTML` emits, and a level outside it is rendered as
   `levels[0]` — `<h1>`. A JSON path (a hand-edited draft, the Markdown reader's
   own output) never passes through `parseHTML` at all. Restricting to 1–3 would
   paint an H4 as an H1, a worse failure than the unnamed H4 that #232 is about,
   and the fix would have to be written in three entry points. Three rows in the
   command table name the levels instead.
4. **Alignment's scope follows the names.** The constant goes from headings 1–3
   to 1–6, and `rules.md`'s "the only degradation" paragraph — an aligned H4
   painted on the canvas and unwritten in the file — goes with it. This was the
   one place where a value lived on the canvas and not in the export, which is
   the class the Tool keeps out of its format rules.
5. **The code block's `language` gets one field, not a list.** Both writers and
   both readers already carry it; only a surface was missing. GFM's fence info
   string is free text, so a fixed list would be a second vocabulary maintained
   against nothing. No highlighting.
6. **Syntax highlighting is not built.** It was the only template capability
   that was missing, visible and feasible without a network. Two reasons it
   stays out: the canvas would need a highlighter the site does not ship, and
   putting token markup in the HTML export would be the third recorded
   degradation — after the image's width and a block's alignment — and a
   self-defeating one, because our own sanitiser strips the spans on the way
   back in.
7. **All six template actions hang on the block handle.**
   复制块, 拷贝文字, 清除格式, `+`, 下载图片, 清空表格内容. The recommendation
   was to take only 清除格式 and reject the rest on the rule the repo already
   used for emoji — "the platform already does it". The owner took all six, and
   the argument that makes them defensible is the one that also keeps the emoji
   precedent: **a phone has no right-click and no Ctrl**, and the handle already
   names the block, so these are one press from a pointer the visitor has
   already placed. Emoji was an input method inserting at the caret with no
   pointer work to save; these are actions on a block already pointed at.
8. **转换为 is a submenu, and its rows are one more predicate over the same
   command table.** Twelve rows cannot be a flat tail of a menu that already
   carries actions, and a menu taller than a 390px viewport is unusable. The set
   is the template's kinds at this Tool's levels — 正文, 标题 1–6, three
   lists, 引用, 代码块 — because stopping at level 4 would reintroduce #232 one
   level down. This also decided the shape 7 left open: the six actions are the
   handle's, but the image's and the table's own surfaces keep every control
   they have. **The count is twelve, not thirteen**: this note, the spec and
   #235 all said thirteen while listing twelve rows, and #235's implementer
   delivered the twelve it could name, which is why the correction is recorded
   here rather than quietly dropped.
9. **Mention is dropped, not deferred.** The recorded reason — "no host supplies
   the data" — was proved false by the template, which satisfies the same clause
   with three hard-coded names. The reason that survives is a product fact: the
   site has no accounts, so there is nobody to mention. A static list built to
   give the button something to point at would be a demonstration wearing a
   capability's label.
10. **Text colour stays rejected.** The comparison produced no new argument; one
    mark with one token per scheme remains the complete version, and #214 now
    records the rejection instead of calling it unplanned.
11. **Four slices, sequenced by the file each one owns.** The command table
    (#234) before the conversion predicate that edits it (#235) before the menu
    that grows rows (#236) before the row a code block adds (#237). The repo's
    rule is one owner per file per round, and the menu is one file: it lands
    three times, in three rounds.
12. **`+` opens the menu `/` opens, and its fallback is written into the
    slice.** If the suggestion plugin cannot be opened at a position, the slice
    inserts an empty paragraph above the block and opens the menu there — stated
    in the ticket so the answer is not left to whoever hits it.

## Open branches

All five were answered by the slices that followed, and the answers are kept
here beside the questions so the next session does not reopen them:

- **Whether the suggestion plugin can be opened at a position at all.** — **Not
  needed.** Slice 3 renders the same `SlashMenu` component in a page-owned
  popover instead of opening the suggestion, and inserts above the block only
  when a row is applied, so Escape or an outside press leaves no `/` and no
  empty paragraph. That is a deviation from the spec's literal "the same code
  path typing `/` takes", and it was chosen because the spec's own fallback
  (insert an empty paragraph, then open the menu there) would have written to
  the document on dismissal. One residue is recorded rather than fixed:
  choosing 图片 and then cancelling the picker leaves the paragraph the image
  needed as its home, which is #242. Recorded in `rules.md`.
- **The rail's look once `+` sits above the handle.** — **It still reads as this
  block's controls.** The handle keeps the block's own top line, `在上方插入`
  sits directly above it, same 44px square and surface, 4px apart. A horizontal
  pair was rejected because it would move the 856px crossing. `rules.md` records
  it; the instrument reads the pair against the block at five widths, and the
  source falsification still turns it red.
- **Where a clipboard refusal is painted.** — **On the existing refusal line**,
  the one an image refusal already uses. `RichTextEditor` now holds a sentence
  rather than an image rule id, and clears the clipboard sentence only when it
  is the one showing.
- **What the handle names on a nested list item.** — **The whole top-level list,
  not the item.** #239 turned the assumption into a claim by hovering the handle
  over a list with the caret two levels deep: 删除 removes the nested item and
  its top-level sibling together, and one 撤销 restores both. The answer is now
  a sentence in `rules.md`, and the probe was watched red by breaking the
  position comparison in `blockPositionAt`.
- **Whether the submenu needs its own close rule.** — **Yes, and it has one
  exit: back into the parent.** Escape or ArrowLeft closes 转换为 and returns
  the focus to its row while 块操作 stays open; the second Escape is the root's
  own close. `rules.md` records it beside the root's three-way rule.

**What the two-axis review changed after the slices landed** (recorded because
the review found one real standards breach and several claims that the code did
not support):

- The gate had taken over a geometry claim — it read
  `documentElement.scrollWidth - clientWidth` — which the tier rule gives to the
  instrument. The reading moved into `touch-targets`' `horizontal-overflow`,
  which now also opens 块操作 and 转换为 before measuring, and `rules.md` says
  one thing about who owns page width.
- `languageCommitted` was a write-only ref that `rules.md` called load-bearing;
  it was deleted and the real close mechanism named.
- `code-language.ts` claimed one rule while both writers normalised differently
  (`c sharp` → `csharp` in HTML, `c` in Markdown). The canonical value is now
  the first whitespace token, and the class-name filter moved into the same
  module — the claim became true instead of being softened.
- The instrument identified its block by "nearest top", which the rail's own
  clamp could defeat; it now puts the caret in the block and climbs from the DOM
  selection, with the old rule kept only as a no-selection fallback.

## Rejected branches, and why

- **Parity with the template as the completion bar.** Its README mixes
  capabilities that need a server, app-level surfaces, and one claim its own
  code contradicts. Four of the eleven cannot exist on this site without
  reopening ADR-0001 and ADR-0005, and three of those are already recorded as
  cut.
- **Opening the "AI, collaboration, upload, accounts" branch.** Each is a
  server, an identity or an outbound request; none is a gap this repository can
  decide quietly.
- **Restricting `Heading.levels` to 1–3.** It renders an out-of-range level as
  `<h1>`, and the JSON paths never parse. Recorded with its evidence so the next
  session does not "simplify" it back.
- **An import-time normalisation of H4–H6 instead.** It is lossy in three places
  (typed, imported, hand-edited) and turns a level the author chose into a
  different one silently.
- **The template's literal ten conversions, at four heading levels.** The
  template's own three surfaces disagree about headings (four in its conversion
  menu, three in its slash menu, six in its schema) — the exact defect #232
  describes.
- **The six actions in their own homes** (下载图片 as a fifth control of the
  image panel, 清空表格内容 as an eighth row of 表格操作). Rejected: it is a
  second entrance born at the same moment as the first, and the handle is where
  the visitor already is. The two surfaces keep their controls as a second way
  in.
- **"The platform already does it" as the reason to cut all six.** True on a
  desktop with a keyboard and a mouse, false on a phone — which is the device
  the site measures at five widths.
- **A static mention list.** Three names to @ on a site with no accounts.
- **Syntax highlighting, in the canvas and in the export.** The canvas would
  need a highlighter the site does not ship; the export would carry token markup
  our own sanitiser strips, making the round trip lossy in a way the format
  never asked for.
- **A fixed language list, or a language detector.** A second vocabulary against
  Markdown's free-text fence info string.
- **Folding the debt into V4.** One change, two reasons — the thing the V3
  review passed on and this session keeps out of feature slices.
- **Widening the block menu to a flat tail of twelve rows.** A 390px viewport
  cannot hold it, and a menu that scrolls is a menu that hides.

---

# Rich Text Editor V5 — the row becomes four controls, and the slash menu gains two groups (2026-11-30)

## The question

The owner reported that the row is too long to use: nineteen controls on one
line, a middle that scrolls sideways on a phone, and a row that leaves the
viewport in a long document, so a writer either swipes the bar or scrolls back
to it. The proposal was to pin the row, cut it to undo/redo, insert-image, the
save status and the file menu, and split the slash commands into "style" and
"insert".

The session's real question was narrower: **which of the nineteen controls have
another home, and what does pinning cost?** Three of its answers were facts
about the repository rather than preferences. Alignment had no second home at
all: the slash menu excludes it by predicate, 转换为 excludes it because it
changes an attribute rather than a construct, and its own four key bindings are
deliberately disabled. The slash menu's trigger opens only at depth 1 in a plain
paragraph, so no surface reachable from inside a table cell could ever grow the
seven table operations. And the row's non-stickiness was not an oversight: it
was a recorded rule with its reason written beside it ("a command row that
scrolls away does not cover the words being written").

The tree settled over three rounds the same day. Its spec is #247, and it
produced five tickets (#248–#252): the spec's first slice was split into two
when the slices were sized, because the alignment work and the table work each
fill a context window on their own.

## Settled branches

1. **The row sticks, and the rule that forbade it is answered rather than
   forgotten.** The recorded reason is that a row which scrolls away does not
   cover the words being written; the answer is to pin the row _and_ keep the
   caret's line below it, with a Claim that reads it. The amendment lives beside
   the old sentence.
2. **The row keeps four things**: undo, redo and 插入图片 in the flexing middle,
   the save status and the 文件 trigger at the right end, which stays a
   `shrink-0` sibling outside the middle so the file menu cannot move.
   **Narrowed 2026-12-01 (#255):** the card now hugs its content, so it grows
   with the row until the column caps it and the trigger's _left_ edge moves
   with it — the file menu can move, and does. What the `shrink-0` sibling still
   protects is that 文件 is the row's last control, never pushed out of the
   content box, with its right edge on the row's right content edge; the
   Instrument reads that edge plus the width, height and top the trigger keeps
   from the resting state.
3. **The row stays the card it is**, inside an opaque wrapper painted in the
   page background so nothing shows through the corners. The card's box, anchor
   and 60px height are unchanged, so the pre-hydration placeholder and the
   reading measure stay correct. **Narrowed 2026-12-01 (#255):** the card's
   _width_ is no longer unchanged — it is its content's (324px at rest at all
   five measured widths, against columns of 328 / 343 / 358 / 721 / 928),
   centred in the wrapper and capped at the column. The anchor, the 60px height,
   the wrapper's column width and the reading measure are unchanged, and the
   placeholder was re-cut to the measured width in both branches, so the first
   paint still matches.
4. **The middle scroll region retires with its anchor**, and nothing replaces
   it: a row too wide for 360px widens the page, which the page-overflow Claim
   already reads. The row's own fit is an arithmetical estimate (~308px of the
   ~328px a 360px viewport leaves) to be read on the built page, not trusted.
   **Narrowed 2026-11-30 (#253's review of the branch):** the premise held for
   the resting row and failed for two states the spec did not enumerate
   — 表格 present, and the failure sentence with 重试 — so the region is a plain
   horizontal scroller again, with no anchor and no resurrected claim;
   `apps/web/src/tools/rich-text-editor/rules.md` records why.
5. **The save status keeps all four states**, its minimum width and the
   conditional retry. `已保存到本机` stays 本机: it names IndexedDB on this
   device, which 本地 does not.
6. **The 文件 menu is unchanged**, four rows behind the same
   trigger: 导入 and 清空 have no other home.
7. **The region's name becomes 编辑器工具栏.** A row with no formatting command
   left in it cannot go on being called a format toolbar.
8. **The slash groups are derived from `convertsBlock`** — not from `group`, and
   not from a new field: 转换为 is the twelve rows that replace the line's
   construct, 插入 is the three that put a new node there. The partition needed
   no new axis because that predicate already means exactly what the first group
   says.
9. **The labels are 转换为 and 插入, and the internal names are `convert` and
   `insert`.** The labels live in the Tool's pure copy layer with the menu's
   other sentences.
10. **The menu's rendering rule is one comparison.** The table's order already
    lists the twelve converts before the three inserts, so a heading is drawn
    when `convertsBlock` flips, and the arrow-key index stays one index over one
    flat list.
11. **A pure assertion pins that contiguity**, so a table edit that interleaves
    the two kinds fails in Vitest instead of drawing a second heading in a
    browser.
12. **Alignment moves to the block handle as a second submenu**, reading and
    setting the named block's attribute — not the caret's — with its rows from
    the table's `align` group and `aria-current` on the value in force. That is
    the principle 转换为 already follows.
13. **It uses the card's second column, and the 176px shared popover width
    retires.** After this change that width has no reader on the page.
14. **The value-menu trigger half and the alignment control component are
    deleted**, with the toolbar's block-type state, rather than kept as an API
    for a consumer that does not exist. The row-list primitive and its keyboard
    walk stay.
15. **The 块类型 trigger is removed and no resting surface names the caret's
    block type.** The handle's 转换为 marks it one press away, and a heading's
    size and a list's bullet already name themselves while typing.
16. **表格 keeps its seven-row contextual menu and becomes a control that
    renders only while the caret is inside a table** — same name,
    `aria-haspopup` now unconditional because it has one state, and inside the
    flexing region so nothing at the right end moves. It is absent rather than
    disabled, on the rule against a disabled control with no reason; 重试 is the
    precedent for a control that exists in one state only.
17. **The grid picker is cut.** The slash row keeps the documented 3 × 3
    default, and the 10 × 10 choice is recorded as a degradation rather than
    kept alive as a surface for one number.
18. **The row sits below the floating layer, and the three floating surfaces
    treat its bottom edge as the usable top of the viewport.** Without that, a
    selection near the top puts the floating toolbar inside the row, an image
    panel can be drawn behind it, and the rail's two buttons can be
    half-covered.
19. **The three clearance Claims gain "below the row"** to their predicates,
    because a predicate that does not mention it would pass while two rows of
    controls overlap.
20. **A new Claim reads the pinning itself**, in the Instrument's tier: the row
    does not move while the page scrolls, it does not narrow the measure, and
    the caret's line is below it.
21. **The caret defence is a scroll padding, verified before it is claimed.**
    Whether this browser honours one for its own caret scrolling is measured on
    the built page first; if it does not, the fallback is the reposition hook
    the fixed surfaces already use (recompute, never animate).
22. **The toolbar-scroll Claim retires with its subject**, along with its
    declaration and its falsification injection: its predicate requires the
    region to overflow, so a four-control row would redden it by construction
    rather than pass.
23. **The shared-popover-width Claim retires for this page**, and the
    Instrument's declared list shrinks to eight names — the shell's two, the
    row's four, the handle's two. The fourteen that moved behind menus are not
    declared, because the list's meaning is "present when the page loads".
24. **The Instrument gains state-reaching hooks, not seams**: one types the
    trigger to open the slash menu and measures its rows (the file-menu hook is
    both the precedent and the argument — a control behind a menu is still a
    44px control), and one puts the caret inside a table so the conditional
    control and its seven rows can be measured. The existing block hook extends
    to the new submenu.
25. **The Gate keeps one path per behaviour.** A behaviour already asserted on
    another surface loses the duplicate (the marks' pinned half duplicates the
    floating toolbar's), and a behaviour that moved is re-asserted through its
    new surface. The outbound-request Gate keeps its subject by pressing the
    mark through the floating toolbar.
26. **The fingerprint's anchors do not change** — the wrapper adds no box, so a
    move of the row still reads as a move of the row.
27. **No ADR**, and one sentence in the site-level components doc. The decision
    is Tool-scoped, so the routing rule sends it to the Tool's own rule file;
    the sentence exists because the next reader will find a pinned row beside a
    rule that appears to forbid it.
28. **Five tickets, sequenced.** The slash menu's two groups first (#248),
    because it is the one ticket with no behavioural dependency and it shares
    the Gate's spec and the rule file with everything after it; then alignment
    onto the handle (#249); then the table control with the grid picker's
    removal (#250); then the row's shrink with the Gate and Instrument
    migrations (#251); then the stickiness (#252). The alignment ticket precedes
    the shrink because the row must not lose the trigger before the handle has
    it, or `main` spends a merge window with alignment alive in the schema, in
    both exports and in the unit tests but unreachable from the page.

## Open branches

- **Whether this browser honours a scroll padding for its own caret scrolling**
  is measured in the slice that pins the row, not assumed. The fallback is named
  and unused until then. **Measured 2026-11-30 (#252)**: Chrome 158 honours
  `scroll-padding-top` for its own caret scrolling — the same long document and
  caret landed at 0 without the padding and at 80 with `80px` — so the page
  reserves the row's height plus 8px (68px), the fallback was not written, and
  the readings are in `apps/web/docs/design/log.md`.
- **The row's exact width at 360px** is arithmetic until someone reads it on the
  built page at all five widths. If it does not fit, the answer is a shorter
  status sentence or a shorter trigger label, not the scroll region coming back.
  **Read 2026-11-30 (#251)**: 328 / 343 / 358 / 721 / 928 at the five widths,
  310px of content in a 318px inner width at 360. The resting row fits; the two
  states the spec did not enumerate do not, which is the fifth branch below.
- **Whether a phone user notices the conditional 表格 control** — it appears as
  the caret enters a table and vanishes as it leaves. The state-only pattern has
  one precedent (重试) and no real-device evidence for this one.

Three branches the slices produced:

- **Alignment on a paragraph nested inside a list or a quote is unreachable by
  pointer.** The handle names the top-level block, which cannot carry
  `textAlign`, so the 对齐 submenu draws no row there — where the retired
  toolbar trigger, reading the caret's block, could align it. Two ways out: a
  "nearest alignable node inside the named block" rule, or a keyboard path for
  alignment (the extension's four bindings are deliberately off). Recorded in
  the Tool's rules as this move's cost.
- **The slash menu is 726px tall.** Fifteen 44px rows and two headings do not
  fit a short viewport, so no phone shows the whole list at once; the Instrument
  scrolls each row into view to measure it. A max-height with its own scroll, or
  a shorter first group, is the answer if this becomes a real complaint.
  **Closed by #258**: the surface that places the menu caps it at
  `min(22rem, 100dvh - 7rem)` and the menu scrolls its own box, with the
  highlighted row kept in view; the `slash-menu-box` claim reads the box at the
  five widths.
- **The two wide row states are reached by a swipe.** With 表格 present and with
  the failed-save sentence showing, the middle scrolls sideways at 360/375/390.
  No real-device swipe has been verified; it is a manual QA item, not a measured
  Claim.

## Rejected branches, and why

- **「样式」 as the first group's name.** In this repository 样式 already means
  the canvas's CSS, and in Chinese interface language it reads as appearance —
  colour, weight, decoration — while the twelve rows are the block's
  construct. 转换为 is the verb the block menu already uses for the identical
  predicate, and one concept keeps one word.
- **Deriving the groups from `group`.** Routing menu rows by group was rejected
  once already because group membership leaks into every surface that reads it;
  reusing it here would file 引用 and 代码块 under 插入 even though they convert
  the line in place.
- **A new `slashGroup` field, or nested rows in the menu's props.** The first is
  the rejected group routing under a new name; the second turns the arrow-key
  index into a two-part index and changes the props of both entrances to the
  same menu.
- **Keeping the grid picker reachable from the slash row.** It would need an
  anchor at the caret and a second entrance to a surface whose only subject is a
  table size the documented default already answers.
- **Keeping 表格 in the row at rest, as a fifth control or as a disabled one.**
  The first contradicts the brief; the second is the dead end this Tool has a
  rule against.
- **Three alignment buttons in the row, or dropping alignment.** The first is
  what this Tool already rejected as 132px of a full bar; the second would
  delete a capability the schema, both writers, both parsers and their tests
  would go on answering for with no way to reach it.
- **Keeping 块类型 in the row.** The row's purpose is that nothing at rest needs
  a menu, and the handle already says what the block is.
- **A full-bleed bar whose corners appear once it sticks.** A control that
  changes its shape as the page scrolls — and its box is what the fingerprint
  reads.
- **Accepting the caret-under-the-row cost with no Claim.** The old rule was
  about exactly this, so answering it in prose after the fact would leave the
  reversal unguarded.
- **The row above the floating layer.** The handle and the floating toolbar
  would disappear under it as their blocks scroll into the band.
- **Rewriting the toolbar-scroll Claim to tolerate zero travel** instead of
  retiring it. A threshold edited until it cannot fail is the class the
  instruments doc calls out.
- **Renaming `已保存到本机` to `本地`.** 本机 names IndexedDB on this
  device; 本地 also reads as a local file.
- **One pull request.** 3756 lines of Gate, two instruments and three documents
  in one diff is a review carrying several reasons at once, which is the thing
  this repository keeps out of a single change. **Superseded 2026-11-30**: the
  five slices landed as five commits on one integration branch and one pull
  request, because the spec closes through a single merge; the review reads it
  commit by commit, which is what this bullet was protecting.

**What the two-axis review changed** (recorded because it found five standards
breaches, four spec findings and five judgement calls in work whose every check
was already green):

- **Two documents pointed at things that no longer existed.** The Tool's rules
  said the old no-stick reason "stays in the bullet above" after the bullet was
  deleted; the instruments doc still said four menus' rows were the Gate's. Both
  now say what is true.
- **A claim shipped with code and a summary line but no entry in the file that
  owns claims** — the shape of "a threshold nobody reads". It has its reading,
  its predicate and its falsification now, and the exit-code list names it.
- **`Mod-K` had lost its caret path.** The request was consumed by a surface
  that is not in the document while the selection is empty, so the shortcut did
  nothing with a caret — including inside an existing link, whose address the
  field would have prefilled. The row now mounts in a link-only state at the
  caret for that press.
- **Alignment's "reads the named block" was unproven.** No test had the caret in
  one block and the handle on another. It has one now, and the value moved into
  the pure core so it can be asserted there too.
- **The row could draw its children over each other at 360px**, in the two
  states the spec had not enumerated: the conditional 表格 (+54px) and the
  failed-save sentence with 重试 (+134px). Nothing measured it, because the
  overflow stays inside the card and the page-level claim cannot see it. The
  middle is a plain scroller again — the retirement was narrowed, not reversed:
  the resting row still fits without scrolling, and the two wide states are
  reached by a swipe. A reading in the pinning claim now reads both states and
  the file trigger's box.
- **The card had been 62px at narrow widths and 72px at wide ones**, against a
  60px placeholder: 2px of padding arithmetic plus the 10px classic scrollbar
  the always-overflowing region took with it. #251 made it 60 everywhere, which
  fixed a 12px jump on hydration nobody had recorded, and the fingerprint
  baseline had been taken one commit too late to show it. Both are recorded now.
- **Five judgement calls became code changes**: the table rule lives once with a
  pointer from the site-level doc, the block-selection move is extracted, the
  two floating placements share one cascade module, two exports with no reader
  went, and 表格 is written as the conditional control it is.

# The editor's menus against the shadcn registry (2026-12-01)

## The question

The owner asked whether any of the editor's hand-drawn menu surfaces should have
been built from the component layer's registry instead — naming "menu rows",
"groups" and "value menus" — and asked for the judgement to come from the
registry's own guidance rather than from taste.

The tree's real question was narrower than "is custom markup bad": **which
behaviours does a registry component own, and which of these surfaces have
either reimplemented those behaviours correctly or failed to have them at all?**
The three nouns answered differently. Menu rows and groups are a defect on two
surfaces and a correct decision on four; the value menu is a correct decision
whose marker is deliberately not the registry's radio marker. The answer to
"should have used a registry component" is therefore not a list of violations
but four counts: two missing behaviours, two re-drawn recipes, and four
deviations with reasons.

The tree settled over three rounds the same day. Its spec is #259; no ADR (the
routing rule sends a Tool's decision to the Tool, and one sentence is the only
site-level part).

## Settled branches

1. **The standard is behaviour ownership, not markup.** A surface "should have
   used" a registry component when the behaviour the registry owns — open and
   close, focus in and out, Escape, outside press, typeahead, the portal layer,
   the aria wiring — is missing or wrong there. Replacing tags while keeping
   hand-written behaviour is not a conversion; it is the same code with a new
   dependency.
2. **The registry's guidance is the shape default; this repository's records are
   the constraints.** Where they meet, the record wins and the deviation is
   written down with its cost (ADR-0014, ADR-0016, ADR-0018).
3. **Only the official ui primitives count.** Blocks are not primitives.
   `Item`/`ItemGroup` applies only where a row is content rather than a menu
   item, and no surface here qualifies.
4. **The 文件 menu converts.** It is the one surface with no menu behaviour at
   all — no role, no popup attribute, no arrow handling, no focus into the list
   — verified by grep before anything was claimed. Four rows, three groups, and
   a hidden file input that stays outside the menu's portal.
5. **The 表格 menu converts.** It carries the roles but not the behaviour: no
   focus on open, no arrows, and one hand-written flag to suppress the focus
   hand-back after a commit. Flat, because its seven actions have no group to be
   in.
6. **Seven hairlines become the registry's separator**, including the toolbar's
   local component that is named after it and draws a `span`. Decorative by
   default, so no announcement is added where there was none.
7. **The four image width presets become a single-choice group**, matching the
   paper row's existing precedent for the identical "four widths, one chosen"
   shape.
8. **The value rows keep their current-row marker; the registry's radio marker
   is rejected.** 对齐 is a single choice and 转换为 is a verb filtered from the
   command table; the one marker both share is the attribute they have, and the
   visual _is_ that attribute.
9. **Four surfaces stay hand-drawn, with their reasons recorded**: the block
   menu (its submenu is a second column inside one card; its disabled reasons
   sit outside the menu role; its focus walk depends on real disabled buttons),
   the slash menu (mounted outside the page's React tree by the editor's
   suggestion plugin, must never take focus, one flat index over a filtered
   list), the value-menu list (a column inside another surface's card, so no
   menu root can own it), and the selection toolbar (positioned by the site's
   own arithmetic, whose floating-menu alternative was already rejected).
10. **A primitive is installed with its first consumer, not in advance** — the
    site's recorded rule against a generated primitive nobody adopts, already
    applied three times.
11. **The site-level components doc gains one site-wide rule** (a menu row and
    its group belong to the registry menu; two to seven choices belong to the
    single-choice group; every separator belongs to the separator), carrying one
    named exception: a surface whose rows live inside another surface's card,
    outside the page's React tree, or must not take focus is the owning Tool's
    decision, recorded in its rule file.
12. **No new test seam.** The gate keeps the behaviour assertions and the
    hit-area instrument keeps its state hooks; both are re-pointed, neither is
    rebuilt.

## Open branches

None. Every branch this tree opened is settled above or rejected below; the only
deferred work is the four slices in #259, and their shape is an implementation
question the tickets answer, not a design question this tree left silent.

## Rejected branches, and why

- **Converting the block menu to the registry's menu.** Its submenu is a second
  column painted inside the same card — a structure the registry's nested
  submenu cannot produce — and its three disabled rows carry their reasons
  outside the menu role on purpose, because a menu holds only menu items.
- **Converting the slash menu to the registry's command list.** The command
  primitive is vendored and already used elsewhere, which makes this look free;
  but that component is input-driven, while this menu must never take focus, is
  mounted outside React by the editor plugin, and is read by the gate as one
  flat index with a current-row marker.
- **Converting the value list to radio items.** It renders in another surface's
  card, so no menu root owns it; and the radio marker would change the marker,
  the visual and the gate's assertion for a shape that is a verb as often as a
  choice.
- **The single-choice group for the selection toolbar.** The registry's group
  takes focus with a roving tab index, while this row is a plain Tab stop today
  by rule.
- **`Item`/`ItemGroup` as a substitute for menu rows.** A content row and a menu
  item are different roles; the swap deletes the keyboard contract to gain
  markup.
- **Rewriting the vendored command list's own separator** to use the new
  separator component. Editing a generated primitive to swap one of its own
  parts is exactly the hand-editing the generator's ownership forbids.
- **Deleting a gate assertion so a conversion can pass.** A threshold edited
  until it cannot fail is the class the instruments doc names.

---

# Rich Text Editor V6 — the slash menu scrolls, and the rail becomes a horizontal pair (2026-12-01)

## The question

The owner used the built page and reported two things: the `/` command menu has
no scrollbar, and the block menu's and the select handle's buttons are too
large; the two buttons should sit on one horizontal line, as in
`nuxt-ui-templates/editor`.

The two complaints landed on two different kinds of branch, which is what made
the session's real question narrow. **The menu's height was already an open
branch**: V5 wrote "the slash menu is 726px tall … a max-height with its own
scroll, or a shorter first group, is the answer if this becomes a real
complaint". **The horizontal pair was already rejected**: V4 recorded that a
horizontal pair would move the 856px crossing, and V5 restated that both
controls being 44px wide is what keeps the geometry still. So the tree had to
answer two things, not one: what a reversal of that rejection costs, and **who
owns the height of a menu that two surfaces draw**.

The reference project was read at the source, not from memory, because "like the
template" is the kind of claim that is true of a screenshot and false of the
code. Its handle is **two 24×28 buttons in a row, 0px apart, 8px left of the
block**, vertically centred on blocks shorter than 40px, and the whole handle is
`hidden sm:flex` — **below 640px it is not drawn at all**. Its slash menu is
`max-h-96` (384px) over an inner `overflow-y-auto` viewport, 32px rows,
192–240px wide, and its highlighted row scrolls itself into view with
`scrollIntoView({ block: 'nearest' })`. All of it is `@nuxt/ui` v4.13.1
defaults; the template's own contribution is the item lists plus a slot
override.

The tree settled over three rounds the same day. Its spec is **#265**, and the
slices are **#258** (the menu's cap and scroll) and **#266** (the rail's
rotation) — in that order, because they share `rules.md` and the gate's spec,
and the tracker's one-owner-per-file-per-round rule lands a shared file in
sequence rather than in parallel.

## Settled branches

1. **Only the rail's two buttons were "too big".** The block menu's rows are not
   a subject: 44px rows cannot be drawn shorter, because a 40px row loses its
   lower reach to its neighbour's overlay and the Instrument reads 35 — that is
   the injection already in the falsification list, not a preference.
2. **The pair is horizontal in both homes, one shape.** `+` on the left, `⠿` on
   the right, grip nearest the text, as the reference. `BLOCK_RAIL_GAP` (4)
   rotates with the pair rather than disappearing, so the rail is **92×44**: two
   44px targets 4px apart, their centres 48px apart, which the walk reads at 47.
3. **The crossing moves 856 → 952, and the inset 52 → 100.** The predicate reads
   the rail's _width_ now, not one control's size: `gutter >= 92 + 8`.
   `BLOCK_HANDLE_INSET` becomes the rail's width plus the clearance. The gutter
   home's measure is unchanged (678 at 1024 and 1440); the inset home loses
   **48px**: 768 → 598, 390 → 236, 360 → 206.
4. **The pair is ghost.** No border, no background at rest, a hover surface, an
   18px glyph in a 44px box. The page's every other 44px control is already
   ghost, and the reference's two are ghost; the bordered slab was the whole of
   "too big", because the glyph itself was 14px. `rules.md`'s argument that the
   pair reads as one block's controls ("same size, same border, same surface,
   4px apart") is replaced by "adjacent, same weight, 4px apart".
5. **Vertical placement copies the reference.** When the block is shorter than
   the pair, the pair is centred on it; otherwise the top edges align. The
   recorded sentence "the handle's top edge aligns with the block's top edge" is
   amended, not deleted: it is still true of every block taller than 44px.
6. **The insert menu opens `side="bottom"`.** `side="right"` meant "toward the
   text" while the `+` sat at the top of a column; in a row the same value puts
   the menu over its own sibling. The block menu keeps its anchoring — it
   already hangs below the grip.
7. **The 44px floor, the two declared names and `block-handle-clearance` survive
   unchanged.** The claim reads boxes, not arrangement: both controls on one
   side of the block, inside the viewport, below the band. **Corrected
   2026-12-01 (the V6 review):** #266's acceptance line names 390 / 768 / 856 /
   1024 / 1440 for this claim, but the claim only ever runs at the Instrument's
   five widths — 360 / 375 / 390 / 768 / 1024. 856 and 1440 are pinned by
   `core/__tests__/block.test.ts` instead, which is where the crossing's two
   sides are held: 856 is an inset case and 1440 a gutter one. The ticket
   carries the correction as a comment; the claim itself is unchanged.
8. **The slash menu is capped and scrolls.** Root gains
   `max-h-[min(22rem,calc(100dvh-7rem))] overflow-y-auto overscroll-contain` and
   `scroll-py-1`. 22rem is 352px, about seven of our 44px rows; the reference's
   384px would hold exactly eight, and we take the smaller number because our
   rows are 37% taller. The viewport guard is what keeps a 352px cap from being
   taller than a 400px window.
9. **The cap belongs to the surface that places the menu, not to the shared
   component.** The suggestion path passes it; the 在上方插入 popover keeps
   Radix's `--radix-popper-available-height`, which it already scrolls. One menu
   with two placement owners means two heights, and a component that hard-codes
   one would put a second scroller inside the popover.
10. **The highlighted row is always scrolled into view.** Without it the arrow
    keys move a highlight nobody can see — and the reference does the same
    thing, for the same reason.
11. **The scrollbar is visible and thin** (`scrollbar-width: thin`, site
    tokens). The menu is 224px wide and a classic 15px bar takes 7% of it; a
    hidden bar is the complaint itself, because nobody knows 插入 is below the
    fold.
12. **插入 being below the fold at rest is accepted.** The menu opens
    on 转换为's first rows, typing narrows the list, and the reference's third
    group is below its own fold for the same arithmetic.
13. **A new claim reads the menu's box against the viewport** — top below the
    band, bottom inside the viewport, height within the cap — at the five
    widths, with a falsification injection of `max-height: none`, which reddens
    at 375×667 where a 726px menu cannot fit. This one was settled by rule
    rather than by the owner's answer: a cap nobody reads is the class of
    threshold this repository calls not-a-check, and V5's review reddened `main`
    for exactly that omission.
14. **The Instrument's slash hook lands rows on whole pixels inside the new
    scroller** — it sets `scrollTop` to integers rather than letting
    `scrollIntoView` leave a fraction, because a 44px row landed on a fraction
    reads 41 (#91's class, seen on the cover generator's tab row).
15. **The menu's width, its two groups and its flat arrow-key index are
    unchanged.** 224px sits inside the reference's 192–240; the index is the
    component's contract at both entrances.

## Open branches

- **18px is a first pick, not a measurement.** It and the `-bold` icon weight
  are read on the built page; the reference's glyph is 16px regular, so if 18px
  bold reads heavy the weight drops before the size does. — **Read 2026-12-01
  (#266)**: the glyph renders at **18×18** with `-bold` and does not read heavy
  beside the page's 14px icons, so the size stays and the weight was not the
  thing to drop. The box is ghost on the built page — `border-top-width: 0px`
  and a transparent background at rest — and the Button's own ghost hover paints
  the surface (an `accent` wash) when the pointer is on it. The reading is the
  computed style plus the two screenshots of a one-line block; it is a
  judgement, but it is a judgement made on the page.
- **The 952 crossing and the 100px inset are arithmetic until the built page is
  read at five widths.** The readings replace these numbers the way
  `layout.md`'s 254/269/284 replaced the ones before them. — **Read 2026-12-01
  (#266)**: the five measures are **206 / 221 / 236 / 598 / 678** at 360 / 375 /
  390 / 768 / 1024, with 678 at 1440 and 598 at 856, and the crossing itself was
  read at its two sides on the same build — 951px puts the rail on the card's
  own left edge with a 100px inset and a 598px measure, 952px hands the rail to
  the gutter and the measure returns to 678. The rail's box is **92×44** at
  every width: in the inset home 在上方插入 is 16..60 and 块手柄 64..108 at 360
  / 375 / 390, and 17..61 / 65..109 at 768, where the card's left edge lands on
  17; in the gutter home the pair ends 8px left of the card — 45..89 / 93..137
  at 1024 and 253..297 / 301..345 at 1440. All of it is in
  `apps/web/docs/design/layout.md`.
- **Whether the pair reads as "this block's controls" on a one-line block once
  it is centred** is a visual judgement, not a claim. — **Read 2026-12-01
  (#266)**: it does. On a 27px paragraph the pair sits 8px above and 8px below
  the line's own box, two glyphs of one weight 4px apart, with the grip nearest
  the text; it reads as that line's controls rather than as two loose buttons —
  the answer the vertical pair gave in V4, reached now without a frame around
  either control. The cost is the one this tree accepted: the pair is 92px wide,
  so the inset home gives up 48px of measure, and a block shorter than the pair
  no longer has the handle's top edge on its own.
- **Whether a phone user notices the measure** — 206px at 360 is about thirteen
  characters — is a real-device reading this tree does not have. — **Read
  2026-12-01 (#266)**: the number is **206px** at 360×900, the narrowest this
  page has had (254 before), and the pair sits in the card's own inset with its
  8px clearance rather than over the text. Whether that reads as cramped on a
  real device is still not measured; the number is read, and it replaces the
  arithmetic.
- **The drag's drop line beside a horizontal pair** has not been looked at; the
  drag hook reads the rail's placement but draws its own line, and the pair is
  now 48px wider.

## Rejected branches, and why

- **Copying the reference's compactness** (24×28 buttons, 0 gap, 8px between
  icons). Two 44px targets cannot sit closer than 44px centre-to-centre: at 28px
  the walk reads 11 and a thumb lands on the wrong button. What is copyable is
  the arrangement and the surface, not the density.
- **Copying the reference's `hidden sm:flex`** — no handle at all below 640px.
  V3 settled the opposite: one element, always in the DOM, never over text, with
  two homes. The reference's answer to "no room" is "no affordance".
- **Keeping the vertical rail.** V4's rejection and V5's restatement are
  reversed here on the owner's instruction; the cost is the crossing moving 856
  → 952 and 48px of the phone's measure, and that cost is the reason those
  sentences existed.
- **Smaller chips in the same column.** It answers "too big" and not "one
  horizontal line", which was the request.
- **Shrinking the menu's rows below 44px.** The floor is measured, and a 40px
  row reads 35 off its neighbour's overlay.
- **Two columns for the slash menu** (转换为 | 插入). It turns the flat
  arrow-key index into a two-part index and changes the props of both entrances
  to the same menu.
- **A shorter first group, or 转换为 as a submenu.** It answers the height by
  changing what the menu is; the recorded answer to "too tall" was a cap and a
  scroll.
- **Hiding the scrollbar**, on the pinned row's precedent. There a visible bar
  took 4px from a 44px content height; here hiding it is the defect being
  reported.
- **A fixed pixel cap with no viewport guard.** 352px does not fit a 400px-tall
  window.
- **Letting `SlashMenu` hard-code its own cap.** The 在上方插入 popover already
  owns its height through Radix, so a fixed cap in the shared component would
  nest a second scroller inside the first.
- **Treating the block menu's card as a subject.** Its rows are at the floor,
  its card already caps at the available height, and the owner's answer to the
  scope question excluded it.

---

# Image upload — Vercel Blob, one placeholder block and one read route (2026-12-02)

## The question

The owner wants the rich-text editor's images "optimised", following
`nuxt-ui-templates/editor`: Vercel Blob, a custom TipTap node, one Next.js route
handler and one proxy route, with the App's **first server-side code** written
against the installed Next.js documentation. The spec it produced is **#270**.

Four facts framed the tree, and every branch below hangs off one of them:

- Today a picture **is** a base64 `data:` URL in the document JSON: the draft
  record in IndexedDB holds it, both exporters write it out, and the ten-image /
  40 MB ceilings exist to keep the browser's storage from filling.
- The footer promises 文件只在这台设备上处理，不上传，也不需要账号, and
  `docs/adr/0005-no-outbound-requests.md` says a Tool that genuinely needs a
  server call **reopens the decision** rather than adding an exception to the
  header.
- The policy is `img-src 'self' blob: data:` with `connect-src 'self'`, and
  `e2e/no-outbound-requests.spec.ts` asserts the editor reaches nothing off this
  origin.
- The reference project is Nuxt + NuxtHub and has **no page-level CSP at all**;
  on Vercel it stores the blob URL and its `/images/[...pathname]` route is only
  the fallback for drivers with no public URL. What was asked for here — a
  public store read _through_ this origin — is not something the reference does.

## Settled branches

1. **The objective is the export, not the draft.** Success is "the exported
   Markdown carries short URLs and the document JSON carries no base64".
   Shareable documents, a document list and accounts are a different tree.
2. **The promise is reopened by a decision record, scoped to this Tool**
   (`ADR 0021`): what the site promises, what the header still enforces, and
   what the store's public access costs. The footer sentence and the README
   change with it; the no-outbound gate keeps its absolute claim for every other
   Tool and narrows this one to "same-origin only".
3. **The policy header does not move.** No third-party host is named; the read
   route is the exception, and it is an exception with an edge (one file, one
   path prefix).
4. **Trust model: the server re-decides.** The client's sniff is a hint. The
   endpoint re-checks the magic bytes, the per-file ceiling and the content
   type, refuses a foreign `Origin`, and stores under a random suffix. Residual
   risk (a public bucket usable as an image host) is accepted and written down;
   the platform's own quota is the backstop.
5. **The document stays local; the pictures do not.** Drafts stay in IndexedDB,
   images become remote objects, and the asymmetry is said out loud in the
   interface rather than papered over. Signed URLs are rejected: expiry would
   turn a saved draft into broken pictures.
6. **The store is public, and that is irreversible.** Private was rejected
   because the exports must stay portable — a private object can only be read
   through a function, so every exported picture would work only while this site
   serves it — and because every render would then cost a function call.
7. **The browser talks only to this origin.** Upload is `POST` to our route,
   which calls the store server-side. Client-direct upload was rejected on three
   counts: it needs `connect-src https://vercel.com`, it needs a long-lived
   static token (`handleUpload` does not accept OIDC), and `onUploadCompleted`
   needs a publicly reachable callback.
8. **The document holds a path, not a location**: `src` becomes
   `/api/images/<pathname>`. One module owns the three spellings — document
   path, absolute export URL, and the import that accepts both — because the
   copy-and-paste round trip goes through `getHTML()`, and a second spelling in
   the JSON would need a second mapping in the parser.
9. **Normalisation happens in the browser, before the upload**: long edge ≤
   1600px, re-encoded to WebP, the original kept when the re-encode is not
   smaller, GIF untouched. It is what makes the request fit the platform's 4.5
   MB body limit, and it is why the admitted ceiling stays at 5 MB instead of
   dropping to 4 MB — the wire carries the normalised bytes.
10. **The block comes first** (the reference's shape): a placeholder atom is
    inserted the moment a file is chosen, dropped or pasted, before admission
    and before normalisation, so a refusal has a place in the document to be
    shown, with the rule's own sentence and a way to choose again.
11. **The placeholder is persisted.** It is part of the document JSON, so the
    draft writer stores it, the draft validator accepts it, both writers drop it
    (they recurse into children; an atom has none), and it parses from no HTML
    so a paste cannot resurrect a dead one.
12. **The live state lives outside the document**: a map keyed by the block's
    identity holds the stage and the abort controller. A block with no entry is
    the fourth state — 未完成 — which is what a reload shows and what an undo
    past a finished upload shows. The word is chosen to be honest in both cases.
13. **The block is composed from the Primitive layer**, never hand-drawn:
    `Spinner` is added through the generator, `Button` already carries the
    hit-area class, and icons stay literal Phosphor class names compiled at
    build time (no `lucide-react`).
14. **One read route**: streams the object,
    `Cache-Control: public, max-age=31536000, immutable` (pathnames are random
    and never rewritten), image content types only, `nosniff` and
    `default-src 'none'` on the response because it is user content served from
    our origin, 404 for a missing object or a non-image pathname.
15. **One write route**: multipart with one part named `file`; 403 foreign
    origin, 400 no file, 415 not an image, 413 too large; answers with the
    pathname and the same-origin path.
16. **A server layer is the only thing that reads the environment or the
    store.** The installed Next.js guide's three rules are the acceptance line —
    server-only, minimal data returned, authorisation stated — plus "only the
    Data Access Layer should access `process.env`". Route handlers are thin
    wrappers. `server-only` becomes a declared dependency, and the unit-test
    runner aliases it to an empty module the way the framework does.
17. **One seam, for the store**: a single module chooses the real store or an
    in-process fake by one flag, and the fake implements reads as well as writes
    so the gate drives the read route too.
18. **The task graph gains one passthrough**: the store id and the flag are
    runtime-only, so they are `globalPassThroughEnv` entries and not hash
    inputs; the public store host is inlined at build time and is already hashed
    by framework inference.
19. **The byte total retires; the count stays.** The 40 MB total existed to
    bound the document and the document no longer holds bytes; the ten-image
    ceiling remains and now counts placeholder blocks as reservations, so two
    fast drops cannot walk past it.
20. **Nothing is deleted from the store.** The editor has undo, and a document
    lives only in the visitor's browser, so a delete-on-removal would point a
    document at bytes that are gone while the server could not know which
    objects are still referenced. Orphans accrue slowly; a sweep is an open
    branch.
21. **Legacy base64 stays readable.** `allowBase64` remains true and nothing
    creates a `data:` URL. Migrating a saved draft's pictures on open is a
    separate decision.

## Open branches

- **Undo past a finished upload brings the block back** reading 未完成, and the
  bytes it came from are already stored. Accepted because the alternative — a
  block outside the history — was rejected in favour of the reference shape. If
  it annoys in use, the rework is to keep the finished upload's entry so the
  block can say "already uploaded".
- **The real store is covered by one manual pass, not by the gate.** With the
  substitution seam, the gate proves the path up to the seam. That sentence
  belongs in the decision record, or "the gate is green" will be read as
  "uploading works".
- **An orphan sweep needs the document to be known server-side**, which is
  exactly the asymmetry branch 5 accepted.
- **Migrating existing base64 drafts on open** — a background upload queue
  triggered by opening someone else's saved draft, with its own failure, quota
  and half-finished states.
- **A progress percentage** (needs XHR for the browser's leg only; `fetch` has
  no upload progress).
- **Whether the free tier's 1 GB is the right ceiling long-term** — about 300
  full documents after normalisation, and nothing recycles.

## Rejected branches, and why

- **Widening `img-src` to the store's host and pointing `<img>` at the blob
  URL.** The simplest possible design, and the most honest about where the bytes
  come from. Rejected because it makes the policy header name a third-party host
  — the one sentence the site's promise is enforced by — and because the owner
  asked for the read route.
- **A private store with the read route as the only way in.** Cleanest for
  privacy, but every exported picture becomes a URL that works only while this
  site serves it: worse portability than the base64 it replaces, which at least
  worked everywhere.
- **Signed URLs with an expiry** for private objects. A draft saved yesterday
  would show broken pictures today.
- **Client-direct uploads** (`upload()` + `handleUpload`): three page-level CSP
  allowances, a static read-write token, and a public callback URL that cannot
  exist in local development.
- **`putImage()` / the platform's write-time optimisation as the normaliser.**
  It cannot solve the problem it appears to solve: the original still has to
  arrive before the optimisation runs, and the request-body limit is what
  rejects the original. Keeping it would mean a ~4 MB admitted ceiling (a
  visible regression) and a transformation spent on every upload against a
  monthly quota.
- **The delivery-time optimiser (`/_next/image`) as the read path.** It is a
  request-driven transform of an already-hosted image; it would duplicate the
  read route, add transformation billing for pictures that are already
  display-sized, and needs a URL the framework generates rather than one we
  construct.
- **No placeholder block** (document unchanged until the bytes are stored,
  progress in the status line). Rejected by the owner for the reference's shape;
  the price is the persisted block, the validator entry and the undo wart above.
- **The placeholder outside the history** (`addToHistory: false`) or stripped
  from the draft. Rejected by the owner; these are the two repairs if the undo
  wart turns out to matter.
- **Delete on removal or on replacement.** Undo restores the node after the
  bytes are gone.
- **Keeping the 40 MB total** and charging it against stored bytes. Nothing in
  the document measures those bytes any more, and the number would then describe
  something the visitor cannot see.
- **A second normaliser on the server** (client for big files, `putImage` for
  the rest). Two answers to "what does the stored picture look like".
- **`export { POST } from …` as the route file.** Next finds handlers by module
  export; the wrapper is the shape the installed docs show, and the clever
  version buys nothing.
- **Hand-drawn block markup, or `lucide-react` for its icons.**
  `docs/adr/0018-one-component-layer.md` names the Primitive layer, and
  `docs/adr/0009-phosphor-icons-through-iconify.md` names the icon path.

---

# Rich Text Editor — a node selection's only surface (2026-12-02)

## The question

The owner used the built page and reported one state: pressing a picture draws
two floating bars around it — the picture's own 图片操作 panel and
the 选中文本的格式 row — one above and one below when the picture sits near the
top of the viewport, on top of each other lower down. The row had no subject
there, and on a phone the two bars competed for the same thumb.

The session's real question was narrower than "remove a bar": **when a selection
is a node rather than words, which surface owns it — and what was the sentence
already in `core/layers.ts` supposed to mean?** That file had recorded that the
page's two selection surfaces never appear for the same selection; #218 made the
sentence false and nothing re-read it. The tree settled over one round of four
questions the same day; its spec is #284, and the change is one branch and one
pull request.

## Settled branches

1. **The predicate is the selection's kind, not the picture's.** A
   `NodeSelection` draws no format row: that is a picture, an upload block, and
   — only inside the block handle's commands, for one transaction — a rule or a
   table. Inline marks live on text, so the row has no subject for a node
   selection; and one condition on the model's own fact covers the next atom the
   schema grows, where "not an image" would have to be extended every time. The
   image panel is that selection's surface, and neither component learns about
   the other.
2. **`Ctrl/⌘+K` on a node selection opens nothing.** The request is still
   recorded (the counter is unchanged) but the link-only state is caret-only by
   construction, and a link is a mark on text: the address field this press used
   to open could not have written anything to an atom. A dead control is the
   class this Tool keeps out, so the press is silent and the rule file says why.
3. **The Gate is the proof, at both ways into the state, and once on another
   atom.** The existing image-panel case already reaches a selected picture
   twice — the insert leaves the node selected, and a press selects it later —
   and both ends now assert the panel is drawn and the row is not in the
   document at all. A second case puts a file the rules refuse into the
   document, which leaves the upload block selected, reads the block's
   `ProseMirror-selectednode` class first and only then the row's absence — so
   what is proved is the predicate itself (the node selection's, not the
   picture's). No new seam, and no pure function: the condition's inputs are two
   booleans, matching the row's existing derived link-only state, which has no
   unit test either.
4. **The instrument's workaround retired with its cause.** The upload hook used
   to send a real right-arrow before reading an upload block's 换一个文件,
   because the row sat exactly on that button at 375×667 and the walk read 1×1
   (measured in #270's round). With the row no longer drawn for a node
   selection, the press and its helper are gone: leaving them would mask a
   regression of this rule instead of exposing it, which is the one thing a
   workaround must not do.
5. **The layer sentence was amended, not deleted.** `core/layers.ts` says the
   two selection surfaces never co-occur; the note now records that between #218
   and #284 they did, and that this change makes the old sentence true of them
   again. The handle remains the surface that legitimately shares the page with
   the row.
6. **Nothing geometric moved.** The same placement functions, the same band, the
   same eight-pixel gap and the same layer: the overlap disappeared because one
   of the two surfaces is no longer drawn, not because either was re-placed. The
   two clearance Claims keep their predicates, and their readings are unchanged.
7. **One commit, one reason.** The rule file, the README (three places), the QA
   checklist, the layer comment, the instruments document and this note land
   with the code, because a rule whose file still says "a non-empty selection"
   is a rule the next session re-derives wrongly.

## Open branches

- **The upload block is asserted; a rule or a table is not, and cannot easily
  be.** The upload block's case above is a Gate case now, and the block's
  own 换一个文件 still has its instrument reading. A rule cannot be
  node-selected by a pointer press: its box is a one-pixel border, and a press
  at its centre rounds into the gap, where ProseMirror puts a `GapCursor` —
  recorded because the first attempt at gating the general rule tried exactly
  that and the selected class never appeared. The rule's and the table's node
  selections exist only inside the block handle's commands, for one transaction,
  so they are not states a visitor dwells in and are covered by the same
  predicate rather than by their own case.
- **A link on a picture does not exist and is not asked for.** If it ever is, it
  is a node attribute and its own panel control, not this row — the marks are
  not the place a link on an atom would live.
- **`Ctrl/⌘+K` on a node is silent, and it is a person's check.** A Gate case
  would have to assert an absence straight after a keypress, and that assertion
  passes before the page has had a chance to draw anything — the wrong shape for
  the tier. The QA checklist carries it as an unmarked item, and the rule file
  says why the press cannot do anything. If a writer ever wants feedback from
  that press, the place is a sentence owned by the key's request, not a surface
  that would put a dead field back on the picture.

## Rejected branches, and why

- **Hide only for pictures.** It couples the row to the panel's own test, and
  the next atom the schema grows — an upload block joined the Tool after the
  panel did, which is exactly how this defect arrived — repeats it one release
  later.
- **Keep the row and drop the marks, leaving the link action.** That is exactly
  the state `Ctrl/⌘+K` made: a field that cannot write to an atom, dressed as
  the answer to a press.
- **Draw the row disabled for a node selection.** This Tool's rule is against a
  disabled control with no reason; 重试 and 表格 are the precedents, and both
  are absent or absent-and-one-state rather than disabled.
- **A pure "should the row be drawn" function with its own unit test.** Its
  whole input is two booleans derived from one selection; the existing link-only
  derivation has carried the same shape, untested, since #253, and the Gate
  holds the behaviour a visitor can see.
- **Coupling through `useSelectedImage`, or a `hidden` prop from the page.** The
  page would then know a surface's internals, and the row's own rule would live
  in two files instead of one.
- **An instrument Claim that the row is absent for a node selection.** Existence
  is behaviour, and the tier rule gives that to the Gate; the instrument owns
  where a surface is drawn once it exists.
- **Deleting the `core/layers.ts` sentence instead of amending it.** The
  invariant is still worth stating, and the amendment records the window in
  which it was false so the next reader does not re-litigate it.

---

# Rich Text Editor V7 — 转换为 joins the selection row (2026-12-06)

## The question

The owner reported that a writer who has just selected a sentence has no way to
change _what the line is_: the row that follows the words offers six inline
marks and the link, all of which act on the words, and the only 转换为 is the
block handle's — three presses and a pointer trip to the margin, and on a phone
a small target beside the text. The template this Tool was written against puts
the same action in the selection menu itself.

The session's real question was narrower than "add a seventh control": **which
of the Tool's existing entrances to the twelve conversions should the selection
get, and what does one more control cost a row that was already at its cap on a
phone?** Three facts shaped the answer. The twelve rows were already a single
filter over the command table, drawn by one shared list in two places, so a
third reader was a placement question rather than a data question. The row's
placement arithmetic (`core/selection-toolbar.ts`) is about the _box_ the row is
drawn in, so a control that makes the box's content longer does not move it. And
the Tool has a recorded rule against a control that cannot act: a node selection
draws no row at all (#284), which is why the trigger has no second state.

The tree settled in one round on 2026-12-06. Its spec is **#286**, and the
change is one commit on `spec/286-selection-convert`.

## Settled branches

1. **One control, at the row's leading edge.** A 44px icon-only 转换为 before
   the six marks, behind the row's own hairline, with the glyph
   `ph--arrows-left-right-bold` rather than a `text-*` mark: the row already
   carries five `text-*` marks and this must not read as a sixth. The
   widest-scope action is the first thing a writer reads, and the row's
   placement code is untouched.
2. **The twelve rows are the command table's, not a second list.**
   `conversionCommands()` — the same `convertsBlock` predicate and the same
   order the block menu's submenu and the slash menu's group draw, so a
   construct added to the table appears in all three surfaces with no second
   edit. No disabled rows: where a command cannot apply, the library's toggle
   answers false without writing a wrong document, and the row disappears
   entirely for a node selection.
3. **The shared value list renders them, inside a registry popover.**
   `ValueMenuList` draws the rows, their `aria-current`, the arrow walk and the
   open focus; the popover supplies placement, the layer and the outside press.
   There is no fourth renderer of a row. The one thing the list did not own was
   its height, so it gained the optional `className` seam `SlashMenu` already
   had (#258), and the cap lives on the list's own `role="menu"` element — the
   element the Instrument reads and the element the falsification injection
   names.
4. **The selection is the subject.** The menu runs the command table's own
   executor on every block the selection touches. A mixed selection marks
   nothing because TipTap's own active test requires the matched node ranges to
   cover the whole selection — that is the library's answer, not a rule added
   here. The row in force is derived rather than listed: the six non-heading
   rows name their node in `block`, the six heading rows need their level as
   well, and `core/commands.ts`'s `headingLevelOf` reads the level↔id mapping
   backwards from the one `headingCommand` already uses. The candidate is the
   **outermost** convertible node the selection starts in, so a paragraph inside
   a list item or a quote marks the list or the quote; the table's test still
   decides a mixed one.
5. **The word is declared once.** 转换为 moves to `core/copy.ts`; the block
   menu's row plan, `SLASH_MENU_GROUP_LABEL.convert` and the new trigger's
   accessible name all read it, and the block module's one-word alias was
   removed with it. The row keeps its own name 选中文本的格式 — a block
   construct is a format of the selected text — because renaming it would move
   two gate locators, the Instrument's declaration and three documents for no
   reader's gain.
6. **The menu opens downward and caps itself.** No `side` is set, so Radix's
   default puts it below the trigger — the one direction that cannot run into
   the pinned row's band, because the row sits under the trigger by
   construction. Collision avoidance is then turned off
   (`avoidCollisions={false}`), which the brief did not name and the built page
   demanded: with it on, the popper measures the twelve uncapped rows, finds
   528px does not fit below, and flips the menu above the trigger, where it
   covers the pinned row and the selected words (measured at 1024×900: menu at y
   3..443, the row's card ending at 342). Start-aligned, 4px offset, 8px
   collision padding, capped at the available height the popper measured for the
   chosen side and scrolling inside itself: the block card's answer to a menu
   taller than a phone. Covering the selection while it is open is accepted — it
   is transient, the link field already does it from this row, and the row
   itself still never covers the words.
7. **The close rule is 块操作's three-way rule**, minus the submenu's ArrowLeft
   because this list has no parent menu: a commit leaves the canvas focused (the
   command focused it), Escape returns the focus to the trigger, an outside
   press leaves it where the visitor put it. The open focus is the first row,
   with Radix's own container focus prevented so the list's mount focus wins the
   race.
8. **The width cost is recorded rather than solved.** The row's content grows by
   about 61px. Above 768 it still fits its column; at 360 / 375 / 390 it was
   already at or past its cap (box widths 344 / 359 / 374 against 375px of
   content). The control does not push only the link behind the swipe: 高亮 is
   the sixth mark and its right edge lands at about x 378, so at 360 and 375 its
   scroll windows end at 351 and 366 and it is now partly outside the row's own
   scroll window, where it used to be fully visible; at 390 (window ending
   at 381) the six marks still fit and only the link is behind the swipe. That
   is the exchange, not a defect: leading with the control is what makes it
   reachable at all, while trailing it would have kept the seven existing
   controls where they were and shipped the new one invisible on every phone.

## Open branches

- **Whether the row still reads as one row at a phone width** is a visual
  judgement, not a claim. The Instrument prints the row's box at all five widths
  (`selection-toolbar-clearance`) and the gate presses every control at its
  coordinates, but the feel of one control leading six marks, and of a
  twelve-row menu under a thumb, is a person's manual pass.
- **A selection inside a table cell** marks 正文: the table is no conversion
  construct, so the outermost convertible ancestor is the cell's paragraph. No
  case asserts it; if it ever matters, the question is whether the menu should
  mark anything there at all.
- **Deep nesting** — a quote inside a list, a list inside a quote — is answered
  by the outermost-convertible-node rule but no gate case walks it. The two
  surfaces that already read a block's type (`block-submenus`) read the
  top-level node instead, so the two answers could disagree for such a
  selection; the row's own preferred reading is the block the conversion would
  act on. **A selection wholly inside one container whose inner blocks differ is
  not the mixed case**: two paragraphs in the same quote, or two items of the
  same list, mark that container — the outermost convertible node is the
  container — and that is deliberate and consistent with 块操作, which names the
  top-level block. The menu marks nothing only when the selection crosses two
  different top-level constructs, as the document's title block and a body
  paragraph converted to 标题 2 do.
- **One state is reachable and accepted**, recorded so it is not re-derived as a
  bug: a text selection survives a press on the block handle (the handle is a
  popover anchor and never touches the editor's selection), so the row can be
  drawn while 块操作's 转换为 submenu is open — two menus with the same name,
  one acting on the named block and one on the selection.
- **The reference's AI group, image and table bubble menus** are outside this
  tree; nothing here makes them closer or further away.

## Rejected branches, and why

- **The reference's self-renaming trigger** (the button that says the construct
  in force). It needs the caret's block-type read the pinned row retired (#251),
  and its width would change with the block type — moving the row's measured box
  and, on a phone, which controls are visible. The menu already names the value
  in force with `aria-current`.
- **The reference's ten-row list at four heading levels.** The document and both
  exports hold six, and the Tool names all six on every surface; the reference's
  own surfaces disagree about the number, and that defect was closed here
  (#234).
- **Retiring or reordering any of the six marks.** They are the row's original
  subject and its most-used action; the conversion control leads and the row
  scrolls at phone widths, which is the answer the row already had.
- **A hand-drawn menu** (a list of buttons with its own open focus, Escape and
  outside press). The registry popover owns those, and the shared list owns the
  rows and keys; a hand-drawn fourth surface is exactly the drift the three
  existing surfaces were consolidated to prevent (#238, #259).
- **Trailing the control to keep the seven existing controls where they were.**
  It keeps the old visibility and ships the new control invisible on every
  phone.
- **A second word for the selection's conversion** ("turn this line into" as
  opposed to the block menu's 转换为). Three subjects, one action: one word is
  how one list is learned once, and the Tool already records that lesson (#248).

---

# Rich Text Editor V8 — the slash trigger leaves the start of the paragraph (2026-12-10)

## The question

The owner reported that `/` opens the command menu only at the start of a body
paragraph, while the template this Tool was written against opens it after a
space anywhere in a line. The request was to make `/` work "at any position",
with that template as the reference.

The reference's own behaviour is narrower than its README's "type `/` anywhere":
Nuxt UI passes only `char: '/'` to TipTap's Suggestion, so the library's
defaults stand — `startOfLine: false` and `allowedPrefixes: [' ']`, which is a
text-node start or an ASCII space, in any text block, with no `allow` gate. Two
axes were hiding under "any position": where in the line, and in which block.
This Tool's `allow` was answering both, and the second answer is what keeps
every menu row applicable to the line it lands on.

The tree settled in two rounds, 2026-12-06 and 2026-12-10. Its spec is #294; it
changes one sentence of #208's spec ("Typing `/` at the start of a paragraph"),
which stays closed as the record of the original gesture.

## Settled branches

1. **The prefix is a line start or a space, and that is the reference's actual
   rule.** `startOfLine: true` retires. The plugin is reconfigured with
   `startOfLine: false` and `allowedPrefixes: null`, and `allow` calls one pure
   predicate: the character before the `/` is absent (the block's first
   position, including the position after a hard break, which begins a new line)
   or Unicode whitespace. `\s` minus U+FEFF: a byte-order mark is not a space.
2. **The predicate is the Tool's, not the library's `allowedPrefixes: [' ']`.**
   That default anchors on a text node's start rather than a paragraph's line
   start, so a slash typed after a mark boundary mid-line would open the menu;
   and it knows only the ASCII space, so a full-width space would not. The rule
   file's sentence has to be true exactly, so the predicate lives in `core/`, is
   unit-tested, and `allow` reads it.
3. **The vertical scope is unchanged: a top-level paragraph.** Headings
   (including the document title), list items, quotes, table cells and code
   blocks keep their slashes as text. The reason is the one the old `allow`
   carried: every row must be applicable to the line it acts on. A heading as a
   `listItem`'s first child violates the schema (`listItem` is
   `paragraph block*`), so the row would delete the typed query and write
   nothing — the reference's unguarded trigger has that defect today, and parity
   with a defect is not parity with a behaviour. **Amended 2026-12-10 (the #299
   slice)**: the vertical scope is now a paragraph or a heading at any depth — a
   list item's first paragraph, a quote's or a table cell's paragraph and a
   heading nested in a quote or a cell all open the menu — while the document
   title and a code block keep their slashes as text. The title is the first
   top-level heading, the rule `documentTitle` already read, not the first
   top-level node when that node happens to be a heading. The sentence above is
   kept because its reason is the shape of the fix rather than an argument for
   the narrow scope: the schema defect is real, so widening needed the `can`
   filter the branch below named as the blocker. In the widened scope a row the
   caret's block cannot take is absent rather than disabled (the Tool's record
   is `rules.md` §斜杠菜单), and the menu's surface — its fifteen rows for a
   top-level paragraph, groups, labels, roles, arrow keys, Enter, Escape, cap,
   scroll and placement — did not change.
4. **A conversion still acts on the whole line, and the slash is a control
   gesture.** Only the typed `/query` is deleted; the caret's block is then
   converted in place, so text before the slash and text after the caret stay in
   the converted block: `前面 /h1 后面` becomes one heading-1 line. The insert
   rows (分隔线, 图片, 表格) keep splitting at the caret, because they insert a
   node rather than replace the line's construct. That is the reference's
   behaviour and the meaning `convertsBlock` already had.
5. **Only the half-width `/` triggers.** A full-width `／` stays text; the open
   branch below says what would change that.
6. **An empty match hides the menu, and a later match brings it back.** A query
   that matches no row unmounts the menu instead of drawing
   the 没有匹配的命令 sentence; the suggestion session stays active, so
   backspacing the typo into a matching query remounts it, and a space or Escape
   ends it. That is the reference's behaviour. `SLASH_MENU_EMPTY`, the empty
   branch in `SlashMenu` and the sentence's entry in
   `core/__tests__/copy.test.ts` retire with it.
7. **No geometry changes.** The menu's placement, cap and rows are untouched,
   and the Instrument's `slash` hook still reaches the state: it types `/` at
   the body paragraph's first line, which is still a line start, so the
   `slash-menu-box` claim and the rows' hit-area reading are unchanged.
   `insertDefaultTable` keeps its `Home` press for the same reason.
8. **The rule's sentence is amended where it is stated, in the same change.**
   `rules.md` §斜杠菜单 (the trigger sentence, the vocabulary list's copy of it
   and the retired empty sentence), the Tool's README (the trigger sentence, the
   file-map line and the keyboard walkthrough), `qa-checklist.md` (the "slash
   inside a sentence" item), the e2e helper's `insertDefaultTable` comment and
   the Instrument's `slash` hook comment ("at the start of a body paragraph" was
   the only place, not the place it types). The Gate gains a case that a space
   prefix opens the menu mid-line and a case that a query matching nothing hides
   the box and a backspace into a match brings it back; the near-miss case keeps
   its absence assertion with a new reason and gains `https://`, `12/06` and
   `and/or`.

## Open branches

- **A full-width `／`** is text. Most Chinese IMEs keep `/` half-width; if a
  writer's IME emits `／`, the trigger needs a second character and a measured
  IME pass.
- **Whether the menu opens or filters mid-composition** with a Chinese IME is
  unmeasured. TipTap's suggestion state computes matches while `view.composing`
  is true, so a composition string may open it; the QA checklist's composition
  item is about Enter applying a row, not about opening, so a real-device pass
  decides whether an IME guard is needed.
- **Widening the vertical scope** to list items, quotes and cells needs a
  `can()` filter that drops the rows the caret's block cannot take, or the menu
  deletes the query and writes nothing. That is a slice of its own, not a
  configuration change. **Closed by #299**: the filter is the executor map's
  counterpart in `editor/execute.ts` — one `can` per executed id, drawn from
  TipTap's own `can()` so the schema decides, applied to the slash menu's rows
  in `items` — and eligibility is one pure predicate in `core/slash-scope.ts`.
  The menu opens in a heading, a list item, a quote and a cell; a heading offers
  no list rows — a decision rather than a `can()` answer, because a dispatched
  `toggleList` would clear the heading to a paragraph before wrapping, which is
  not the conversion the row names — and a list item's first paragraph offers no
  heading, 引用 or 代码块 rows; a list item, quote or cell's paragraph offers
  the subsets that act there; the title — the first top-level heading, as
  `documentTitle` reads it — and a code block keep their slashes as text. The
  three insert rows stay wherever an insert can land, because a block inserted
  into a text block splits it. The rule file, README, QA checklist and this note
  moved with it.
- **The reference's AI, mention and emoji groups** are outside this Tool's
  command table and this tree.

## Rejected branches, and why

- **Keeping `startOfLine: true` and adding a second trigger.** Two plugins would
  race for the same `/` and the same keystrokes, and the menu would have to know
  which one opened it.
- **Triggering after any character** (`allowedPrefixes: null` with no
  predicate). URLs, dates, paths and `and/or` open the menu; the owner chose the
  reference's whitespace prefix over the loose reading of "any position".
- **Using the library's `allowedPrefixes: [' ']` as the rule.** It is a text
  node's start or an ASCII space, not a paragraph's line start or a Unicode
  whitespace; the rule file's sentence would not be true.
- **Triggering in every text block with no filter** (the reference's vertical
  scope). It inherits the silent schema failure above; parity is not worth a row
  that deletes the typed query and writes nothing.
- **Splitting the line at the slash when a conversion applies.** It
  gives 转换为 a second meaning, needs a rule for which text follows the new
  block, and contradicts the block menu and the selection row, which both
  replace the named line's construct.
- **Keeping 没有匹配的命令.** The owner chose the reference's immediate close.
  The cost is recorded rather than accidental: a typo now looks like the menu
  vanishing, and the only feedback is that nothing applies.
- **Ending the suggestion session on no match instead of hiding the box.**
  Backspacing a typo back into a match is the reference's behaviour and the one
  a writer expects; ending the session would make the menu reopen only on a new
  slash.
- **A second predicate in the extension, or the rule file as its first copy.**
  One pure function in `core/`, unit-tested; the rule file states the sentence
  it implements.

---

# The instruments' knowledge — comments, a skill, or the doc set (2026-12-11)

## The question

The six instrument scripts then present carried roughly 2,400 lines of comments.
ADR-0019 had moved their rules into the Design doc set but deliberately left the
usage block, each Claim's prose, every per-function reason and the
comment-shaped lines inside the page-side expressions beside the code. The
scripts could no longer be read as code, and none of that prose was reachable by
an agent trigger. The owner asked for zero comments in the scripts and for the
knowledge to move into a skill. The tree settled over one round; the spec is
#308, the slices #309–#312.

## Settled branches

1. **The instrument scripts are code only.** No comment line, including the
   comment-only lines inside template literals, and no `oxlint-disable`
   directive: the App's lint config turns `no-console` off for the three scripts
   that print, because a script's output is its result.
2. **A model-invoked, repository-scoped skill, `instruments`, carries the
   knowledge.** Its description carries the trigger branches (run either
   instrument; add a Claim, page, section, hook or reading; read a red run or
   diff a fingerprint; change what is measured; explain a script); `SKILL.md`
   carries the run recipe and a routing table; references carry the code map,
   each Claim's prose, the per-function and per-wait reasons, and the expression
   arithmetic. The skill is English; the design module stays Chinese.
3. **The design module keeps the rules.** What each instrument reads, how a
   Reading is taken, the shared semantics, what each refuses to read, and the
   exit-1 conditions stay there; the skill points at it rather than restating
   it.
4. **The manifest replaces the pointer line.** `instruments.manifest.json` maps
   each script to a module section; the doc check reads it in both directions
   and resolves the section as an existing heading, which reverses ADR-0019's
   "the anchor is not read" deliberately.
5. **A check keeps the convention.** `scripts/check-instrument-comments.mjs`
   tokenizes the scripts, fails on any comment and on any comment-only line in a
   template literal, reads the manifest rather than a second list, and has a
   falsification mode for both shapes.
6. **The move is proved as a move.** Comment trivia was removed with the
   TypeScript scanner, the line count stayed the same before formatting, every
   non-comment token stream and all 324 expression programs equal the pre-purge
   scripts, the hit-area sweep and `--falsify` print byte-identical output, and
   two fingerprint captures of one build are byte-identical and compare
   `ALL IDENTICAL`.
7. **No dependency and no new CI step.** CI is still the eight steps; the new
   check joins the existing Docs step, and the gate's fast list.
8. **ADR-0022 supersedes ADR-0019's "what deliberately stayed".** ADR-0019 is
   marked superseded and keeps its history; ADR-0022 records the reader split
   and the rejected alternatives.
9. **A formatter normalization was caught and repaired, not accepted.** Removing
   the comments let Oxfmt collapse the rich-text-editor `controls` array, which
   dropped its trailing comma — one real token difference in an otherwise
   token-identical move. The array is grouped into three blocks (shell, row,
   rail) with blank lines, which keeps it multiline, keeps the comma, and is
   formatter-clean. The evidence is the token comparison, not "the diff looks
   like comments".

## Open branches

- **The skill's prose is held by review.** No check can read a reference and say
  it is still true; the manifest catches a missing script or section, the
  falsification mode catches a guard that cannot fail, and the instrument's
  numbers catch a reading that moved.
- **The reference set is large.** `references/touch-targets.md` is the bulk; a
  later split by hook group is possible if a reader's path through it grows
  worse than one file.
- **The no-comments check uses TypeScript 7's scanner API.** The driver is small
  but not a public, stable export; a TypeScript upgrade may need it rechecked
  rather than assumed.
- **The manifest's section resolution is heading existence, not text identity.**
  A heading rename fails the check (intended); a section that keeps its heading
  and changes its meaning is still a review finding.

## Rejected branches, and why

- **Keep the comments and maintain them by hand.** The owner asked for zero; the
  scripts read as documents; the prose was unreachable by trigger.
- **Move everything into the design module** (ADR-0019's own rejected option).
  The module would become a second Claim registry and the run/edit reader would
  be sent to the rule reader's file. The skill is the reader-specific
  destination.
- **Keep the first-line pointer as one exception.** "No comments" with one
  comment is a preference; the manifest keeps the two-way guarantee without it.
- **A user-invoked or router skill.** The agent must reach it on its own; a
  slash command would spend cognitive load for a run recipe, and a router would
  add a second call for one skill.
- **No no-comments check.** A convention enforced by memory decays; the check is
  falsifiable, so it cannot quietly stop matching anything.
- **A line regex for comments.** The scripts contain `http://`, selectors and
  whole programs inside template literals; a regex fails on strings or misses
  comments. The scanner is what makes the rule checkable.
- **An exception for `oxlint-disable-next-line`.** It is still a comment; the
  lint config states the exception once for the directory instead.
- **Accept the one trailing-comma token change** as a formatter-only difference.
  The proof was token equality; accepting the change would have made "only
  comments were removed" false. Grouping the array keeps the token stream and
  the formatter clean.
- **Leave `touch-targets.mjs` in one reference file.** The per-script references
  are keyed by the function or section the comment sat beside; one file would
  lose the code map's shape.

---

# One mechanism per comment — the reader cut, and the sweep (2026-12-11)

## The question

The owner asked for the repository's comments to be handled properly:
classified, deduplicated, and each kind of knowledge put where it belongs —
mechanism in the source, constraints in the agent rules, architecture and
rationale in the documentation. The measurement found 3,611 comments and 15,840
lines across 302 first-party files; of the 150 comments that name a document,
129 repeat a reason the document already states, 13 state a reason that exists
in no document, three cite a path that does not resolve, three cite the wrong
authority, and one states a mechanism the design doc set has since recorded as
false. The tree settled in one round; the spec is **#314** and the slices are
**#315–#325**.

## Settled branches

1. **The cut is the reader, not the content.** A piece of knowledge has one home
   chosen by who reads it: the line (one sentence of mechanism), the export's
   JSDoc (contract facts), `AGENTS.md` / the design doc set / the Tool's
   `rules.md` (rules for the next editor), an ADR / these notes / the design
   module (why it is shaped this way), or a skill (an agent that must act
   without opening anything).
2. **One mechanism, one sentence.** The sentence says what the code cannot show;
   a second sentence is a document that has not moved yet.
3. **JSDoc is a spelling, not a category.** The shape rule binds `//` and
   `/** */` alike; only the contract allowance distinguishes an export, and no
   tool in this repository reads a tag.
4. **The vendored Primitive layer carries no comment.** Its six deviation
   statements move to the components module, where a regeneration cannot delete
   them.
5. **A pointer names a path from the repository root.** An anchor is resolved as
   an existing heading, slugged the way GitHub slugs it; a bare ADR id, an issue
   number and a bare file name are not paths. Resolution is mechanical; whether
   the target states the sentence is review's.
6. **The sweep is a move in three batches.** The 13 reasons that exist nowhere
   else land in their receiving document first; the 129 duplicates shrink to a
   sentence plus a pointer; the six defects are repaired in the batch that
   touches their file. The evidence is a comment-only diff and a deleted reason
   matched to a sentence in the document that owns it.
7. **The rule has three homes, none restating another.** `AGENTS.md` holds the
   hard lines, the model-invoked `code-comments` skill holds the test, and
   `docs/adr/0023-a-comment-carries-one-mechanism-and-knowledge-has-a-home.md`
   holds the model, the measurements and the sweep.
8. **Only the pointer rule is checkable.** It lands as
   `pnpm check:comment-pointers`, in the gate's fast list and CI's Docs step,
   with the same in-memory falsification run as the other source checks. "This
   restates the code" and "this reason is in the wrong home" stay review's,
   permanently.
9. **Language is unchanged.** Comments, ADRs and the skill are English; the
   design doc set stays Chinese, and a pointer crosses the boundary without
   translation.

## Batch 1 result

The 13 reasons of branch 6 landed as **8 moves plus the source-rule guard's own
record**. The original 13-row list was not saved, so this is a re-derived pass
over the post-repair tree; each row is a source comment whose reason now has a
document that states it.

| source                                                                                              | receiving document                                 |
| --------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `apps/web/src/tools/rich-text-editor/RichTextEditor.tsx` (canvas typography and the focus ring)     | `apps/web/src/tools/rich-text-editor/rules.md`     |
| `apps/web/src/tools/rich-text-editor/RichTextEditor.tsx` (the 720px reading measure)                | `apps/web/docs/design/layout.md`                   |
| `apps/web/playwright.config.ts` (two workers, not one per core)                                     | `docs/adr/0012-playwright-for-the-browser-gate.md` |
| `apps/web/src/app/layout.tsx` (the scheme script's attribute mismatch)                              | `apps/web/docs/design/colour.md`                   |
| `apps/web/src/components/site-header/site-header.tsx` (the decorative mark)                         | `apps/web/docs/design/components.md`               |
| `apps/web/src/lib/site.ts` (a page's metadata replaces what it inherits)                            | `apps/web/docs/adding-a-tool.md`                   |
| `apps/web/src/tools/image-converter/core/__tests__/failures.test.ts` (stricter than the copy rules) | `apps/web/src/tools/image-converter/rules.md`      |
| `scripts/assets.py` (the 1320×990 floor written twice)                                              | `apps/web/docs/design/assets.md`                   |

The guard's own 50-line rationale is the ninth: it moved to
`docs/adr/0024-the-source-rule-guard-is-a-text-scan.md` before its comment
shrank (#319). The difference between 13 and 8 is classification under the
topic-and-mechanism test, not a missing move: the re-derived pass read the
remaining five as reasons the post-repair tree already states in the document
that owns their topic.

## The post-sweep baseline (2026-12-11)

The census is `pnpm census:comments` (`scripts/comment-census.mjs`). It walks
the surfaces the pointer check governs — `apps/web/src` without its generated
directory, `apps/web/e2e`, `apps/web/scripts`, `scripts`, and the five config
files — and prints comment lines, pointer comments and the longest comment block
per surface. It reuses the shared reader, so its comments are the check's
comments: a line counts once however many comments cover it, and a pointer
comment is a comment whose line range holds at least one `pointersOf` pointer.
It is a report, not a check: it exits 0, it is not in `scripts/gate.mjs`, and it
is not in CI. Its only exclusion is `apps/web/src/components/ui`; the pointer
check reads the same surfaces and the same exclusion. The report is
deterministic: two runs on the same tree print identical output.

The baseline run, after the review fixes:

| surface                         | comment lines | pointer comments | longest block |
| ------------------------------- | ------------- | ---------------- | ------------- |
| `apps/web/src`                  | 6921          | 204              | 26            |
| `apps/web/e2e`                  | 3000          | 25               | 28            |
| `apps/web/scripts`              | 8             | 0                | 8             |
| `scripts`                       | 167           | 9                | 9             |
| `.github/workflows/ci.yml`      | 35            | 7                | 1             |
| `apps/web/next.config.ts`       | 31            | 1                | 12            |
| `apps/web/playwright.config.ts` | 47            | 3                | 15            |
| `apps/web/vitest.config.ts`     | 20            | 1                | 8             |
| `lint-staged.config.mjs`        | 4             | 0                | 4             |
| total                           | 10233         | 250              | 28            |

The line-based count this replaces was approximately 9,777 comment lines across
267 files on the governed surfaces, and the pointer check reported 267 pointers
in 272 files when the sweep finished. The scanner count replaces the line count
at its first run: a block comment counts every line it covers, where the
line-based reading was an estimate, so 10,233 is the baseline from now on. After
#330 the check counts the census's own header and the shared reader's own file:
`pnpm check:comment-pointers` reports 269 pointers on stdout and 275 files
checked on stderr (#337); the reader carries no pointer, so the refactor moved
the file count only.

The baseline is a point in time, not a ceiling, and not a ratchet: nothing reads
it and no check compares against it. Escalation is a policy rather than a build
item. A quarter whose census shows **more than 10 % growth over the baseline**,
or **more than 20 % across two consecutive quarters**, triggers consideration of
a diff-scoped shape check — new comments only, report-only first, with a
decision record of its own. Until then the census is information.

## Open branches

- **The remaining note surface is governed, not swept.** The 107 paragraphs of
  ten lines or more that cite no document keep their current shape; the rule
  binds the next comment written there.
- **The non-export JSDoc mass is governed, not swept.** 6,734 lines sit in that
  bucket; this change gives it a verdict, and a later batch would apply it.
- **A pointer can resolve and still lie.** A document that renamed its subject
  or dropped the sentence passes the check; only a reader or a reviewer catches
  it. Green means "every cited path exists", never "the comments agree with the
  docs".
- **The check does not resolve a bare file name or a bare ADR id.** The rule
  says they are not paths; extending resolution to them would manufacture
  failures in prose that names a file in passing.
- **Regenerating the Primitive layer itself** stays the separate work it already
  was; this change only makes the directory safe to regenerate.

## Rejected branches, and why

- **Zero comments everywhere, as ADR-0022 did for the instruments.** The scripts
  had no export surface; `src/` has 626 exported symbols whose 4,399 JSDoc lines
  a caller reads, and the sample found none of them worth deleting.
- **Keep the reasoning in code and maintain it by hand.** ADR-0019's 27
  duplicated passages rotted twice; 129 of 150 pointer comments already
  duplicate a document, so a reason with two homes has two answers to "where do
  I edit it".
- **Require a pointer on every comment.** Only two of the 150 are pointer-only
  today; the rule would manufacture pointers, and the broken ones show the
  failure mode is a stale target, not a missing one.
- **A baseline or ratchet.** The repository has no baseline mechanism and its
  checks refuse to falsify on a red tree; a fifth kind of mechanism to avoid a
  decision is the sediment this change is about.
- **An oxlint rule.** The installed linter has no rule that can see "this
  restates the code"; its comment-named rules are content and style rules, none
  enabled here.
- **Leave JSDoc on non-exported symbols out of scope.** It is 42.5 % of the mass
  and mostly the mechanism sentence the rule keeps; excluding it would leave the
  largest bucket with no verdict.
- **Move the reasoning into the design doc set wholesale.** That set is Chinese
  and UI-shaped; a comment's reader is standing at a line of TypeScript, and the
  reader cut sends each sentence to the home that is already the right one.
- **A comment-length check, a JSDoc generator, or JSDoc tags.** Each is a
  mechanism the repository does not have and no reader asked for; the shape rule
  is held by the skill and by review.

---

# Quiet site copy — Tool-page descriptions, the footer promise, and helper text (2026-12-15)

## The question

The owner wants the interface to stop talking: remove the homepage's one-line
site description, replace the footer's long promise with 本地运行 plus one icon,
and remove the one-line description from every Tool page while keeping it on the
Tool Card. The same complaint reached the small print inside the Tools, and the
owner asked for the empty-state, disabled-reason and word-meaning copy to be
rewritten in a terse, imperative, non-conversational voice. The spec is issue
**#339**.

## Settled branches

1. **The homepage keeps its metadata sentence, not its visible one.**
   `siteDescription` stays the default metadata and share-card description; only
   the paragraph under the site name is removed. No replacement tagline.
2. **The footer is one site-level surface.** Every route that shows the default
   footer gets the same mark: the bold Phosphor shield-check glyph,
   then 本地运行, at 14px in a 6px gap, inline in the existing 12px/1.4 dimmed
   line, with no pill or border, and the glyph hidden from assistive technology.
3. **The editor page keeps its exception, in one sentence.**
   文档在本机，插入的图片上传到本站。replaces the long exception; the badge
   never appears there. ADR-0021's decision stands.
4. **A Tool page shows no description.** The Tool page shell stops rendering
   `ToolMeta.description`; the Tool Card keeps it, and the page metadata and
   share card keep it. The Registry contract is unchanged.
5. **The homepage header has no description.** The site name and the Tool Cards
   are the homepage's content above the footer.
6. **Tool-internal copy is split by function.** Delete the explanatory copy
   (category A: action-point promises, section explanations, drag hints). Keep
   word-meaning hints (B), empty states and disabled reasons (C), states, errors
   and progress (D), and controls (E). B and C are rewritten under the new
   voice; the approved table is in #339. The editor's body placeholder
   becomes 输入 `/` 插入内容; the hidden undo, redo and block disabled reasons
   are rewritten too; the title placeholder stays.
7. **The copy rule is part of the agent context.** A sentence a visitor reads
   stays as short as its one fact allows, uses the imperative where there is an
   action, states the fact where there is none, and carries no conversational
   filler. The rule lives in the owning copy design doc, with a pointer from the
   always-loaded agent rules; the checklist names it.
8. **The READMEs move with the homepage.** The homepage screenshot is
   regenerated from a production build, and both alt texts describe the new
   homepage.
9. **The test seam is the existing browser gate.** One new site-shell spec on
   the production build holds the shell copy; the existing Tool copy unit tests
   are updated, not replaced; no new instrument claim. The owner confirmed this
   seam.

## Open branches

None.

## Rejected branches, and why

- **Only the homepage gets the footer mark.** The footer is one site-level
  surface and the old promise was site-wide. A second footer style would be a
  second promise for the same site.
- **The badge on every page, including the editor.** The editor page really
  uploads inserted images. Replacing its exception with 本地运行 would make the
  page lie; the exception stays on that route.
- **Keeping the old footer sentence.** It is the long copy the owner asked to
  remove, and it repeats the per-page promise.
- **Removing the exception altogether.** The editor page would lie about the one
  thing it does differently.
- **Changing `siteDescription` and the share card with the homepage.** The owner
  asked to remove the visible homepage line; metadata and share cards keep the
  sentence that describes the site.
- **Keeping the description on the Tool page.** The Tool Card is the one place
  for the one-line description; repeating it under the title pushes the Tool
  down.
- **Deleting the functional feedback too.** Counts, progress, failures, saved
  and upload states, and control labels are how a visitor knows what happened
  and can act. Only the explanatory copy goes.
- **Rewriting the kept helper copy in a conversational voice.** The empty
  states, disabled reasons and word-meaning hint are the copy the owner asked to
  make terse and imperative; the old 请, 吧 and full-sentence explanations were
  the problem.
- **Making every disabled reason an imperative.** Where the state has no action
  (the top or bottom of the block list, a browser that cannot read fonts), the
  sentence states the fact. The rule is imperative where an action exists.
- **A new automated copy check.** The owner asked for the rule in the agent
  context, not a mechanism. The rule is held by the agent context, the owning
  copy doc, the checklist, and review.
- **A badge or pill surface.** The footer is a quiet last line; a bordered pill
  would pull more attention than the sentence it replaces.
- **A longer editor exception that explains the exports.** The short sentence
  says both facts the page needs: the document stays local and the pictures
  upload. The export detail is not needed to make the page truthful.
- **A new decision record.** Wording and information hierarchy are reversible
  and sit inside existing decisions (ADR-0005, ADR-0021). The tree is recorded
  here; the approved copy and the test seam are in #339.

---

# Cover uploads — how the three file controls are drawn, named and confirmed (2026-12-15)

## The question

The owner asked for three fixes on the Cover Generator's file uploads: the text
inside 上传图标, 背景图 and 上传字体 — the browser's own
"选择文件 未选择任何文件" — is not centered in its box and should be, that
wording should become one phrase, and the 背景图 block's own text should be
centered too. It read as styling. The first fact made it a shape decision: that
sentence is the platform's, drawn inside `input[type=file]`, and no CSS changes
what it says — so the wording can only change by not drawing the platform's
control at all. The shape then decided the copy, the feedback after a pick, and
what the hit-area instrument reads. The tree settled in three rounds; its spec
is **#341**, and every branch sits inside a decision the repo has already taken.

## Settled branches

1. **The shape is #164's**: a real `<Button variant="outline">` whose text is
   the action, plus an `sr-only` `<input type="file">` beside it. The input
   keeps its id, so its name stays the `Field`'s `<label for>`; the button's
   name is its own text. `w-full` and `h-11`, and `.cover-field` with
   `.touch-target` moves from the input to the button.
2. **The three buttons say different things** — 选择图标, 选择图片, 选择字体 —
   and the middle one names the file it picks rather than the block it sits in
   (选择背景图 would repeat the label above it). The session had
   recommended 选择文件 three times; the owner took the differentiated wording,
   and it is the better answer for one reason: #164's shape gives the button its
   own name, so three buttons reading 选择文件 would be three indistinguishable
   controls in the accessibility tree, while the label above each is attached to
   the input and not to the button.
3. **The 背景图 block's contents are one centered column** inside the dashed
   box: its label and its button. The box stays the drag target, keeps
   `.add-files-button` (50px with a finger), and 清除 stays outside it.
4. **A pick is confirmed by a bare file name** under each control —
   `text-sm text-muted-foreground`, truncated — present only while that block
   holds a file, and removed with the background when 清除 resets it. The font
   block shows the file name rather than the family because the family is
   derived from that name (`use-cover-fonts.ts`), so a second string would be
   the same fact written twice.
5. **The instrument's reading follows the visible control.** `.cover-field` and
   `.touch-target` move to the button; `.cover-background-input` stays on the
   real input, which is the `fileInput` hook that sets a file through CDP, the
   locator both gate specs use, and the node `drop-zone-pointer` used to
   measure; that claim now reads `.add-files-button` (≥50 with a finger, ≥44
   with a pointer) rather than a height it can no longer see. Instrument edits
   go through the `instruments` skill.
6. **The owning docs move in the same commit**: `components.md`'s #130 bullet (a
   file input's 44px and its marker) and #164 bullet (which Tools carry the
   button-plus-hidden-input shape), and the Tool's own `rules.md`. ADR-0018 is
   untouched: this is a third use of the answer it recorded, not a new decision.
7. **The gate gains the action the shape creates**: pressing each visible button
   opens the file chooser, the claim `e2e/interaction.spec.ts` already carries
   for image-converter. The two `setInputFiles` locators keep working as they
   are, because `sr-only` leaves a real input that can be set.

## Open branches

- **The 系统字体 picker's placeholder is also 选择字体** once its list has
  arrived. Left alone: the two controls carry their own labels above them
  (上传字体and 系统字体) and no check reads that placeholder in its enabled
  state. If a visitor ever confuses the two, the repair is the placeholder, not
  the button.
- **Each block now has two tab stops** — the button, then the hidden input.
  #164's comment keeps the input focusable on purpose, for a screen reader's own
  file-picking path, so it stays until a keyboard walk says the invisible stop
  costs more than that path buys.

## Rejected branches, and why

- **CSS on the native input** — `::file-selector-button` grown to fill the box
  and the host's text made transparent. It hides the chosen file's name with the
  same rule, and it bets on the UA widget's internal layout; the `globals.css`
  rules written for the platform restyle a range's own parts, they never erase
  the platform's text.
- **A `<label for>` as the control.** One tab stop and a visible focus ring
  through `peer-focus-visible`, but it is a second upload shape on the page with
  the most of them, and buying a focus ring that way means amending both
  `components.md` and ADR-0018.
- **Keeping the platform's file name as well.** It is the browser's own text
  inside a control the page would no longer draw.
- **The button's text becoming the file name.** Unbounded length in a 320px
  column, and a control whose name changes with state — the reason Image to PDF
  recorded for its own main button.
- **Dropping the three labels.** The 背景图 block's settled shape keeps its
  label inside the box, and the labels are what name the three `sr-only` inputs.
- **A prefix on the confirmation line** (已选：…). One fact, one sentence, and
  the site's file rows elsewhere show the name bare
  (`apps/web/docs/design/copy.md`).
- **Writing the picked name into the composition.** It is view state of a
  control, not a field of the cover; the composition's hook has no reason to
  learn it.

---

# Cover fonts — why the two font routes missed the cover, and what each needs (2026-12-15)

## The question

The owner reported two defects after using the Cover Generator's fonts: a local
system font — 851MkPOP — could not be used at all, and a font uploaded as a file
appeared in the preview but not in the exported PNG. Asked to audit the font
route end to end, the session found each defect at a different layer. A family
name written bare into CSS is dropped when it is not a CSS identifier (851MkPOP
leads with a digit). An uploaded face is registered only in the page's own font
set, and the capture embeds a font only when it finds a CSS `@font-face` rule, a
face it created itself, or a face passed to it explicitly. The same route
carried a latent collision — an uploaded face's family, derived from the file
name, can equal a system family — and a README experiment record that claimed
the automatic embedding that does not happen. The tree settled over two rounds;
its spec is **#346**.

## Settled branches

1. **The family reaches CSS quoted, always.** One pure helper in the Tool's core
   emits the family as a quoted, escaped string; the composition keeps the bare
   family; the helper is applied where the text style is built, in the preview
   and the exported element alike. Quoting is unconditional rather than
   conditional on the name looking unsafe: a system family named like a CSS
   generic keyword is then that family, not the keyword.
2. **No family is filtered out of the picker**, and none is marked CSS-safe:
   with quoting, every family the browser reports is usable, so a list would
   only be a second rule to maintain.
3. **The uploaded face reaches the capture through the library's explicit font
   option.** The preview keeps the page's font-set registration (the path that
   works under the site's `font-src`), and the export hook receives the face
   (family plus a data URL of the bytes) as a parameter and passes it in the
   capture's `localFonts` option. No CSP change; no CSS `@font-face` rule
   inserted into the page.
4. **Uploaded families are internal, per upload.** Not derived from the file
   name: the file name is the confirmation line already, and a derived family
   can equal a system family (a page face then shadows the machine's) or a
   previous upload. The name is shown nowhere; the 系统字体 picker's
   chosen-value logic is unchanged.
5. **The gate proves the export equality, not mere difference.** Exporting with
   an uploaded font is byte-identical to exporting with the same font chosen
   from the system list. A "differs from no font" test was rejected after a fact
   made it toothless: in the broken build the uploaded-family export falls back
   to the browser's default family while the no-font export uses the site stack,
   so those two differ whether or not the bug is there. The test takes a regular
   local face's bytes through the existing Local Font Access grant (no font
   enters the repository) and picks a family whose rendering differs from the
   browser's fallback for an unknown family, so the equality cannot hold by
   coincidence.
6. **The unit seam carries the quoting.** A pure helper and its Vitest tests
   cover digit-leading, spaced, CJK, quoted and backslash names.
7. **The records are corrected in the same change.** The README's experiment
   record says the old evidence only showed that text was drawn, not which font
   drew it, and that the face must be passed to the capture explicitly; the
   Tool's rules record quoting, the internal family and the export route. No
   site-level doc or CSP moves.

## Open branches

- **The uploaded face's descriptors stay at their defaults.** A face created
  from bytes carries normal weight and style; a variable font's weight axis and
  a bold-only file used at another weight are not exercised, and the gate's
  equality relies on a regular local face for that reason.
- **The README experiment record is corrected, not re-run as a new recorded
  experiment.** The grilling's checks (CSS support, the capture's font option, a
  machine font in the captured image) are evidence for this note; the README
  keeps its experiment numbering and says what the old one could and could not
  show.
- **Whether the picker should name the uploaded family.** Unchanged: while an
  upload is in force the picker shows its placeholder and the confirmation line
  shows the file's name. Not asked for here.
- **Whether the capture is given the uploaded face only while the composition
  uses it or unconditionally.** The library embeds only the families the
  captured subtree uses, so either wiring is correct; the implementation picks
  the simpler.

## Rejected branches, and why

- **A CSS `@font-face` rule with a `data:` URL and `font-src 'self' data:` in
  the site's CSP.** It would work, and it is the library's own embedding route,
  but it loosens a site-level content security policy the page does not need
  loosened, and it changes the preview path too.
- **A capture-time injected `@font-face` style.** No CSP change and no option,
  but the same fact (the face the page holds) is written twice, and the capture
  would silently lose it again if its stylesheet scan changed.
- **Keeping the file-name-derived family.** It exposes a system family to
  shadowing, and lets a second upload with the same base name replace or compete
  with the first.
- **A list of CSS-safe families in the picker.** Filtering names to those the
  old code could use is fixing the symptom in the UI; quoting makes every name
  usable.
- **Embedding system fonts too.** The capture already renders a machine family
  chosen by name (verified with a system family against an unknown one), so
  embedding their bytes would buy nothing.

---

# Image converter formats — five cards in one row (2026-12-16)

## The question

The owner asked whether the five format cards under 2. 转换为 on the Image
Converter could sit in one row, so a visitor would not have to scroll down to
convert an image. The page stacked them in a column. On the production build one
card is 86px tall and the formats region 532.09px; at 1280×900 the 转换 button's
bottom sat at 1007.67px before a file was added and 1120.67px after one, below
the 900px viewport. One row would take the region to 124.09px and save 408px.
The tree settled over three rounds; the spec is **#348**.

## Settled branches

1. **The acceptance state is the first desktop screen with one file.** 1024×900,
   1280×900 and 1440×900, one file added, before conversion: the five cards and
   the 转换 button are inside the first screen. Scrolling with results or many
   files, and every phone or tablet state, is outside this criterion.
2. **One row of five is the required shape.** The five cards become one row of
   five equal-width cards; the row is the request, not one possible means. If it
   conflicts with the first-screen criterion, the session returns to the
   criterion rather than quietly changing the shape.
3. **The interaction is unchanged.** The cards stay multi-select checkboxes; a
   source image can go to several targets at once; a click toggles a card and
   never starts a conversion; 转换 remains the only action that starts a Batch;
   WebP still starts selected.
4. **The card is unchanged.** Checkbox and full label with extension on one
   line, the 44px label and its hit-area overlay, 20px padding, hairline border,
   8px radius and selected ink border; the order PNG, JPEG, WebP, AVIF, BMP;
   equal widths and the 16px gap.
5. **The row starts at 1024px.** From 1024px up the five cards are one row;
   below it the current vertical stack stands unchanged (no two-column, no
   horizontal scroller, no smaller cards). The unchanged cards fit from about a
   899px viewport (914px with a 15px scrollbar) and fail at 768px (60.40px of
   label space against the shortest 65.69px label); 1024 is the smallest
   standard breakpoint above the fit with the card untouched.
6. **Only the formats region changes.** The file list, action row, progress,
   errors, results, downloads, counts and copy are untouched. No list cap and no
   sticky action row; many files or results can still push the button below the
   first screen.
7. **The guard is one new page-level Claim in the hit-area instrument.** At its
   existing 1024×900 case for this page, in its existing prepared state (one
   file added, one conversion run), it reads that the five cards share one top
   edge (±1px), have strictly increasing left edges in the declared order, and
   that the 转换 button's bottom is inside the 900px viewport. It joins the
   Claim and falsification rosters: forcing the cards back into a stack turns it
   red. The 1280×900 case follows from the 960px column and the same viewport
   height. The gate's existing format-card clicks stay as the behaviour half; no
   new gate assertion, and no unit test, because no pure code changes.
8. **The rule lives with the Tool, and the Claim's rule with the instrument.**
   Its rules document records the row, the 1024px start, the unchanged card and
   the stack below, and calls one card a 格式卡 rather than a 格式行; this tree
   is the record and the spec is its output. The new Claim's exit-1 rule lands
   in the hit-area instrument's design module
   (`apps/web/docs/design/instruments.md`) and its skill references, because
   `.agents/skills/instruments/references/adding.md` § A Claim step 7 and
   `docs/adr/0022-the-instruments-knowledge-lives-in-a-skill.md` require it.
   Only the visual and layout design rules, ADRs, the README contract, the CSP,
   package dependencies and the CI step stay untouched; the Claim rides the
   instrument's existing CI run.

## Open branches

None.

## Rejected branches, and why

- **Keeping the stack and letting the visitor scroll.** The height is the format
  list's, and removing that scroll was the request.
- **Tightening the column's gaps instead of making a row.** It keeps the
  required shape out of the page and would still leave five rows to read.
- **Clicking a format card to convert immediately, or single-select.** It loses
  multiple targets per source, a capability that existed; the owner kept the
  checkbox and 转换 model.
- **A compact card (less padding, no extension, a checkbox above the label).**
  The unchanged card fits at 1024px, so the restyle would buy nothing there; it
  would only be needed to start the row earlier.
- **Starting the row at 768px.** The labels do not fit (60.40px for a 65.69px
  shortest label), and it would force the card to change and contradict the
  chosen stack below the row.
- **Starting the row at 1280px.** The 1024×900 acceptance and the 1024×900 Claim
  would both lose the row.
- **A custom breakpoint at the measured fit threshold (about 900px).** It would
  leave the site's standard steps and give the row almost no breath at its first
  width; 1024, the next standard step, is the start.
- **One row at all widths.** Phones cannot hold five cards; it would take the
  card anatomy apart for a state outside the criterion.
- **A two-column fallback below 1024px.** It is a second arrangement to build
  and maintain, with no requirement asking for it; the current stack is safe.
- **A horizontal scroller inside the format region on narrow screens.** It
  replaces a vertical scroll with a horizontal one and introduces the one
  overflow the site's instruments guard against.
- **Moving 转换 above the formats, making the action row sticky, or capping the
  file list.** Those are other ways to keep the button in view; the owner chose
  the row and accepted that many files and results still scroll.
- **A gate assertion with toBeInViewport.** Geometry belongs to the instruments
  by the repo's tier split; the gate keeps the behaviour half.
- **No automated guard.** The layout is exactly what a later change would
  silently regress, and the instrument already visits this page at 1024×900 in
  the right state.
- **A new unit-test seam.** No pure code changes.
- **Adding 1280×900 to the instrument's cases.** The content column is max 960px
  and the viewport height is the same; a new case would multiply every page's
  claims for no new reading.
- **A site-level rule or ADR.** This is reversible and Tool-scoped; the Tool's
  own rules hold it.

---

# Global sidebar — the homepage becomes Category pages (2026-12-16)

> _Superseded in part (2026-12-16):_ the desktop shell's geometry was replaced
> by `Desktop shell — a flush sidebar and a full-width content area` below. The
> Category model, routes, sidebar contents, collapse behaviour, shell note and
> footer removal keep their decisions; the 1212px centred shell, 220px sidebar,
> 32px gap, fixed 960px content and the fixed content-on-collapse are replaced.

## The question

The owner asked for the homepage to be redesigned: add a collapsible left
sidebar listing the Categories, and show one Category's Tools at a time instead
of stacking every Tool on one homepage. The explicit demand was extensibility
and maintainability, so adding or changing parts later stays cheap. The tree
settled over five rounds on the same day; the spec is #351.

## Settled branches

1. **The sidebar is the site's shell.** It is on every route, Tool pages
   included, so a visitor moves between Categories from the sidebar rather than
   through the old `返回首页` → open a Tool detour. The Tool page's `返回首页`
   row is removed; the shell is the navigation. The 404 page keeps its one exit
   button and gains the same shell.
2. **Categories are declared, flat and single-membership.** A Tool belongs to
   exactly one Category; Categories do not nest. The Category definitions and
   the Tool Registry are the two sources: the sidebar lists the definitions, the
   Category pages and the sitemap read both, and the landing-Category choice
   needs both. Adding a Tool stays one `meta` field plus its registry import;
   adding, renaming, reordering or re-iconing a Category is one definition
   entry. The six definitions, in order, are 开发工具 `dev`, 转换工具
   `convert`, 媒体工具 `media`, 生活工具 `life`, 办公工具 `office`, 实用工具
   `utility`.
3. **Membership.**
   转换工具 holds 图片格式转换 and 图片转 PDF; 媒体工具 holds 封面生成器; 办公工具 holds 富文本编辑器; 开发工具, 生活工具 and 实用工具 are
   empty. All six are listed even when empty; an empty Category page shows its
   title and “这个分类还没有工具。”.
4. **The landing Category is the first non-empty one, and `/` redirects to it.**
   With all six listed, `/` goes to the first Category that holds a Tool
   (currently 转换工具); an empty Category is still clickable. When every
   Category is empty, `/` lands on the first Category's empty page.
5. **A Category is a static route.** `/categories/<slug>` is generated for each
   Category; only `/` is a redirect. There is no client-side tab state and no
   query parameter: a Category page is directly addressable, survives refresh
   and the back button, and renders without JavaScript.
6. **The sidebar lists Categories only.** No Tool names: the Category page is
   the one place that lists a Category's Tools. On a Tool page its Category's
   entry is active; on a Category page that page's entry is; on the 404 no
   Category is active. Active state uses the site's non-colour treatment,
   because colour carries error only.
7. **The left column stops below 1280px.** From 1280px up the sidebar sits to
   the left of the unchanged 960px content column. Below 1280px the Categories
   become a horizontal bar above the content, so the 1024 and 768 readings (the
   image converter's format row, the editor's reading measure) are not reopened.
   The narrow bar is not sticky; the Tool pages' own pinned toolbars already own
   the top of the viewport.
8. **Collapsing is an icon rail.** Every Category has a Phosphor icon (开发工具
   `code`, 转换工具 `arrows-left-right`, 媒体工具 `image`, 生活工具
   `coffee`, 办公工具 `briefcase`, 实用工具 `wrench`). Expanded entries show
   icon and name; collapsed entries show the icon alone, with an accessible name
   and a title, and a click goes straight to that Category page. A separate
   toggle expands and collapses. The first visit is expanded; the collapsed
   state is remembered in this browser. There is no visible 分类 heading and no
   per-Category Tool count; the narrow bar keeps icon and name and wraps when it
   must.
9. **The wide sidebar is a sticky, full-height column.** It starts below the
   header and pins to the viewport top. Only the Category area scrolls if it
   ever grows; the shell note sits at the viewport bottom.
10. **The footer is removed; the shell note takes its place.** The default line,
    shield icon + 本地运行, lives at the bottom of the wide sidebar; on
    `/tools/rich-text-editor` that spot shows
    “文档在本机，插入的图片上传到本站。”. Below 1280px neither is shown at all:
    the owner accepted that a phone never sees the shell claim, and ADR-0021's
    footer consequence is amended when this lands. With the sidebar collapsed
    the note shows its icon alone (the shield, or a distinct icon on the editor
    route), with the sentence in its accessible name and title; expanding shows
    the sentence.
11. **The header spans the shell and the hero goes.** From 1280px up the
    header's inner width follows the sidebar-plus-content shell, brand at the
    far left and the scheme switch at the far right; below 1280px it stays
    960px. The site-name hero is removed: a Category page's h1 is the Category
    name, a Tool page's h1 is the Tool title, and the site name stays in the
    header wordmark.
12. **The visual language is unchanged.** Warm monochrome, hairline containers,
    the 8px/4px radii, the Tool Card and the type scale stay. Only the shell,
    the navigation and the page organisation move.
13. **An ADR records it.** The decision record is
    `docs/adr/0025-a-global-sidebar-and-category-pages.md`; it names the
    rejected alternatives below and amends ADR-0021's footer consequence.

## Open branches

- **Implementation-level details.** The exact sidebar width (a 220px column and
  a 32px gap were the arithmetic used in the discussion, not a settled rule),
  the toggle button's shape and position, the active-item treatment and the
  collapsed icon for the editor exception are left to the implementation. They
  must keep the content column at 960px from 1280px up and follow the design doc
  set; the design doc set, the Instruments and the gate are updated when the
  shell lands.
- **ADR-0021's consequence** still describes the footer as the carrier of the
  editor's exception; the new ADR records the amendment.

## Rejected branches, and why

- **A homepage-only sidebar**, or a sidebar that leaves Tool pages as they were.
  The owner's stated purpose was moving between Categories from the sidebar, and
  Tool pages are where most of the time is spent.
- **Client-side Category state, or `?category=`.** It would be one page with
  hidden sections, losing direct URLs and the no-JS render; the query route also
  breaks the site's static rendering.
- **Nested Categories, a Tool in more than one Category, a Category-side list of
  Tools, or Tool names inside the sidebar.** One Category per Tool and a flat
  list keep one source per fact; the Category page stays the one place Tools are
  listed.
- **Listing only the Categories that hold a Tool.** That was my first
  recommendation; the owner wanted all six definitions visible from the start.
  `/` still lands on the first non-empty one rather than on an empty page.
- **The literal first listed Category as the landing page.** It would open
  on 开发工具 with no Tools while any Category is non-empty.
- **Keeping the left column at 1024–1279px** (with the content column shrinking,
  or as a 64px icon rail). The 1280px start exists to keep the declared 960px
  column and the 1024/768 measurements.
- **A drawer on narrow screens, or a vertical list above the content.** The
  owner chose the horizontal Category bar.
- **A sidebar that hides completely, or one that only gets narrower without
  icons.** The owner chose the icon rail.
- **Not remembering the collapsed state; or starting collapsed.** The first
  visit shows icons and names.
- **A pinned narrow Category bar.** It would compete with the Tool pages' own
  sticky toolbars.
- **Keeping the footer, or keeping a footer-like line only below 1280px.** The
  owner cancelled the footer outright and accepted that the shell note, and so
  the editor exception, is absent on narrow screens. This is the tree's one
  deliberate silence, not an oversight.
- **Moving the editor exception into the editor page** while the shell keeps
  `本地运行` everywhere else. The exception stays with the shell, as ADR-0021
  placed it; only its carrier moves.
- **Keeping the site-name hero, a visible 分类 heading or per-Category counts.**
  The header already names the site and the Categories name themselves.
- **Keeping the Tool page's `返回首页` row**, retargeted to its Category or not.
  Two navigation affordances for one move.
- **A header kept at 960px**, aligned to the content column or centred over the
  viewport. The wide shell's top line belongs to the whole shell.
- **The other URL shapes** (`/c/<slug>`, a root-level `/<slug>`, and `/`
  rendering the default Category without redirecting). The last duplicates one
  page at two addresses; root-level slugs would collide with future routes.
- **A visual restyle alongside the new shell.** The owner kept the current
  design language and the Tool Card.
- **Reopening the upload decision in ADR-0021.** This tree moves the sentence
  that states the exception; it does not change what the editor uploads.

---

# Desktop shell — a flush sidebar and a full-width content area (2026-12-16)

> _Superseded in part (2026-12-17):_ the shell geometry was replaced by
> `shadcn Sidebar replaces the hand-drawn sidebar` below: the shell adopts
> shadcn Sidebar's default layout — 768px breakpoint, fixed full-height sidebar
> from the viewport top, 16rem/3rem widths, the header in the main column and a
> mobile Sheet. The 1280px breakpoint, full-width header, 250px/64px widths,
> sticky-below-header sidebar and horizontal Category bar are replaced. The
> Category model, routes, sidebar contents, shell note copy and page content
> width rules keep their decisions.

## The question

The owner said the desktop shell did not match the intended layout: the landing
Category page left a whole empty column on the left, the site mark sat inside
the centred 1212px shell, and the sidebar did not fill the left edge. The
desired desktop layout was the one at `https://www.sodatool.com/more`: a header
across the viewport with `icon + 马库斯的大书箱` at the far left, a left sidebar
touching the left edge and filling its area, and the rest of the width as the
Tool content area. The tree settled on 2026-12-16 in two rounds; the spec is
#358.

## Settled branches

1. **The shell spans the viewport at 1280px and up.** The header runs the full
   width, not a 1212px box; the brand link starts at the far left and the
   colour-scheme switch at the far right. The Category sidebar begins at the
   viewport's left edge below the header, is 250px wide (not 220px), and is
   followed directly by the main area: no centred outer box and no gap between
   the sidebar and the content. The existing vertical behaviour stays: the
   header does not stick, the sidebar is sticky and full-height, only its
   Category list scrolls, and the shell note stays pinned to the viewport
   bottom. Below 1280px the existing narrow shell is unchanged — the Category
   bar above the content and the 960px column.
2. **Category pages use the remaining width.** At 1280px and up their 960px cap
   is removed; the h1 and Tool Card grid begin at the main area's left content
   edge and the content area fills the rest of the viewport. The 960px content
   column is no longer a site-wide invariant; it remains the width of a Tool
   page's own 960px column.
3. **Tool pages and the 404 keep a 960px column, left-aligned.** Their inner
   layouts and the Tool-specific measures (including the editor's 720/678
   reading measure) are unchanged. Inside the new main area the 960px column
   starts at the same left content edge as a Category page instead of being
   centred; it does not stretch to fill the window.
4. **Sparse Category pages keep a readable card width.** The Tool Card anatomy
   is unchanged. A card has a maximum of about 560px and a readable minimum
   width for its cover-and-text row; cards align left and wrap into more columns
   when a Category has enough Tools. A Category with one or two Tools leaves the
   unused right-hand space empty rather than stretching a card into a banner.
   The content area is full width; the cards do not have to be.
5. **Collapsing reflows the content.** At 1280px and up the collapsed rail is
   still 64px; the main area takes the freed width and a Category grid reflows
   into it. A Tool page's 960px column moves left with the main's left edge. The
   shell note, toggle name, persisted state and pre-paint application keep the
   behaviour they already have.
6. **Only the layout is borrowed from the reference.** There is still no
   `/more`-style all-Categories page: one Category per page, six Categories, the
   existing Tool Cards, no search, breadcrumb, counts, `HOT` labels, login or
   favourites. The visual language is unchanged. `/` remains the redirect to the
   landing Category; the site has no homepage.
7. **The sidebar is 250px wide.** The owner chose the reference's width over the
   earlier 220px. The 64px collapsed rail is unchanged.

## Open branches

- **Implementation values.** The exact minimum card width (about 480px is the
  starting measure), the horizontal padding shared by the header, sidebar
  entries and content, and the column thresholds are fixed when the design doc
  set and the Instruments measure them. The 1280px case and the fingerprint
  baseline have to be read again; the 1024 and 768 readings stay.
- **A Tool that later wants more than 960px.** Its own rules and measure would
  decide that; this tree only keeps the existing 960px columns.

## Rejected branches, and why

- **Keeping the centred 1212px shell, 220px sidebar, 32px gap and fixed 960px
  content.** Rejected: those are the empty left column and the fixed-width
  content the owner rejected; at 1440px they also leave the sidebar off the
  viewport's left edge.
- **Keeping 960px content on Category pages, centred in the new main area.**
  Rejected: the Category pages are the pages whose content should use the new
  width.
- **Stretching Tool pages to the remaining width.** Rejected for this change:
  their internal layouts and measured reading widths are not redesigned. A
  Tool's own rules may reopen this later.
- **Centring the 960px Tool column in the new main area.** Rejected: the owner
  chose left alignment, so Tool page titles and content line up with the
  Category page's left content edge.
- **Stretching sparse Category cards to fill the row** (one Tool as a 1158px
  banner, two Tools as 811px cards at 1920px). Rejected for the card's maximum
  width.
- **Redesigning the Tool Card for reference-like density** (compact cards with
  three or four columns at 1440px). Rejected under "borrow only the layout"; the
  Tool Card anatomy stays.
- **Keeping the content fixed when the sidebar collapses**, leaving the 186px
  gap. Rejected: it recreates the empty column the change removes.
- **Lowering the breakpoint below 1280px.** Rejected because it would reopen the
  1024 and 768 instrument readings.
- **Adding search, breadcrumbs, counts, `HOT` labels, login or favourites from
  the reference.** Rejected: only the layout is borrowed.
- **An all-Categories `/more` page, or restoring a homepage.** Rejected: the
  site keeps one Category per page and `/` stays a redirect.
- **Keeping the sidebar at 220px.** Rejected by the owner, who chose the
  reference's 250px.

---

# shadcn components first for UI/UX (2026-12-17)

## The question

The owner asked for a standing UI/UX rule in the system context: in ordinary,
non-essential work, build UI pages from shadcn's official components and its
official skill first, and hand-draw only second. The question was how to bound
"official" and "non-essential", how far the rule reaches into existing UI and
the site's recorded exceptions, how it relates to ADR-0018 and
`The editor's menus against the shadcn registry`, and where the rule and its
future additions live.

## Settled branches

1. **Official components are the registry's `components/ui` Primitives.** Blocks
   are composition references, never copied wholesale, and community registries
   are not "official".
2. **The official skill is the entry point.** Any UI page, control or
   interaction work starts by loading the repository's `shadcn` skill
   (`.agents/skills/shadcn/SKILL.md`) and checking the official registry; the
   skill's `search` / `add` / `docs` flows go through this machine's wrapper. A
   generated Primitive is not hand-edited; a necessary deviation is recorded
   where `apps/web/docs/design/components.md` already sends it.
3. **Hand-drawing is a closed, recorded exception.** It is allowed only when (a)
   no official component covers the behaviour or structure, (b) the official
   component conflicts with a recorded site rule — the warm monochrome language,
   hairlines, radii, the 44px hit area, native semantics or self-hosted assets —
   (c) the work is the page shell, layout or non-interactive semantics rather
   than a control, or (d) the surface must run outside React, must not take
   focus or carries editor-owning geometry. The reason is written in the owning
   design doc or the Tool's `rules.md`; no per-change approval is needed and the
   normal PR review is the gate.
4. **The rule is prospective.** It applies to new or changed UI only; existing
   hand-drawn surfaces stay until a change touches them, and are then
   re-evaluated under the rule.
5. **The default does not overturn the records.** ADR-0018's "a Primitive that
   is the wrong tool is not used at all" and the editor-menu tree's "registry
   guidance is the shape default; this repository's records are the constraints"
   stand. No new ADR.
6. **Its homes are fixed.** The root `AGENTS.md` gains a `## UX/UI` section
   between `Conventions` and `Gotchas` with the binding short rules; the full
   rule, reasons and exception records live in
   `apps/web/docs/design/components.md`; `apps/web/docs/design.md` names the
   `shadcn` skill among its protocols and routes component selection to the
   component module; this tree records the decision. Later UX/UI rules add one
   line to the `## UX/UI` section first, and update the owning design doc where
   one is needed; the long rule is not copied into both places. The existing "UI
   work follows the design doc set" convention stays.

## Open branches

None.

## Rejected branches, and why

- **Official blocks or community registries as the first choice.** Blocks are
  compositions rather than Primitives, and a community registry is not official;
  both would reopen the component layer ADR-0018 settled.
- **Silent hand-drawing, or an owner approval per hand-drawn surface.**
  Rejected: silence loses the reason the next reader needs; asking for an
  approval each time makes the default unusable. A recorded reason and normal
  review are the gate.
- **Migrating the existing hand-drawn shell, sidebar, Tool Card, format cards
  and editor menus now.** Rejected as scope: the rule decides future work, and
  the recorded geometry and menu reasons stand until a change touches them.
- **Official components even where a recorded site rule makes them wrong.**
  Rejected: the repository's records remain the constraints; the rule is a
  default-first order, not a repeal of ADR-0018 or the editor-menu tree.
- **The rule only in `AGENTS.md`, or only in the design doc set.** Rejected: the
  always-loaded context needs the binding rule, while the design doc set owns
  the reasons, exception records and measurements; each links to the other.

---

# shadcn Sidebar replaces the hand-drawn sidebar (2026-12-17)

## The question

The owner no longer accepts the hand-drawn Category sidebar and asked for the
official shadcn Sidebar to replace it. The question was which Sidebar base and
layout to use, how far the current shell geometry and narrow-screen Category bar
give way to shadcn's defaults, what happens to the site's tokens, icons, hit
areas, state and accessible names, and how the browser gate, Instruments and
records follow. Its spec is #363.

## Settled branches

1. **The official Radix Sidebar replaces the hand-drawn markup.** It is
   installed through the repository's `shadcn` skill and machine wrapper, with
   the official primitives it requires. The Base UI variant is not adopted; the
   site keeps one component layer.
2. **The site's primitive records and icons survive the install.** The generated
   Sidebar's lucide imports become Phosphor literal icons, no `lucide-react`
   dependency is added, and the existing recorded changes in `button`,
   `separator` and `input` are reconciled rather than overwritten. Necessary
   deviations from generated files are recorded in the component design rules.
3. **The shell adopts shadcn's default layout.** From 768px (`md`) the sidebar
   is fixed at the viewport's left edge for the full viewport height; it is
   16rem expanded and a 3rem icon rail collapsed. `SidebarProvider`, `Sidebar`
   and `SidebarInset` compose the shell; the header moves into the main column,
   the trigger sits at its left, and the shell note stays in `SidebarFooter`.
   Below 768px the sidebar is shadcn's mobile Sheet, opened by the header
   trigger and closed on Category selection or dismissal. The 1280px breakpoint,
   full-width header, 250px/64px widths and the horizontal Category bar below
   1280px are removed.
4. **The site's visual language and accessibility stay.** Sidebar theme
   variables map onto the existing warm monochrome tokens, hairlines and radii.
   The 44px hit-area floor, Phosphor icons, Category accessible names,
   `aria-current`, `title` in the collapsed rail and the shell note's accessible
   name and copy all stay. The generated menu rows are adjusted to the 44px
   floor.
5. **The state and trigger semantics stay the site's.** `toolbox-sidebar`
   localStorage, the pre-paint `data-sidebar` attribute, the first-visit
   expanded default, the trigger name 「切换分类侧栏」 and `aria-expanded`
   remain. The SidebarProvider's `sidebar_state` cookie and `Ctrl/Cmd+B`
   shortcut are not adopted; the mobile Sheet's open state is transient. The
   trigger stays the site's `Button` calling the official sidebar context, not
   the generated `SidebarTrigger` with its English name and lucide icon; no edge
   rail is added.
6. **The gate and Instruments are rewritten, not weakened.** The site-shell
   gate, the `desktop-shell` geometry Claim, hit-area sweep and falsification
   move to the new breakpoint, widths, anchor slots and mobile Sheet, while the
   accessibility, 44px, active-marker and state assertions remain and gain
   mobile/Sheet coverage. The fingerprint baseline and README landing screenshot
   are recaptured; the design docs, ADR-0025 and the retired Desktop shell
   geometry are updated.

## Open branches

None.

## Rejected branches, and why

- **Keeping the hand-drawn sidebar.** Rejected by the owner: the sidebar is the
  component the UI/UX rule sends to the official registry, and the hand-drawn
  version is not wanted.
- **Switching to the Base UI Sidebar or migrating the component layer.**
  Rejected: the repository's shadcn configuration reports `base: "radix"`, and a
  second Base UI layer would reopen the one-layer decision.
- **Keeping the 1280px breakpoint, 250px/64px widths, full-width header and
  horizontal Category bar.** Rejected by the owner's choice of shadcn's default
  layout; the earlier geometry belongs to the retired hand-drawn shell.
- **Accepting `sidebar_state`, `Ctrl/Cmd+B`, the default English trigger or
  lucide icons.** Rejected: those would add a second state source, a global
  shortcut and a second icon/name vocabulary to a site that already owns those
  contracts.
- **Overwriting the existing primitives or adding `lucide-react`.** Rejected:
  the repository's recorded primitive changes and Phosphor-only icon rule are
  constraints, not install casualties.
- **Rewriting tests by dropping the accessibility, hit-area or state guards.**
  Rejected: only the layout, selectors, anchor slots and thresholds may move;
  the semantic guards stay and extend to the mobile Sheet.

---

# Image cropper — a cropping Tool inside the toolbox (2026-12-17)

> _Superseded in part (2026-12-18):_
> `Image cropper — fixed picture and a wider workbench` below replaces the
> fixed-frame/picture-moves-and-zooms model (branch 2), the 960px column, 300px
> single-column rail and zoom row (branch 6), the zoom and offset clauses of
> ratio reset (branch 10), all zoom inputs and the picture-moving keyboard path
> (branch 12), the zoom/offset reset on replacement (branch 15), and the zoom
> copy (branch 20). Its rejection of a moved frame on a fitted picture and its
> acceptance of wheel zoom are reopened there; the rest of this tree keeps its
> decisions. Each replaced clause is marked in place below and points at the new
> record.

## The question

The owner wants a new `image-cropper` Tool, with a product document outside the
repo (`文档-2026-12-16.md`, 765 lines) and the reference page
https://2x.nz/tools/image-cropper/. The PRD proposes import (click, drag,
paste), a crop stage with free and fixed ratios, rotation and flips, guides, a
circular avatar mode, PNG/JPEG/WebP export, custom width and quality, across
phases V1.0/V1.1/V1.2 and P0/P1/P2. The tree settled over three rounds on the
same day, and every branch is closed. The spec is issue **#370** and its tickets
are **#371–#384**; this tree is their record.

## Settled branches

1. **The first release is P0 + P1, V1.0 and V1.1 in one build.** Import,
   preview, free and fixed-ratio cropping, rotation and flips, PNG/JPEG/WebP
   export, the circular avatar, the thirds grid, custom export width, JPEG/WebP
   quality and touch ship together. P2 (undo/redo, more ratios, background fill,
   more guides, processing history, batch) is out. Mobile is not a later phase:
   the site's 390px and 44px rules already require it.
2. **The crop frame is the fixed object; the picture moves and zooms under it.**
   The stage holds one crop frame whose shape follows the chosen ratio. Eight
   handles resize the frame; dragging inside the frame moves the picture; the
   picture is zoomed by gestures and always covers the frame. The PRD's 5.2 and
   5.3 stand; 5.4's "move the selection" is read as moving the picture. The
   window is called 裁切框, not 选区. _Superseded (2026-12-18) by
   `Image cropper — fixed picture and a wider workbench` branches 1–2: the
   picture is fixed and the crop frame moves._
3. **Identity: title 图片裁切, slug `image-cropper`, Category media
   (媒体工具).** The reference's 实用工具 placement and the "在线" prefix are
   not taken. The words are 裁切 (not 裁剪), 裁切框, 原图, 取景. The description
   draft is "裁切图片，调整比例与方向，导出 PNG、JPEG 或 WebP。"
4. **Import accepts JPEG, PNG and WebP only, by byte sniffing.** No extension
   trust and no `accept` attribute. Anything else, AVIF and BMP included, is
   refused with one sentence. The image-converter's wider input list is not
   inherited.
5. **One picture per visit, 20 MB and 40 M pixels.** The numbers follow the
   image-to-pdf precedent for one decode. The iOS canvas-area ceiling is
   recorded as a known risk rather than defended by a different cap.
6. **The page is a workbench inside the 960 column, and the action row is
   pinned.** The empty state is a full-width drop zone (choose, drag, paste).
   Once a picture is in, a file row runs across the top (name, original
   size, 换一张, 移除). From 1280px (`xl`) the workbench is two columns: the
   stage (about 604px of the 928 inner width) left and a 300px settings rail
   right, in the
   order 常用比例 → 旋转与翻转 → 三分线 → 圆形头像 → 导出（宽度、格式、质量）.
   Below 1280px it is one column with the stage first. The zoom row and the crop
   readout sit under the stage. The result row is pinned to the bottom of the
   viewport on every width and is always rendered: 导出裁切图片, the disabled
   reason, progress, a failure sentence, the download. _Superseded in part
   (2026-12-18) by `Image cropper — fixed picture and a wider workbench`
   branches 5–6: the 960px column, 300px single-column rail and zoom row are
   replaced; the empty state, file row and pinned result row stand._
7. **Custom width is optional and may upscale.** Empty means the crop's
   original-pixel size (the placeholder shows it). The field takes an integer
   1–8192; height is round(width × crop height ÷ crop width), at least 1. The
   export is refused, with the reason on the button, when the longest side would
   pass 8192 or the total would pass 40 M pixels (the import number). Upscaling
   is allowed without a warning.
8. **Quality is a native range, 0–100, default 90, only for JPEG and WebP.** PNG
   renders no quality row at all. The value divided by 100 goes to the encoder.
   This follows cover-generator's recorded reason: the shadcn Slider's single
   thumb has no accessible name, so a labelled native `input[type=range]` is
   used.
9. **Circle mode locks 1:1 but not the format.** Turning 圆形头像 on forces the
   ratio to 1:1 (the ratio row is disabled and shows 1:1); turning it off
   restores the ratio it had before. The frame is drawn as a circle, its eight
   handles on the square bounds. The format stays selectable: PNG and WebP keep
   the outside transparent, JPEG flattens it to pure white, and any export
   without alpha flattens transparent pixels to pure white. The default format
   is PNG; toggling circle changes only the ratio.
10. **A ratio switch keeps the centre and the area; reset re-centres the default
    framing.** Any fixed-ratio switch, circle's 1:1 lock included, keeps the
    frame's centre and area and takes the new shape (w = √(area × ratio), h =
    √(area ÷ ratio)); when that would leave the picture, it is scaled down to
    fit. 自由 releases the width/height link without resizing. After import the
    ratio is 自由 and the frame is the whole picture. 重置裁切 (a text button at
    the end of the export section) zeroes rotation and flips, returns zoom and
    offset, and puts the frame at the largest centred frame of the current ratio
    the whole picture can hold; ratio, circle, format, width and quality stay.
    _Superseded in part (2026-12-18) by
    `Image cropper — fixed picture and a wider workbench` branch 3: reset has no
    zoom or offset to clear; the ratio-switch and reset rules stand._
11. **Output naming and the result.** `原文件名-裁切.<ext>`; no filename field.
    Success still auto-downloads, and the pinned row keeps the name, dimensions
    and byte count of the generated file plus a 下载 link (a real
    `<a download>`). Every output-changing edit clears the result and re-arms; a
    no-op such as reselecting the current ratio does not. A run shows 正在导出…
    and blocks a second start; a failure shows its sentence in the row with no
    download, the browser's or encoder's text only in the console.
12. **Zoom inputs and the keyboard path.** Touch pinches; under the stage
    are 缩小, the percentage readout and 放大; `+`/`-` also work. The
    percentage's 100% is the picture exactly covering the frame. Ctrl/⌘ + wheel
    is an additional desktop shortcut (the owner's choice on top of the base);
    the plain wheel keeps scrolling the page. The crop frame is focusable
    (accessible name 裁切框); arrow keys move the picture and Shift speeds the
    move up; the eight handles are individually named buttons whose arrow keys
    resize the side or corner. Keyboard alone can frame a crop. _Superseded in
    part (2026-12-18) by `Image cropper — fixed picture and a wider workbench`
    branches 1–2: all zoom inputs are removed, and the arrow keys move the frame
    over the fixed picture while each handle keeps its arrows._
13. **Ratio labels follow the reference's use-case words.** 自由 / 1:1 头像 /
    3:4 小红书 / 4:3 横图 / 16:9 封面 / 9:16 竖屏 / 2:3 海报 / 5:7 证件; the
    number stays the primary read.
14. **The cover was supplied and cropped in place.** The owner's 1920×1080
    source became `/tools/image-cropper/cover.jpg` (1440×1080, quality 88,
    centred 4:3 crop at 240,0) through `scripts/assets.py cover --move`; the
    input and the would-be source copy are deleted at the owner's direction, and
    the asset doc records it. `meta.cover` will name it.
15. **Replacing the picture is a fresh import.** Any accepted new picture resets
    the ratio to 自由, the frame to the whole new picture, rotation, flips, zoom
    and offset, circle off, format PNG, width empty, quality 90. A refused new
    file changes nothing about the current picture or its state; only the
    refusal sentence shows. _Zoom and offset no longer exist in the view
    (2026-12-18; `Image cropper — fixed picture and a wider workbench`); the
    rest of the fresh-import rule stands._
16. **Animated pictures are refused.** Animated WebP and APNG get their own
    sentence, 这张图是动图，只能裁静态图。 (GIF is already under the
    unsupported-format sentence). Detection reads the bytes: WebP's
    `ANIM`/`VP8X` animation bit and PNG's `acTL` chunk. The first frame is never
    taken silently.
17. **One picture at a time; a multi-file drop or paste takes the first.** The
    rest are ignored with the line 一次只能裁一张，已取第一张。 When the first
    file is refused, only its refusal sentence shows; it does not look onward
    for a substitute.
18. **Input and output defaults.** EXIF orientation is honoured (all eight)
    before the original size is read. Export is a re-encode: no source EXIF or
    GPS, the canvas's sRGB; alpha is kept in PNG and WebP and flattened to pure
    white for JPEG. Nothing is written to localStorage or IndexedDB; a refresh
    clears the page. One picture only, no history.
19. **The control layer.** Ratios and export format are single-select
    ToggleGroups: ratios in two columns; format as three equal items PNG, JPEG,
    WebP. Circle is a Switch with a label. Rotation and flips are four icon
    Buttons with the accessible
    names 向左旋转 90°, 向右旋转 90°, 水平翻转, 垂直翻转. Export width is an
    Input with `inputMode="numeric"` and the label 导出宽度（像素）; quality is
    the native range of branch 8. The primary action is a
    Button 导出裁切图片; 重置裁切, 换一张, 移除 and 下载 are text buttons or
    links.
20. **Visitor-facing copy was approved, with px written as 像素.** 选择图片; the
    empty-state hint 拖入图片，或粘贴剪贴板里的图片。; the file row 原图 2284 ×
    1280 with 换一张 and 移除; the empty reason 先选择图片。;
    headings 常用比例, 旋转与翻转, 导出; switch 圆形头像; the width
    label 导出宽度（像素） with the crop's source width as placeholder and the
    hint 留空用裁切框的原尺寸。; width
    refusals 宽度要在 1 到 8192 之间。, 导出图的边长不能超过 8192 像素。, 导出图不能超过 4000 万像素。;
    the readout 裁切框 1628 × 1053 像素; zoom 缩小 / 100%
    / 放大; 重置裁切; 导出裁切图片; 正在导出…; the success
    line 已生成 photo-裁切.png，1628 × 1053 像素，142
    KB。 with 下载; 导出失败，请再试一次。; 正在读取…; and the
    refusals 这个文件不是图片，换一个再试。, 这个格式的图片暂时不支持，请换成 JPEG、PNG 或 WebP 的图片。, 这张图片已经损坏，读不出来，换一张再试。, 这个文件有 25
    MB，上限是 20 MB。, 这张图有 2284 ×
    1280 像素，上限是 4000 万。, 这张图是动图，只能裁静态图。, 一次只能裁一张，已取第一张。 No
    middle dots are used in visitor copy. _The zoom strings 缩小 / 100%
    / 放大 / 缩放比例 are removed (2026-12-18;
    `Image cropper — fixed picture and a wider workbench`); the rest of the
    approved copy stands._
21. **The thirds grid's control — the copy table never named one — is
    a 三分线 Switch between 旋转与翻转 and 圆形头像, on by default.** Two
    horizontal and two vertical hairlines show inside the crop frame and are
    never exported. The grid was in the scope from the start; the spec names the
    control and its default.

## Open branches

None.

## Rejected branches, and why

- **V1.0 only, with V1.1 in a later phase.** The reference surface is the whole
  V1.0 + V1.1; splitting would rebuild the same layout and state twice.
- **All of P2 now.** Undo/redo is edit history, batch is another list shape,
  background fill is beyond cropping, history is storage.
- **A selection moved and resized on an always-whole, fitted picture (the
  reference screenshot's model).** Rejected: the PRD names picture move and zoom
  as separate interactions, and a small face cannot be picked precisely on a
  phone from a fitted whole image. _Reopened and adopted (2026-12-18) by
  `Image cropper — fixed picture and a wider workbench` branch 1._
- **Keeping 在线 in the registry title, or copying the
  reference's 实用工具 category.** The site's existing titles carry no 在线, and
  images and the cover generator already live in 媒体工具.
- **AVIF and BMP inputs because a sibling has them.** The PRD names three
  formats; "whatever the browser can decode" was already rejected for
  image-to-pdf.
- **50 MB/64 M or 100 MB/268 M limits.** A single crop is one decode; the
  single-image precedent is the number already accepted for that job.
- **An export button at the end of the rail, not pinned; or one long single
  column.** The stage/rail split starts at 1280 because 1024 leaves the stage
  only about 380px; the pinned row is the sibling's already-measured pattern.
- **Width that may only shrink, or smaller 4096/16 M caps.** Exact platform
  sizes are a real use; 40 M is the import number.
- **Quality as three presets, a number field, or no control.** The PRD asks for
  adjustment; the native range is the recorded labelled slider path.
- **Circle locking the format to PNG, or disabling the switch on JPEG/WebP.**
  The white-flatten rule from 9.3 is kept instead.
- **A ratio switch that takes the largest new-ratio frame in the visible
  picture, or no reset control.** Area-preserving keeps the framing from
  jumping; reset gives back the default once the frame is wrong.
- **The output name without a suffix, or a fixed date name.** The suffix keeps
  the source name recognisable and the new file distinct.
- **Pointer-only framing, or wheel zoom without a modifier.** The plain wheel is
  the site's rejected scroll hijack; Ctrl/⌘ + wheel is accepted as the extra
  shortcut, and the keyboard path is the base. _Wheel zoom and zoom shortcuts
  are superseded (2026-12-18) by
  `Image cropper — fixed picture and a wider workbench` branch 2: zoom is
  removed and the keyboard path stays._
- **Bare-number ratio labels, or the PRD's generic words.** The reference's
  use-case labels were chosen; the number is still the primary read.
- **Keeping some settings across a replacement picture.** A width from the old
  picture applied to a new one would surprise; a replacement is a fresh import.
- **Accepting an animated picture and cropping its first frame, silently or with
  a note.** The sibling rejected the same quiet loss for GIF.
- **Refusing a whole multi-file drop, or queueing the files.** Taking the first
  with one line is forgiving without being a batch.
- **Dropping EXIF orientation, keeping source metadata, or storing the state.**
  The site's precedents already answer these; the PRD says a refresh re-imports.
- **A dropdown for export format, or a bare checkbox for circle.** The
  ToggleGroup and Switch are the layer's own single-choice controls; the owner
  approved them with the rest of the copy table.

---

# The instrument run — one owned command for the touch-target measurement (2026-12-17)

## The question

The owner asked to add `concurrently` as a development tool. The first reading
was a dependency in search of a command: `pnpm dev` runs one persistent task.
The owner named the two costs that were actually missing — several processes
writing into one terminal and processes left behind without linked cleanup. The
tree settled on an opt-in `pnpm instruments` run that owns a production build, a
server, the instrument browser and one `touch-targets` invocation. `pnpm dev`
stays a single interactive `next dev`. The spec is issue **#385**; this note
records the design, and the command has not landed yet.

## Settled branches

1. **The deliverable is an opt-in instrument run, not a new dev command.**
   `pnpm dev` remains `turbo run dev` → `next dev`. `concurrently` is added for
   one named workflow that has real parallel processes; it does not become a
   second orchestrator in the default development loop.
2. **The workflow is the touch-target instrument on a production build.** A
   fresh production build, its own server, the instrument browser and one
   `touch-targets` run. It supports the default sweep, `--falsify`, and
   repeatable `--claim` / `--case` filters. It covers only one `touch-targets`
   invocation: `fingerprint` (two builds with an edit between them and one
   browser session), `pnpm e2e` (its own Playwright `webServer`, build and
   environment) and `next dev` stay out.
3. **Build is a phase before the concurrent roles.** The runner runs
   `next build` first, logs its output as `[build]`, and puts no timeout on it.
   Only after the build succeeds does it preflight the ports and start `server`,
   `browser` and `check`. The 60-second readiness wait therefore never includes
   build time.
4. **The three concurrent roles.** `server` serves the build just made with
   `next start` and no build of its own; `browser` is `instrument-browser`;
   `check` is the same runner in a wait-then-run mode. `check` starts with the
   other two, polls the site URL and CDP's `/json/version` through native
   `fetch` for at most 60 seconds, then spawns `touch-targets` with the
   forwarded flags and passes its exit code through. These are the only three
   commands `concurrently` sees; the waiter is not a fourth command.
5. **The root entry and its arguments.** `pnpm instruments` is a root script
   delegating through `turbo run instruments` to the App's `instruments` task,
   which runs the runner. The interface is
   `pnpm instruments -- [--falsify] [--claim <name>]... [--case <width|x>]...`.
   The `--` is required because Turbo consumes it; without it an argument goes
   to Turbo itself. The runner strips one leading `--` if the App script is
   invoked directly, constructs the site URL from `INSTRUMENT_PORT`, and refuses
   a positional URL or unknown argument.
6. **The runner is a small governed script.** It is
   `apps/web/scripts/run-instruments.mjs`, uses `concurrently` programmatically,
   and adds no `wait-on`. It joins `apps/web/scripts/instruments.manifest.json`
   as a seventh script, so the instruments design module and skill own its rules
   and it carries no comments. `concurrently` is a single-consumer development
   dependency with a literal range in `apps/web/package.json`, not a catalog
   entry. No new automated test seam is added for this change.
7. **Logs are one terminal with four fixed source names.** `[build]`,
   `[server]`, `[browser]` and `[check]` prefix the output; colors stay
   `concurrently`'s default. Lines from different processes may interleave.
   There are no separate log files and no grouped-output mode. `check`'s waiting
   messages and the instrument's own lines both appear under `[check]`.
8. **`check` is the only success authority and its exit is the signal.**
   `concurrently` is configured with `successCondition: command-check`,
   `killOthersOn: ["success", "failure"]`, the default `SIGTERM`, and a 5-second
   `killTimeout` before force killing. Any command's first exit — zero or not —
   ends the other two. A server or browser that exits early kills `check` before
   it can pass, so it cannot produce a false success; an instrument failure ends
   the run nonzero. There are no restarts.
9. **A clean run exits zero only when the check passed and cleanup finished.**
   The runner creates the per-run temporary profile directory and gives its path
   to the browser launcher; the launcher accepts it. The runner deletes it only
   after every child has exited, and checks that no owned child remains and that
   both ports are released. A cleanup failure is a failed run: it names what is
   left and exits nonzero even if the instrument passed. Ctrl+C is cleaned the
   same way and exits nonzero.
10. **Readiness waits are the runner's, not the instrument's.** Server and
    browser readiness share one 60-second budget. The instrument's own
    `connect()` stays fail-fast so a browser lost mid-run is still a loud
    failure. A readiness timeout fails `check`, which tears down the other
    roles.
11. **Ports stay explicit and fixed by default.** The site uses 3111 overridable
    by `INSTRUMENT_PORT`; the browser uses 9333 overridable by the existing
    `CDP_PORT`. Nothing is chosen dynamically and an occupied port is never
    reused. Both ports are checked free before any role starts; a conflict fails
    the run. The gate's `PW_PORT` is not borrowed. The `instruments` task in
    `turbo.json` passes `INSTRUMENT_PORT` and `CDP_PORT` through strict mode so
    those overrides reach the runner.
12. **The run supplies its own store environment.** Build and server both
    receive `BLOB_FAKE=1` and an explicitly empty `NEXT_PUBLIC_BLOB_HOST`, so
    they use the directory-backed fake and same-origin image paths regardless of
    a developer's shell or `.env.local`. Other environment values keep Next's
    normal rules. This is not the gate's placeholder public host.
13. **Evidence is manual for now.** Before the change is called finished, the
    following paths are actually exercised and recorded, and `pnpm gate` passes:
    a default run exits zero with no child, port or profile left; the root
    command's `--` passes `--falsify` and filters through; a failing check exits
    nonzero and still cleans; Ctrl+C exits nonzero and cleans; killing either
    server or browser alone ends the run nonzero and cleans the other; an
    occupied 3111 or 9333 fails before starting anything, without reusing or
    killing the existing service. No automated process-level test and no new CI
    step are required for this change.

## Open branches

No design decision remains open. These are accepted risks or future work, not
questions waiting for an answer:

- **Preflight is not a lock.** A foreign process could take 3111 or 9333 between
  the free-port check and our children binding. The checked case — the port
  already occupied before the run — fails before anything starts. If this race
  ever shows up, unique ports or proof of ownership would be its own tree.
- **A force-killed supervisor cannot clean up after itself.** The acceptance
  covers normal exit, a failing or finished child, a killed sibling and Ctrl+C.
  Killing the runner itself with `SIGKILL` or losing the machine can still leave
  a profile directory; no stale-directory sweep is part of this change.
- **The process proof is Windows-first.** The command must be cross-platform,
  but the required evidence is taken on this Windows machine; CI's checks do not
  start the orchestration. A Linux-only regression would need its own evidence
  if this becomes real.
- **`fingerprint` is outside the first command.** Covering its two-build,
  one-browser method is a separate design tree, not a later flag added to this
  one without deciding the method again.

## Rejected branches, and why

- **Wrapping `pnpm dev` in `concurrently`.** Today it has one persistent task,
  and `next dev` is not a valid target for measurement; the command belongs to
  an opt-in verification run, not the interactive loop.
- **Including `fingerprint`, `pnpm e2e` or `next dev`.** Fingerprint spans two
  builds with an edit between them and keeps one browser; the gate already owns
  its build and environment; the dev server can withhold hydration.
- **Leaving the two terminals manual, or only adding a dependency.** That keeps
  the interleaving and the independent process lifetimes the owner named as the
  actual problems.
- **A `wait-on` dependency.** It brings `axios`, `joi`, `lodash` and `rxjs` for
  two HTTP readiness checks, and the runner already exists to own the profile
  directory. Native `fetch` in the runner does the waiting.
- **`concurrently` CLI with `wait-on` and a separate profile helper.** It means
  more process layers, shell quoting and ways to pass a path and an exit code
  between them; the one small runner is the smaller whole.
- **A runner outside the manifest and its design module.** Its port, readiness
  and cleanup rules would then have a second home, and the instruments' own
  documents would not own the script that runs them.
- **Real port reassignment, dynamic ports, or reusing an existing server / the
  gate's `PW_PORT`.** Reuse can test the wrong build or make cleanup kill
  somebody else's process; dynamic ports need a new handoff protocol; the gate
  variable has a different owner.
- **Build inside the `server` role, without a handshake.** `concurrently` starts
  every command at once, so the 60-second readiness clock would run through the
  build and turn a slow build into a false readiness timeout.
- **Unprefixed build output.** Every real source has a name; leaving the first
  phase raw would recreate the attribution problem the owner asked to solve.
- **The first or last process deciding success, or `all`.** A support process
  exiting zero early is not a passing measurement, and a passing check must
  still tear the support processes down. Only the named `check` decides.
- **`--kill-others-on-fail` alone.** A successful check would leave the server
  and browser running, which is the residue this tree exists to remove.
- **Retrying inside `connect()`.** It would hide a browser lost mid-run; the
  waiter belongs in the outer role and the instrument stays fail-fast.
- **Trusting the launcher's signal handler for profile deletion.** A process
  tree kill on Windows need not give that handler its turn; the runner owns the
  directory and deletes it after the children are gone.
- **Letting cleanup be best-effort once the instrument passes.** A report of
  success while a port or profile is left behind sets up the next run to fail.
- **A process-level test in CI now.** The contract is Windows process-tree and
  signal behaviour; Linux CI would not prove it. The six-path manual evidence is
  the acceptance for this change.

---

# Image cropper — fixed picture and a wider workbench (2026-12-18)

## The question

The owner asked to revise the finished Image cropper Tool and desktop Tool
pages: dragging must move the crop frame over a fixed picture rather than move
the picture; the bottom zoom controls must go; and desktop Tool pages must use
the unused right side of the main area instead of stacking controls in one
narrow column. The reference is https://2x.nz/tools/image-cropper/. Only desktop
layout changes; each Tool's current mobile layout stays. The tree settled over
three rounds on the same day. Its spec is **#390** and its tickets are
**#391–#396**; this note is their decision record.

## Settled branches

1. **The picture is fixed; the crop frame moves.** Once a picture is in, it is
   displayed fitted to the stage. Dragging inside the crop frame moves the whole
   frame; dragging anywhere outside the frame does nothing. The eight named
   handles remain the only resize route, and the frame stays inside the picture.
   The crop frame stays focusable as 裁切框: its arrow keys move the frame one
   screen pixel (Shift ten) and each handle's arrows resize its side or corner;
   Tab order and the focus ring do not change.
2. **Zoom is removed, not just its row.** The bottom 缩小 / percentage
   / 放大 row, pinch, Ctrl/⌘ + wheel, `+` / `−` shortcuts and the zoom state all
   go. The view loses scale and offset and holds only the picture, orientation,
   frame in oriented picture pixels and ratio. The stage shows the fitted
   picture at one size; the picture cannot be dragged or panned, and a plain
   wheel still scrolls the page. The 裁切框 W × H 像素 readout remains under the
   stage.
3. **Ratio and reset keep their old rules.** A ratio switch keeps the centre and
   area and shrinks only when it must fit; 自由 releases the lock without
   resizing. 重置裁切 clears rotation and flips and returns the frame to the
   largest centred frame of the current ratio; ratio, circle, format, width,
   quality and 三分线 stay. With zoom gone, reset has no zoom or offset to
   clear.
4. **Rotation and flips keep the selected content.** The picture and frame turn
   or flip together, and the stage reflows to the new oriented picture's width
   and height. 1:1, a 180° turn and both flips keep the exact selected region
   and its ratio. A 90°/270° turn of a non-square fixed ratio would swap that
   frame's width and height; the ratio lock wins: after the turn the frame is
   refitted around its transformed centre to the active fixed ratio. The
   selected content then changes, the ratio does not.
5. **Every desktop Tool page fills the main area.** The shared ToolPage's 960px
   cap is removed from 1280px (`xl`) up; the category sidebar stays, and page
   content fills the main area to its right. All Tool pages inherit the width.
   404 is not a Tool page and keeps its 960px column. Below 1280px the current
   layout stays: on the Image cropper, 768–1279 is still the stage-first
   single-column workbench, and below 768 the mobile layout is unchanged. The
   interaction changes (fixed picture, moving frame, no zoom) apply at every
   width.
6. **Image cropper's wide workbench: stage left, two-column settings right.**
   From 1280px up, the stage keeps the left, takes the width the settings grid
   does not use and has no height cap: a tall picture grows taller and the page
   scrolls. The settings area is no longer a 300px single-column rail; the five
   groups 常用比例, 旋转与翻转, 三分线, 圆形头像 and 导出 are redistributed
   across a fixed 320px two-column control grid, with all controls
   visible: 常用比例 and 旋转与翻转 span both columns, 三分线 and 圆形头像 share
   the left lower column, and 导出 takes the right. No new dropdown, collapsible
   panel or popover is added. At 1280px the grid leaves the stage at least its
   present 604px; the stage takes the extra width from 1440px up. The crop
   readout remains under the stage, the zoom row is gone, and the
   always-rendered result row stays pinned to the viewport bottom.
7. **Only image cropper's controls are rearranged now.** The shared width change
   reaches every Tool page, but the other Tools keep their own internal layout:
   the cover generator keeps its 320px tabbed editor column and larger canvas;
   the format converter and image-to-PDF keep their horizontal step/row layouts.
   The rich-text editor keeps its 720px reading card centred: its own outer
   960px wrapper cap is removed so the shared page does not recentre just that
   block relative to the left-aligned title. The 404 keeps its 960px column.
8. **Desktop layout uses width before hiding controls.** Many controls must not
   be stacked into one narrow column when width is available; groups are
   distributed across the page. A dropdown, collapsible panel or popover is
   reserved for a genuinely special case; the image cropper adds none. Existing
   menus of the rich-text editor for long text remain.
9. **The reference site is a direction, not a template.** 2x.nz shows the big
   canvas, always-visible settings and a moved selection over a fitted picture;
   here we keep the site's design system, 裁切框 wording, eight handles and
   inline PNG/JPEG/WebP ToggleGroup. Its 320px single-column settings rail, four
   corner handles, selection wording and format dropdown are not copied.
10. **No new ADR, package, route, registry entry or sidebar/header/CSP change
    accompanies the revision.** The only site-level change is the shared Tool
    page width rule in `apps/web/docs/design/layout.md`; the established input,
    limits, export, circle, naming and local-only rules stand.

## Open branches

None.

## Rejected branches, and why

- **Removing only the bottom zoom row while keeping pinch, wheel, shortcuts and
  zoom state.** Considered first and then rejected by the owner: no zoom is
  needed once the picture is fixed at one fitted size.
- **Keeping the old frame-fixed/picture-moves model, or dragging the picture to
  pan it.** The owner wants the frame to move on a fixed picture.
- **Dragging outside the frame to draw a new selection, or to pan the picture.**
  Outside drags are inert; inside drags move the frame and the eight handles
  resize it.
- **Rotating or flipping around the frame centre with the frame held in place,
  or resetting the crop on every turn.** The owner chose keeping the selected
  content; only the non-square fixed-ratio 90° conflict favours the ratio lock.
- **Starting the wide workbench at 768px, or widening only the image cropper
  page.** The owner chose 1280px and every Tool page filling the main area.
- **Keeping the 300px single-column settings rail, putting all settings below
  the stage, or hiding controls in a new dropdown/collapsible/popover.** The
  owner chose the stage left with a two-column settings grid, all visible.
- **Keeping the exact selected region through a 90°/270° turn under a fixed
  non-square ratio.** The fixed output aspect is the visitor's choice; the ratio
  lock wins and the frame refits around its transformed centre.
- **Adding a replacement zoom control (slider, percentage readout, fit button or
  pan tool).** The picture is fixed at one fitted size; the crop frame and its
  eight handles are the whole framing interaction.
- **Capping stage height to the first viewport.** The owner chose no height cap:
  use the width and accept vertical scrolling.
- **Leaving the rich-text editor at its 960px page, or as a 960px left-aligned
  shell.** The shared page fills the main area; only the 720px reading card
  remains.
- **Rearranging the other Tools' controls in this change, including the cover
  generator's editor or tabs.** Only the image cropper's control area is
  rearranged now; the other Tools keep their recorded layouts.
- **Copying the reference site's 320px rail, four handles, selection wording or
  format dropdown.** The reference supplies direction only; the site's design
  language, vocabulary and controls stay.
