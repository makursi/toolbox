# `ui-fingerprint.mjs`

The structural snapshot: what the pages are made of, and what moved between two
captures. It answers "did anything change", not "is it big enough" — the
hit-area instrument owns size. The design module's `ui-fingerprint` section owns
the rules; this file carries the reasons beside the functions.

## Declaration

### `SHELL_ANCHORS`, `SIDEBAR_ANCHORS`, `SIDEBAR_DESKTOP_MIN_WIDTH`

The seven names every page declares for the shell: `page-shell`, `site-main`,
`site-header`, `site-header-inner`, `site-nav`, `site-nav-link`, `shell-note`.
They are the shell the layout draws around a page. `site-header-inner` is the
header's inner column, which follows the shell width; `site-nav` is the one
navigation the layout draws, read as the official Sidebar's fixed container from
768px (its `data-slot` overridden by the caller) (#365). `site-nav-link` is each
of the six Category entries, anchored so the active entry's `aria-current` and
computed selected treatment enter the reading; and `shell-note` is the shell
note paragraph inside the sidebar footer (#356, `SidebarFooter` from #365),
rendered only inside the desktop sidebar and the open mobile Sheet since #366.

Below 768px (#366) the official Sidebar's mobile Sheet is closed in the default
view — its desktop branch is hidden by CSS and its mobile branch renders nothing
while closed — so `site-nav`, `site-nav-link` and `shell-note` do not match
there. Those three are `SIDEBAR_ANCHORS`, and `SIDEBAR_DESKTOP_MIN_WIDTH` is
768: the width from which they are declared. The open Sheet is not a fingerprint
state; it is reached and measured by the gate and the hit-area instrument's
`mobile-sheet` Claim.

### `PAGES`

The pages the fingerprint covers, and the anchors each one must carry. A third
Tool is one more entry. The declaration is per page because a page is what can
be missing an anchor: an anchor that belongs to a Category page's card is not a
gap on the cover generator's page, and one global list would either be too short
to notice a gap or wrong on every page that does not render the thing.

Each name is a `data-slot` value in `apps/web/src`; `anchorSelector` is the one
place a name becomes a selector.

`emptyAnchors` (#383, the Image cropper) names regions that exist only before a
declared `fileInput` is set. The page-level reading at 1280×900 light takes them
before the file goes in and records them beside the file state's anchors; each
view state's styles and anchor check still read `anchors` only, since those
views are captured after the file is in.

The entries, and what each declaration is for:

- **category-dev / category-life / category-utility** — the empty Category
  pages: the shell, the Category page's own container `category-page` and the
  empty-state line `category-empty`. They declare no Tool Card anchor because
  there is no card to measure (#352).
- **category-convert / category-media / category-office** — the Category pages
  that hold Tools: the shell, `category-page` and the four Tool Card anchors.
  The cards are the same Tool Card, so the anchors are the same names (#352).
  `category-convert` is the landing Category page `/` resolves to (#354).
- **tool** (Image Converter) — `tool-page` and `format-card`; `converter-add`
  and `converter-formats` were the two regions #164 moved, anchored so their
  geometry and computed styles are read before and after the move rather than
  inferred from the page keeping its height; `converter-files` and `file-row`
  are why the page declares `fileInput` (they exist only after a file is
  dropped); `output-row` is why it declares `convert` (the results only exist
  after a Batch). `format-card` is here because the fingerprint used to read
  that element through `.mantine-Paper-root`, the first Paper on the page;
  dropping the library's selector without anchoring the element would have
  quietly stopped measuring it (#114).
- **image-to-pdf** — the five regions #200 names: `pdf-add`, `pdf-paper`,
  `pdf-pages`, `pdf-page-row`, `pdf-result`, plus `pdf-page-miniature`, the page
  row's own region (the miniature the preview promise rests on). `fileInput` and
  `convert` are declared because `pdf-pages`/`pdf-page-row` only exist after a
  file and `pdf-result`'s contents only after a conversion. `pdf-progress` is
  deliberately absent: it exists only during a run, and the run is over by the
  time a capture reads.
- **image-cropper** — the fifth Tool's page. `fileInput` hands the shared
  fixture to its hidden input. Below 1280px `anchors` are the pre-#399 loaded
  single-column set: file row, message, `cropper-workbench`, stage column,
  stage, stage view, picture, frame mask, frame, outline, grid, crop readout,
  `cropper-settings`, the ratio / orientation / thirds / circle / export
  sections, export controls and the result row, plus `tool-page` and the shell.
  At 1280px `desktopAnchors` replaces that list with the shared
  `media-workbench` and its left / centre / right regions, `cropper-stage-fit`
  and the loaded workbench regions, without `cropper-settings`. The old zoom
  readout anchor was removed in #395 with the zoom row. `emptyAnchors` is
  `cropper-empty`, the one region the page carries only before the file is set.
- **cover** — two width-selected anchor sets. Below 1280 `anchors` are the
  editor and canvas columns, the preview pane, the tabs and the row
  (`cover-tabs`, `cover-tab-row`, `cover-tab`), and only the default panel
  (`cover-panel-content`): the three panels are mutually exclusive, and since
  #117 the unpicked ones are **unmounted**, not hidden. At 1280 `desktopAnchors`
  replaces that list with the shared `media-workbench` and its left / centre /
  right regions, `cover-workbench`, `cover-canvas-column`, `cover-canvas-fit`,
  `cover-preview-pane`, all three panels (`cover-panel-content`,
  `cover-panel-style`, `cover-panel-export`) and `cover-icon-results` — the
  desktop workbench has no tab row and mounts every panel together. An anchor
  that matches nothing guards nothing; the missing narrow panels are covered by
  `touch-targets` (`section-presence`).
- **rich-text-editor** — the shell, `tool-page`, the toolbar, the canvas and the
  save status. The canvas is one region, not the whole page, so a later move is
  proved to be a move; the blocks inside it are ProseMirror's children and
  cannot carry an anchor, so the card is the anchored thing. The toolbar is page
  chrome above the reading measure: a move of the bar must read as a move of the
  bar. The save status is its own anchor because its sentence changes width
  between states. The slash menu and selection toolbar are absent on purpose: a
  capture reads the resting state (no selection, no menu), and their geometry is
  the gate's.
- **not-found** — the 404 page is the frame's own, with the shell and
  `not-found`. Its path is a URL nothing serves on purpose, because any unrouted
  path renders that page. The exit button is a control, not a region, and
  belongs to `touch-targets`.

### `anchorSelector(name)`

`[data-slot="${name}"]` — one place, because three readings use it: the
outline's walk, the presence check and the computed-style read. A name cannot
mean two things.

### `anchorsForView(page, width)` and `DESKTOP_WORKBENCH_WIDTH`

`DESKTOP_WORKBENCH_WIDTH` is 1280: from there a page with `desktopAnchors`
(today `cover` and `image-cropper`) uses that list instead of `page.anchors`.
The selected list is then filtered below `SIDEBAR_DESKTOP_MIN_WIDTH` (768) to
drop the three `SIDEBAR_ANCHORS` (#367), because the resting narrow view carries
no desktop sidebar and no open Sheet. A declaration is required to match
wherever it is made: the page-level reading is taken at 1280, so it reads the
desktop list and covers all seven shell anchors; every view state's `styles`
read uses that width's list.

### `VIEWPORTS`, `SCHEMES`, `CAPTURE_POOL`, `PAGE_VIEW`, `viewKey`

- `VIEWPORTS` is `[360, 390, 768, 1024, 1280]`: Tailwind's `sm` and Mantine's
  `sm` are different widths, so both sides of 768 are covered.
- `SCHEMES` is `["light", "dark"]`.
- `CAPTURE_POOL` is 2: enough to overlap the 350 ms waits and the Tools' work
  without keeping sixty tabs alive; memory stays flat as the declaration grows
  (#305).
- `PAGE_VIEW` is 1280×900 light — one of the declared view states, so the
  page-level anchors and outline share that state's tab instead of navigating a
  second time.
- `viewKey(page, width, scheme)` is `page @width-scheme`; the page is part of
  the name because the same width and scheme exist on every page.

## Readings

### `OUTLINE`

The page-side walk. It skips `SCRIPT`, `STYLE`, `LINK` and `NOSCRIPT`; it prints
only elements with a `data-slot`; it reads the element's **own text nodes**, not
`innerText`, because the outgoing library inlined `<style>` elements and a
document-level read would treat its CSS as copy. Each line carries the slot, a
few behaviour-deciding attributes (`href`, `download`, `type`, `value`,
`aria-checked`, `aria-current`, `aria-disabled`, `data-checked`), the rounded
box and the first 40 characters of its own text. A slot that no declaration
names still appears in the outline, so an extra one is a difference rather than
silence.

### `COMPARED_PROPERTIES`

The fixed computed-style list, in four groups: layout (`aspect-ratio`,
`border-top-width`, `margin-left`, `padding-top`), colour (`background-color`,
the four border colours, `color`), typography (`font-family`, `font-size`,
`font-weight`, `letter-spacing`, `line-height`) and radius (the four corner
radii). The list is deliberately fixed: a control that swaps one property for
another with the same computed effect is invisible unless it moves something.
`box-shadow` and any `::before`/`::after` drawing are not read.

### `stylesReading(selectors)` and `anchorReading(selectors)`

`stylesReading` is the same fixed property list over every match of every
declared selector. `anchorReading` records `{ selector, matched }` per selector,
which is what lets "a declared anchor matched nothing" fail in both the capture
and the comparison.

### `FIXTURE` and `convert(client)`

`FIXTURE` is the repository's real JPEG,
`apps/web/public/tools/image-converter/cover.jpg` — the same file
`touch-targets` drops, so no fixture is committed and the script holds no
encoder.

`convert` presses 转换 with a pointer sequence (`mousedown`, `mouseup`,
`click`), because the layer's buttons act on `mousedown` (#117); a bare `click`
leaves the label looking untouched. It then waits for the first `a[download]`,
and calls `settle` once more because the results arrive over several frames (one
per Conversion). "A reading is taken on a page that has stopped changing" is the
rule this file was taught in #135. A page with no 转换 button, or a Batch that
never produces a link, throws with a sentence.

### `firstFrame(client, url)`

Waits for the new document to arrive and draw a frame. That frame ends the tab's
turn in the foreground: it starts the entrance animation, which keeps running
when the next tab takes over. A navigation that never arrives is `navigate`'s
failure to report, so this is a bounded wait (100 × 10 ms for `location.href`
and `readyState !== "loading"`, then up to 1 s for two
`requestAnimationFrame`s), not a second navigation check. The `evaluate` may
throw while a commit replaces the document being asked; the next attempt asks
the new one.

## Capture

### `runPool(jobs, limit, run)`

At most `limit` captures in flight. A failed capture stops the pool from handing
out new work, but the captures already running close their tabs before the
failure is thrown: the run fails as one thing, with no half-open tab left
behind.

### `foregroundTurns()`

One foreground turn at a time. Chrome renders one tab of a headless browser: a
tab hidden before its first frame never starts its entrance animation and cannot
settle; a tab that has shown one frame keeps animating when another tab takes
the foreground. The pool serializes only the prologue — opening a tab, setting
its emulation, holding it until its first frame — and runs every reading after
that in parallel (#305).

### `captureView(page, width, scheme)`

The function `capture` runs once per view state. It takes the foreground turn,
opens a tab, brings it to the front, sets the device metrics (height 900,
`mobile: width < 768`) and the colour scheme, then navigates with
`beforeHydration` handing the foreground back after `firstFrame`. If the page
declares `fileInput` it sets the fixture and settles; if it declares `convert`
it converts. The **page-level** `pageState` (anchors and outline) is taken only
in the 1280×900 light tab, and its anchor misses are printed there before
anything else. Then the 350 ms wait, the styles read, the second anchor check
for this view state — over `anchorsForView(page.anchors, width)` — and `view`
(`text`, `styles`, `links`, `overflow`, `outline`). The `finally` releases the
foreground turn and closes the tab even if the reading failed.

### `capture(baseUrl, outFile)`

One `(page, width, scheme)` capture per tab. The tab is the emulation's owner:
both halves are set **once, before navigation**, so the page loads in the state
it is read in, and no width or colour scheme can leak in from another capture.
This was the bug #105 fixed and #305 had to keep fixed when the serial loop
became a pool: the viewport read as a difference in the first comparison after a
mobile-width pass, and the scheme stayed on the page because the loop set its
media after the page had loaded.

What each tab does:

1. Open the tab (`openTab`), set the viewport and the colour scheme, then
   navigate through the shared connection layer. The navigation is what refuses
   a page that never arrived, waits for React to claim it, and waits for it to
   stop changing — all three are `cdp.mjs`'s (ADR-0015 and its update for #135).
   It replaces the 1800 ms sleep that used to be the only thing between a dead
   server and a fingerprint of its error page.
2. If the page declares `fileInput`, `setFile` the shared fixture and `settle`
   again: the file is a change after the navigation settled, and a reading taken
   while the row is still arriving is not a reading.
3. If the page declares `convert`, call `convert(client)`.
4. Wait 350 ms: this site has never lost that race, and a colour pair that
   appears only in one capture is the first thing to suspect.
5. Take the page-level anchors and outline in the 1280×900 light tab, because
   that tab is also that view state's own capture. Both are read where the
   serial capture took them: after the page has reached its state, before the
   350 ms wait.
6. Print the anchor failures **before** anything else is read: a page this run
   cannot address is a page it must not report on, and the file is still written
   — a failed capture is worth diffing against one that did not fail.
7. In the tab's own view state, read `text`, `links`, `overflow`, `outline` and
   `styles`; ask the "every anchor matched something" rule again per view state,
   over the selectors `anchorsForView` declares for that width. A declared
   anchor that is gone from a state that should carry it measured nothing about
   it; the three sidebar-only anchors are not declared below 768 in the first
   place (#367).
8. Print a `blob:` link as its scheme and nothing else. The Tool mints one per
   page load from freshly encoded bytes, so the URL carries a fresh UUID every
   time; comparing it would compare two random strings and make every capture of
   a page with a download link differ, including two captures of one build. The
   reading can honestly say a link exists, what it says, and that its target is
   a blob of the page's own making; where it points is the gate's business.
9. Read overflow from `documentElement`, not from a nested scroller: a nested
   scroller legitimately scrolls, and `touch-targets` reads the same element for
   the same reason. It is here because a widened row changes what the page does
   without moving anything the outline anchors.

The **file order is page → width → scheme**, and the pool may not write in
completion order: captures finish when they finish, so results are looked up in
that order instead of appended as they arrive. That is what makes the file
byte-identical to a serial capture (#305). The progress lines wait for the same
order: they are buffered per result and printed after the views are assembled.

The tab is closed whether the reading succeeded or not: a failed capture is the
run's failure, never a blank view to compare later.

## Comparison

### `firstDifference(before, after)`

The first line the two outlines differ on, which is the only part worth
printing.

### `unaddressedLine(selector, page, where)`

The one sentence a declared anchor that matched nothing gets, wherever it is
noticed: the capture prints it while taking the reading, and the comparison
prints it for either file. One function because the rule is one rule — a failure
written two ways is two rules that drift, and a reader of a red run has to be
able to grep for it. `where` names the view state when the miss is a state
rather than the page.

### `anchorProblems(pageName, side, record)`

What a page's anchor reading says, in the words a failure needs. A file with no
anchor reading at all is a failure: an address nothing checked is an address
nothing measured. Otherwise every declared selector that matched nothing becomes
the one `unaddressedLine` sentence, tagged `(before)` or `(after)`.

### `compare(beforeFile, afterFile)`

- The addresses come first, in both files: everything below compares what those
  addresses found, and a comparison of two nothings is not a comparison.
- The full-page outline must be identical.
- **Both files' view states** are compared, not only the `before` file's: a
  state that exists only in `after` used to be skipped in silence (#105).
- Each view state compares text, links, horizontal overflow, outline and
  computed styles; it also re-asks "every anchor matched something", because the
  style read records an empty `values` for a declared anchor that matched
  nothing in that state. A state where an anchor is missing fails rather than
  comparing two empty readings.
- `computed styles are identical` is named for what it now reads. It was "layout
  properties" from #124 to #133, when four layout properties were the whole of
  it; the name is the line a reader greps for, so it moved with the reading.

The comparison exits 1 on any difference, a declared anchor with no match, or a
file with no anchor reading at all. It prints `ALL IDENTICAL` only when there is
no difference.

### The known #189 exception

Two captures of the same build are not guaranteed identical: on `cover` in a
dark scheme, one `color` in the tab row can be read mid-transition (`rgb(…)` or
`oklab(…)`), so `computed styles are identical` can fail. It is not caused by
the concurrent capture, it reproduces serially, and there is deliberately no
named exception or threshold for it: the FAIL line names the view and prints
both readings, and that is how the exception is seen. Do not widen a comparison
to make it pass.

## Runner

`capture <baseUrl> <outFile>` or `compare <beforeFile> <afterFile>`; either with
two arguments, or the script prints both usage lines and exits 2. `CDP_PORT`
moves the debugging port for the browser and the instrument alike.
