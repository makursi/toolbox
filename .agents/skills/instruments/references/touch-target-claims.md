# `touch-target-claims.mjs`

The hit-area instrument's claims, and how each one can be shown to fail. This
module is data and predicates; the readings stay in `touch-targets.mjs`, and the
rules — what each reading means and every exit-1 condition — are in the design
module's `touch-targets` section.

## Why the module exists

One record per Claim, beside the readings but not among them: its name, the
reading builder it evaluates, the predicate that judges the reading, and the
route that turns it red — an injected rule where one proves it, a source change
where none can. The falsification entries, the page they default to, the roster
and the coverage rule live here with the table, so "how can this Claim go red"
is a property of the data rather than a second list a reader has to cross-check.
The runner imports the table back, so no second list of Claims exists anywhere.

**The import back is a deliberate cycle.** This module imports the instrument's
reading builders, helpers and constants, and the instrument imports this
module's tables: `touch-targets.mjs` → this file → the instrument. It is safe
and deterministic because of what each top level does:

- The instrument is the entry, so it is evaluated **after** this module. While
  this module's body runs, every instrument binding it imports is still in its
  temporal dead zone.
- This module's top level therefore only **closes over** those bindings — each
  reading is called from a `read`, `prepare` or `judge` function, after both
  modules have finished evaluating — and never reads one during evaluation.
- The one description that interpolates a probe constant (`hit-areas`, the 43px
  floor) is a **getter**, read when the run prints, not when the table is built.
- Nothing here touches the page, the clock or the filesystem at evaluation time.

The one constraint the order puts on a future test: `touch-targets.mjs` runs
`await sweep()` at top level, so importing this module first starts the
instrument's CLI. A test must either import after the runner is gated, or the
runner must be made import-safe.

## A Claim record

```js
{
  name,          // the stable name the report, the roster and FALSIFY use
  about,         // one sentence: what the Claim says, printed as its heading
  per: "section" | "page",
  only,          // optional: which pages/sections the Claim applies to
  prepare,       // optional: reach the state the reading needs; resets the cache
  read,          // the reading expression, evaluated at most once per context
  judge,         // synchronous; returns { ok, line } or an array of them
  falsification, // { injection: true } | { source: "…" } | absent (a gap)
}
```

`read` takes its reading off the page, `judge` is the predicate and the lines it
prints, and `per` says whether it is taken once per editor section or once per
page. `runClaim` is the only thing that evaluates one, which is what lets the
falsification mode re-run a guard on a page it has just broken instead of
writing a second copy of it.

Readings are shared through `ctx.read`: several Claims read the same
measurement, and taking it once keeps a full pass at the ~40 seconds it has
always been. A Claim whose `prepare` changes the page calls `ctx.reset()`,
because the old reading is no longer what the page says.

## The claims, in report order

| #   | Claim                         | What it says                                                                                                                                                                                                        | Per     | Route     |
| --- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | --------- |
| 1   | `named-controls`              | every control the page says it must carry is on the page                                                                                                                                                            | section | source    |
| 2   | `class-carriers`              | every control matching a declared selector carries the hit-area class                                                                                                                                               | section | source    |
| 3   | `no-outgoing-layer`           | every declared region renders nothing from the layer being left                                                                                                                                                     | section | source    |
| 4   | `section-isolation`           | nothing another section owns is on the page while a section is open                                                                                                                                                 | section | source    |
| 5   | `section-presence`            | the section showing is this one, and nothing else is                                                                                                                                                                | section | source    |
| 6   | `horizontal-overflow`         | the page does not scroll sideways, with 块操作 and its submenus open                                                                                                                                                | section | source    |
| 7   | `reading-measure`             | the canvas's text is in a measure no wider than 720px, in a card centred in the main area's column                                                                                                                  | page    | injection |
| 8   | `image-measure`               | the stored picture is drawn inside the 720px measure                                                                                                                                                                | page    | injection |
| 9   | `hit-areas`                   | every `.touch-target` answers at 43+ on both axes                                                                                                                                                                   | section | injection |
| 10  | `drop-zone-pointer`           | the drop zone is a dashed box for a pointer and only a file button for a finger                                                                                                                                     | page    | injection |
| 11  | `column-order`                | the cover generator's two columns are on the rule's side of the breakpoint                                                                                                                                          | page    | injection |
| 12  | `preview-default-ratio`       | at 16:9 the preview is capped narrow and exactly its column wide                                                                                                                                                    | page    | injection |
| 13  | `preview-cap`                 | on 1:1 the preview is capped narrow and still fills its column wide                                                                                                                                                 | page    | injection |
| 14  | `tab-row-pinned`              | the tab row keeps its place while the page scrolls and does not sit over the preview                                                                                                                                | page    | injection |
| 15  | `pinned-action-row`           | the Image to PDF result row keeps its place and does not cover the last row                                                                                                                                         | page    | injection |
| 16  | `pinned-result-row`           | below 1280px the Image cropper result row stays at the viewport's bottom whether or not the page scrolls                                                                                                            | page    | injection |
| 17  | `cropper-geometry`            | the Image cropper draws its ratio grid, format row, circular frame, handles and guide lines as declared                                                                                                             | page    | injection |
| 18  | `media-workbench`             | both media Tools draw the shared three-column workbench in both sidebar states, with equal fixed rails, a flexible centre holding its fitted media in proportion, and no page or rail scrollbar                     | page    | injection |
| 19  | `cover-workbench`             | from 1280px the Cover generator shows 内容 in the left toolbar and 样式 and 导出 in the right, with every declared routine control present once, visible and inside its rail, and no tabs                           | page    | injection |
| 20  | `cropper-workbench`           | the Image cropper's desktop workbench puts the file row, message, 常用比例, 旋转与翻转 and 三分线 on the left, 圆形头像, 导出 and result feedback on the right, and the stage with its 裁切框 readout in the centre | page    | injection |
| 21  | `cropper-empty-workbench`     | with no picture the Image cropper keeps the three-column skeleton, shows its upload empty state in the centre, and leaves the side controls visible but disabled                                                    | page    | injection |
| 22  | `cropper-load-stable`         | at 1280px and up, loading a picture into the empty Image cropper keeps the workbench skeleton, its rails and its controls at the same geometry                                                                      | page    | injection |
| 23  | `cover-icon-results`          | the Cover generator's icon result list is the one internal scroller — a wheel still scrolls it while its scrollbar is hidden and the page stays at rest                                                             | page    | injection |
| 24  | `selection-toolbar-clearance` | the selection toolbar is outside the words, below the pinned row, inside the viewport                                                                                                                               | page    | injection |
| 25  | `convert-menu-box`            | the selection row's 转换为 menu is drawn, in-viewport, within its twelve rows, shorter when the window is                                                                                                           | page    | injection |
| 26  | `image-panel-clearance`       | the image panel is outside the picture, below the pinned row, inside the viewport                                                                                                                                   | page    | injection |
| 27  | `block-handle-clearance`      | the rail sits beside its block, below the pinned row, inside the viewport                                                                                                                                           | page    | injection |
| 28  | `block-submenus`              | 块操作's two submenus share one column, every row at the floor                                                                                                                                                      | page    | injection |
| 29  | `pinned-toolbar-row`          | the row above the canvas pins, keeps the measure, clears the caret, fits its wider states, and is centred over the canvas                                                                                           | page    | injection |
| 30  | `slash-menu-box`              | the slash menu sits below the pinned row, in-viewport, within its cap                                                                                                                                               | page    | injection |
| 31  | `format-row`                  | the Image Converter's five format cards sit in one row, and 转换 stays inside the first 1024×900 screen                                                                                                             | page    | injection |
| 32  | `desktop-shell`               | the desktop shell's geometry at 768px and up, with Tool pages filling the main area from 1280px up and the 404 keeping its 960px column                                                                             | page    | injection |
| 33  | `mobile-sheet`                | the mobile Sheet opens from the header trigger with its localized controls inside a viewport-sized box                                                                                                              | page    | injection |

## Each Claim's own prose

The `about` sentence is the Claim's own words and is printed as its heading; the
route is the declaration `routeOf` reads. **The threshold and the exit-1
condition are the design module's** — this section names the reading, the route
and the printed line, and points at the module's bullet for the predicate's
numbers. The record in `CLAIMS` is the source of every field; the `judge` owns
the line a run prints.

| Claim                         | Own words (`about`)                                                                                                                                                                                                                                        | Reading                                                                                                                                                                                                                                                                                                                       | Route     |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| `named-controls`              | every control the page says it must carry is on the page                                                                                                                                                                                                   | `MEASURE`, per section; at narrow widths `measureMobileSheet`'s open-Sheet controls join it; a declared name is a substring of the label of a control outside the navigation, or the whole label of a navigation control; at 1280×900 and up on Cover the three group labels 内容 / 样式 / 导出 are left to `cover-workbench` | source    |
| `class-carriers`              | every control matching a declared selector carries the hit-area class                                                                                                                                                                                      | `readCarriers`, per section                                                                                                                                                                                                                                                                                                   | source    |
| `no-outgoing-layer`           | every region a page declares renders nothing from the component layer it is leaving                                                                                                                                                                        | `readOutgoing`, per section                                                                                                                                                                                                                                                                                                   | source    |
| `section-isolation`           | nothing another section owns is on the page while a section is open                                                                                                                                                                                        | `MEASURE`, per section; a declared name is the control's whole label                                                                                                                                                                                                                                                          | source    |
| `section-presence`            | the section that is showing is this one, and nothing else is                                                                                                                                                                                               | `readPresence`, per section                                                                                                                                                                                                                                                                                                   | source    |
| `horizontal-overflow`         | the page does not scroll sideways, with 块操作 and its submenus open where the page has them                                                                                                                                                               | `MEASURE` plus `measureBlockMenus`                                                                                                                                                                                                                                                                                            | source    |
| `reading-measure`             | the canvas's text is set in a measure no wider than the declared 720px, in a card centred in the main area's column                                                                                                                                        | `READING_MEASURE`, per page                                                                                                                                                                                                                                                                                                   | injection |
| `image-measure`               | the picture the document stores is drawn inside the 720px reading measure                                                                                                                                                                                  | `IMAGE_MEASURE`, per page; `selectImageOnce` first                                                                                                                                                                                                                                                                            | injection |
| `hit-areas`                   | every `.touch-target` control answers at 43+ on both axes                                                                                                                                                                                                  | `MEASURE` plus the file, table, slash and upload hooks; the collapsed rail at 768, 1024, 1280 and 1440 — on the two media Tools and their empty/loaded entries `measureCollapsedRail` returns every control, not only the shell's; the open mobile Sheet at 360, 375 and 390                                                  | injection |
| `drop-zone-pointer`           | the background drop zone is a dashed box for a pointer and only a file button for a finger                                                                                                                                                                 | `DROPZONE`, per page                                                                                                                                                                                                                                                                                                          | injection |
| `column-order`                | the cover generator's two columns are on the side of the breakpoint its rule names                                                                                                                                                                         | `LAYOUT`, per page; below 1280 only — at 1280 and 1440 the desktop workbench claims own the geometry                                                                                                                                                                                                                          | injection |
| `preview-default-ratio`       | at the default ratio the preview is capped on a narrow screen and exactly its column on a wide one                                                                                                                                                         | `LAYOUT`, per page; below 1280 only; opens 导出 and picks 16:9                                                                                                                                                                                                                                                                | injection |
| `preview-cap`                 | on 1:1 the preview is capped on a narrow screen and still fills its column on a wide one                                                                                                                                                                   | `LAYOUT`, per page; below 1280 only; opens 导出 and picks 1:1                                                                                                                                                                                                                                                                 | injection |
| `tab-row-pinned`              | the tab row keeps its place while the page scrolls, and does not sit over the preview                                                                                                                                                                      | `STICKY`, per page; below 1280 only; opens 内容                                                                                                                                                                                                                                                                               | injection |
| `pinned-action-row`           | the Image to PDF result row keeps its place while the page list scrolls, and does not sit over the last row                                                                                                                                                | `RESULT_ROW`, per page; narrow pass only                                                                                                                                                                                                                                                                                      | injection |
| `pinned-result-row`           | below 1280px the Image cropper result row stays at the viewport's bottom whether or not the page scrolls                                                                                                                                                   | `PINNED_RESULT_ROW`, per page; only the two `image-cropper` entries below 1280px, at every narrow width and scheme                                                                                                                                                                                                            | injection |
| `cropper-geometry`            | the Image cropper draws its ratio grid, format row, circular frame, handles and guide lines as declared                                                                                                                                                    | `measureCropperGeometry` / `CROPPER_GEOMETRY`, per page; switches 圆形头像 on, reads, then switches it off                                                                                                                                                                                                                    | injection |
| `media-workbench`             | both media Tools draw the shared three-column workbench in both sidebar states, with equal fixed rails, a flexible centre holding its fitted media in proportion, and no page or rail scrollbar                                                            | `measureMediaWorkbench` / `MEDIA_WORKBENCH`, per page; at 1280×900 and 1440×900 on `cover`, `image-cropper` and `image-cropper-empty`; expanded then collapsed then expanded again                                                                                                                                            | injection |
| `cover-workbench`             | from 1280px the Cover generator shows 内容 in the left toolbar and 样式 and 导出 in the right, with every declared routine control present once, visible and inside its rail, and no tabs                                                                  | `MEDIA_WORKBENCH`, per page; only the `cover` entry at 1280×900 and 1440×900, both sidebar states; `COVER_ROUTINE_CONTROLS` is the complete declared inventory                                                                                                                                                                | injection |
| `cropper-workbench`           | the Image cropper's desktop workbench puts the file row, message, 常用比例, 旋转与翻转 and 三分线 on the left, 圆形头像, 导出 and result feedback on the right, and the stage with its 裁切框 readout in the centre                                        | `MEDIA_WORKBENCH`, per page; only the loaded `image-cropper` entry at 1280×900 and 1440×900, both sidebar states                                                                                                                                                                                                              | injection |
| `cropper-empty-workbench`     | with no picture the Image cropper keeps the three-column skeleton, shows its upload empty state in the centre, and leaves the side controls visible but disabled                                                                                           | `MEDIA_WORKBENCH`, per page; only `image-cropper-empty` at 1280×900 and 1440×900, both sidebar states                                                                                                                                                                                                                         | injection |
| `cropper-load-stable`         | at 1280px and up, loading a picture into the empty Image cropper keeps the workbench skeleton, its rails and its controls at the same geometry                                                                                                             | `measureCropperSkeletonLoad` / `CROPPER_SKELETON`, per page; only `image-cropper-empty` at 1280×900 and 1440×900; reads the empty skeleton, loads the shared fixture, reads again, then presses 移除 to restore the empty state                                                                                               | injection |
| `cover-icon-results`          | the Cover generator's icon result list is the one internal scroller — a wheel still scrolls it while its scrollbar is hidden and the page stays at rest                                                                                                    | `measureIconResults` / `ICON_RESULTS`, per page; only `cover` at 1280×900 and 1440×900; a real CDP wheel scrolls the list and resets it, in both sidebar states                                                                                                                                                               | injection |
| `selection-toolbar-clearance` | the toolbar that follows a selection sits outside the selected words, below the pinned row, and inside the viewport                                                                                                                                        | `SELECTION_CLEARANCE`; `selectTextOnce` first                                                                                                                                                                                                                                                                                 | injection |
| `convert-menu-box`            | the 转换为 menu in the selection row is drawn with height, inside the viewport, never taller than its twelve rows, and shorter than them when the window has less room                                                                                     | `measureConvertMenu`                                                                                                                                                                                                                                                                                                          | injection |
| `image-panel-clearance`       | the panel an image gets sits outside the picture it edits, below the pinned row, and inside the viewport                                                                                                                                                   | `IMAGE_PANEL`; `selectImageOnce` first                                                                                                                                                                                                                                                                                        | injection |
| `block-handle-clearance`      | 在上方插入 and 块手柄 sit beside the block they name, clear of that block's text, below the pinned row, and inside the viewport                                                                                                                            | `BLOCK_HANDLE`; caret in the first block first                                                                                                                                                                                                                                                                                | injection |
| `block-submenus`              | 块操作's two submenus open into the card's own second column, and every row of both answers at the control floor                                                                                                                                           | `measureBlockMenus`                                                                                                                                                                                                                                                                                                           | injection |
| `pinned-toolbar-row`          | the row above the canvas keeps the viewport's top while the page scrolls, does not narrow the words' measure, keeps the caret's line below it, holds its two wider states inside its own box, and is centred over the canvas without outgrowing the column | `PINNED_ROW`, `CARET_LINE`, `ROW_FIT`, `ROW_BOX`                                                                                                                                                                                                                                                                              | injection |
| `slash-menu-box`              | the slash menu's box sits below the pinned row and inside the viewport, within the cap the surface that places it passes                                                                                                                                   | `measureSlashMenu`; the hook runs last                                                                                                                                                                                                                                                                                        | injection |
| `format-row`                  | the Image Converter's five format cards sit in one row in their declared order, and the 转换 button stays inside the first 1024×900 screen                                                                                                                 | `FORMAT_ROW`, per page; only at 1024×900 on the `tool` page                                                                                                                                                                                                                                                                   | injection |
| `desktop-shell`               | the desktop shell's geometry at 768px and up, with Tool pages filling the main area from 1280px up and the 404 keeping its 960px column                                                                                                                    | `measureDesktopShell` / `DESKTOP_SHELL`, per page; at 768×900, 1024×900, 1280×900 and 1440×900; Category pages also read the wrapper, h1/empty state, grid and every card, Tool pages read their full-width-at-1280 wrapper and h1, and the 404 reads its 960px wrapper and h1, in both sidebar states                        | injection |
| `mobile-sheet`                | the mobile Sheet opens from the header trigger with its localized controls inside a viewport-sized box                                                                                                                                                     | `measureMobileSheet` / `MOBILE_SHEET` + `MEASURE_MOBILE_SHEET`, per page; at 360×900, 375×667 and 390×900; reads the Sheet and overlay boxes, accessible title/description, close control, the six Category links in order, the footer note and the content overflow, then closes via the Sheet's own control                 | injection |

The per-Claim prose the comments carried is now this table plus the module's
bullet for that Claim: the table keeps the Claim's own sentence and the reading
that produces it, the module keeps the rule and its numbers, and the record
keeps the exact `falsification` declaration the roster prints. A source route's
full sentence and an injection entry's `note` are in `touch-target-claims.mjs`;
`references/touch-targets.md` carries the reasons beside the reading builders
and hooks.

## The falsification table

`FALSIFY` is one entry per geometry property the Claims guard: what to break (a
selector, a property, a value), which Claim must notice, and the case it binds
at.

- **`case` belongs to the entry**, not the mode, because the property decides
  where it binds: the preview cap only exists below the breakpoint and only a
  short screen makes it bind; the tab row reads 43 at 375×667 and 41 at 360. An
  entry measured where its property does not bind proves nothing.
- **`page` must be named when the property belongs to a page other than
  `FALSIFY_PAGE`** (the cover generator). A Claim is only proved on the page the
  sweep measures it on, and a selector that matches nothing there would leave
  the Claim green — "the injection proved nothing", not a pass (#161).
- **`touch: true`** says the property only binds for the phone pass. The desktop
  pass is the default and is the strict case for the 44px floor; a Claim about
  what `hover: none` does cannot be proved from it.
- **`note`** is the entry's own prose: why it binds where it does, and what it
  reddens. It is the record of an injection that was run, or — for `order: 2` on
  the canvas column and `max-width: 50%` on the pane — written from the
  mechanism and recorded as such.

The injection itself is **unlayered**, inserted as a `<style>` element and
removed again rather than overridden, so each entry starts from the page as
shipped. It must be **synchronous** in effect: `transform: scale(0.5)` on a
control with `transition-all` reads the old geometry and turns the _restored_
phase red; a guard that changes the page asynchronously is not a guard for a
synchronous reading. It must reach the **hit area**, not just the box: a 46px
overlay leaves `min-height: 30px` proving nothing; `display` cannot be animated,
so the control is simply not drawn when the Claim is asked. `!important` is what
lets an injection beat React's inline `top` on the selection bar, image panel,
block rail and pinned row; the source route remains the only way to prove the
"does not cover the words / picture / block" halves.

The `desktop-shell` entries added by #360 still bind at 1440×900: a centred
960px Category wrapper on `category-convert` and on the empty `category-dev`
(plus a collapsed-only wrapper cap), `max-width: none` and `max-width: 400px` on
the whole-card link (the 560px maximum and 480px minimum), `margin-left: 40px`
on the card (left alignment), and `grid-template-columns: 1fr` on the grid (the
480px-minimum column threshold). Each reddens the Category line it names while
the shell lines stay green.

The `not-found` pair added by #361 still binds at 1440×900:
`margin-inline: auto` centres its 960px column again and `max-width: none`
stretches it to the main area, each reddening only the 404 column line while the
shell lines stay green. For Tool pages #395 replaces the old #361 column
entries: `max-width: 960px` on `[data-slot="tool-page"]` at 1280×900 and at
1440×900 restores the old cap and reddens the Tool column line in both sidebar
states, the same rule scoped to
`[data-sidebar="collapsed"] [data-slot="tool-page"]` at 1440×900 leaves the
expanded reading green and reddens only the collapsed half, and
`min-width: 1000px` scoped the same way at 1024×900 proves the 960px cap still
holds below 1280 (the collapsed main area there is 961px, within the ±1px
tolerance of 960px, so only a wider injection escapes it). A further
`reading-measure` entry at 1440×900 puts `max-width: 960px` on
`[data-slot="tool-page"]`: the column stops filling the main area while the
720px card still fits and stays centred, so only the column-width clause
reddens.

#365 rewrote the shell entries for the official Sidebar at 768px and up. At
1440×900: `[data-slot="page-shell"] { max-width: 1212px }` stops the main area
and header short of the viewport; `[data-slot="sidebar-gap"] { width: 300px }`
pushes main off the sidebar's right edge; the expanded-only
`[data-sidebar="expanded"] [data-slot="site-nav"] { width: 300px }`, the
`site-nav` `left: 10px`, `top: 10px`, `position: static` and `height: 600px`
each move one shell box;
`[data-sidebar="collapsed"] [data-slot="site-nav"] { width: 120px }` and
`[data-sidebar="collapsed"] [data-slot="site-main"] { flex: 0 0 1000px }` prove
the 48px rail and the 208px widening; the header's `margin-left: 40px`,
`margin-top: 10px` (its top edge leaving the main area's), `position: sticky`,
the inner row's `padding-block: 32px`, the trigger's `margin-left: 40px` /
`order: 2`, the theme toggle's `margin-right: 40px`,
`[data-slot="sidebar-content"] { overflow: hidden }`, the shell note's
`margin-bottom: 40px` / `width: 400px`,
`[data-slot="sidebar-footer"] { margin-bottom: 40px }` (its bottom edge leaving
the viewport's) and `site-main`'s `margin-top: 10px` prove the header, footer
and top-edge readings. Two more entries at 768×900 take the site Button trigger
and the shell note to `display: none`, each reddening only its own `hit-areas`
line.

#366 adds the mobile Sheet entries at the three narrow cases. `mobile-sheet`:
`[data-mobile="true"] { width: 200px }`, `{ width: 400px }` (the right edge past
the 360px viewport), `{ left: 24px }`, `{ position: static }`,
`{ height: 500px }` and `{ height: 1000px; padding-bottom: 100px }` (the bottom
edge past the 900px viewport while the padding keeps the footer on the
viewport's bottom) move the Sheet's box;
`[data-slot="sheet-overlay"] { width: 100px }` stops the overlay short of the
viewport and `{ position: absolute; height: 100dvh }` keeps it covering the
viewport while no longer fixed; `[data-slot="sheet-title"] { display: none }`
removes the accessible title from the rendered tree;
`[data-mobile="true"] [data-slot="site-nav-link"] { display: none }`,
`[data-mobile="true"] .site-nav-label { display: none }` and
`[data-mobile="true"] [data-slot="sheet-close"] { display: none }` break the
links, their visible names and the close control;
`[data-mobile="true"] [data-slot="shell-note"] { margin-bottom: 40px }` and
`[data-mobile="true"] [data-slot="sidebar-content"] { overflow: hidden }` break
the footer note and the content scroll. Three `hit-areas` entries at 360×900,
375×667 and 390×900 take the open Sheet's Category links, shell note and close
control to `display: none`; the hook reads the `.touch-target` elements inside
`[data-mobile="true"]`, so each reddens its own `(open sheet)` lines.

#383 added one `pinned-result-row` entry at 390×900 and a second at 1440×900 on
`image-cropper-empty`, and the review fix added one `cropper-geometry` entry at
1440×900 on the `image-cropper` page:
`[data-slot="cropper-ratios"] [role="radiogroup"] { grid-template-columns: 1fr }`
collapses the two-column ratio grid into one column, so the ratio line goes red
while the format width, circle radii, handle bounds and grid hairline lines stay
green. The claim's reading switches 圆形头像 on itself, reads that circle mode,
and switches it off again before returning. #401 retired `pinned-result-row`
with the desktop full-width sticky row, and the #398 review fix restores the
claim for the below-1280px sticky row: its two entries are now
`position: static` at 390×900 on the loaded `image-cropper` page and
`margin-top: 0` at 1024×900 on `image-cropper-empty` (the second moved from
1440×900 because the claim no longer runs at 1280px and up).

#401 adds 26 entries for the media workbench and its new Claims. Ten
`media-workbench` entries break the shared geometry: a 200px left rail at
1280×900, `flex: 0 0 400px` on the centre at 1280×900, a 200px-tall left rail, a
1200px-tall workbench, the Cover preview at `width: 150%` and at
`aspect-ratio: 1 / 1 !important`, the Image cropper stage view at
`max-width: 200px !important` and `aspect-ratio: 1 / 1 !important`, and two
`data-sidebar="collapsed"`-scoped rules (the centre at 1280×900 and the right
rail at 1440×900) so the collapsed reading is proved as well as the expanded
one. Three `cover-workbench` entries hide 导出, move 样式 out with a negative
left margin and hide the 字体大小 slider. Five `cropper-workbench` entries
move 常用比例 out of the left rail, hide the 裁切框 readout, move the result out
of the right rail, hide 圆形头像 and hide the result only under
`data-sidebar="collapsed"`. Three `cropper-empty-workbench` entries hide the
left rail's controls, the empty state's 选择图片 button and the right rail.
Three `cover-icon-results` entries restore `scrollbar-width: auto`, make
`overflow-y: hidden` so the wheel cannot move the list, and restore the
scrollbar only under `data-sidebar="collapsed"`. Two `hit-areas` entries hide
the Cover icon rows and the Image cropper's 圆形头像 switch only in the
collapsed state, proving `measureCollapsedRail` scans the media workbench
controls in both sidebar states (expanded stays green, collapsed lines turn
red).

The #398 review fix adds four entries on top of #401: the two restored
`pinned-result-row` entries above, one `cover-workbench` entry that hides
`#cover-left-text` so the new complete routine-control inventory goes red, and
one `cropper-load-stable` entry that sets the file row's `min-height` to 0 at
1280×900 on `image-cropper-empty` so the empty slot collapses while the loaded
row keeps its content height and the skeleton moves.

Every entry either has been watched go red by hand or is one of the two
mechanism-written entries; the runs are recorded in
`apps/web/docs/design/log.md`, and `FALSIFY_PAGE` is the default page.

## The coverage rule

`routeOf(claim)` is the one reader of a Claim's declaration: `none` when it says
nothing, `injection` when an injected style proves it, `source` when only a
source change can. `falsificationRoster(names)` prints each Claim's route at the
start of a falsification run — the `--claim` filter passes its name set, so a
narrow run prints the selected routes — because "which of these guards has ever
been red, and how" should be something the run says rather than something a
reader assembles.

`coverageProblems()` is deliberately two-sided:

- a Claim that says an injection proves it **must** have an entry in `FALSIFY` —
  an unproven declaration is the same gap wearing a better word;
- a Claim that says an injection cannot prove it **must not** have one — an
  entry is what proves an injection, and a Claim cannot be proved by the thing
  it says cannot prove it;
- an entry **must** name a Claim in the registry: an entry pointing at nothing
  proves nothing.

These are checked before the browser is asked for, because a Claim that cannot
say how it goes red is a source-level mistake, and finding it should not cost a
connection, a navigation or thirty seconds. `--claim` and `--case` filter the
entries a run executes; `coverageProblems()` still reads the whole registry.
