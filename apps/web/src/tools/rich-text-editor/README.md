# Rich Text Editor

A place to write on this site: one document at a time, edited in the browser.
The canonical document is ProseMirror JSON, and its title is the document's own
first line rather than a second input beside the canvas. The draft lives in this
browser's IndexedDB, and the toolbar says what happened to it. A picture you
insert is the one thing the page sends anywhere: it is uploaded to this site's
own store, and both exports write the picture's absolute URL. The decision is in
`docs/adr/0021-the-rich-text-editor-uploads-its-pictures.md`.

The Tool's own design rules, the command table's contract, the keyboard
shortcuts, the toolbar's groups and hit areas, the save-state machine and its
sentences, the two menus' placement and keys, the input rules StarterKit
supplies, the import and paste rules, the export and filename rules, the two
placeholders and why the canvas is not a `.touch-target`, are in
[`rules.md`](./rules.md).

## Layout

```
RichTextEditor.tsx                       the writing surface: the draft gate, TipTap, the extensions, the canvas typography, the paste sanitiser
toolbar/toolbar.tsx                      the row above the canvas: 撤销, 重做 and 插入图片 in the middle, the conditional 表格, the save status and 文件 at the right end
file-menu/file-menu.tsx                  the file menu: 导入, the two exports and 清空, with its hidden input and its confirmation
slash-menu/slash-menu-extension.ts       `/` at a line start or after whitespace in a paragraph or heading at any depth, the rows filtered to the commands that can act at the caret (with the list rows withheld on a heading by decision, #298), and the plugin that follows the caret and takes the menu down when the query matches nothing
slash-menu/slash-menu.tsx                the menu itself: its two labelled groups, rows, arrow keys, Enter and — on the `/` path only — Tab, also drawn by 在上方插入
slash-menu/apply-slash-command.ts        what applying one 插入内容 row does, shared by the slash menu and the insert button
pinned-row/pinned-row.tsx                the wrapper that pins the row: `sticky top: 0`, the page background behind the card's corners, the layer under the floating surfaces, the band the three fixed surfaces read, and the caret's scroll padding
selection-toolbar/selection-toolbar.tsx  the row that follows a selection: 转换为 at the leading edge, the marks and the link, drawn where `core/selection-toolbar.ts` places it; it receives the `Mod-K` request (#251) and mounts in its link-only state when that request arrives at a caret (#253)
convert-control/convert-control.tsx      the row's 转换为: one 44px trigger opening the table's twelve conversion rows in a registry popover, with the selection's own construct marked and the shared value list drawing the rows (#286)
command-toggle/command-toggle.tsx        one command as a toggle, the pressed state's one appearance and hit area
link-control/link-control.tsx            the link action's trigger, field, 应用 and 移除
image-insert/image-insert.tsx            插入图片: the button, the hidden file input it opens, and where a menu's file belongs (above a named block, or at the caret)
image-panel/image-panel.tsx              the panel an image gets while selected: 替换, 替代文本, 删除, and the four width presets
image-upload/image-upload-block.tsx      the upload block's node view: the three states, the stage word, and its two controls
image-upload/upload-state.tsx            the React context that carries the live uploads outside the document: the map keyed by identity, the abort handle and the "another file" callback (the entry type and its transitions are `core/upload-entries.ts`'s)
table-control/table-control.tsx          the conditional 表格 control: the contextual row/column menu, drawn only while the caret is inside a table
block-handle/block-handle.tsx            the rail: 在上方插入 and 块手柄, the 块操作 menu with its actions, its 转换为 and 对齐 columns and 代码语言's form, the insert menu, the handle's placement and hover, and the drop line's div
value-menu/value-menu.tsx                the "current value" menu's list: the rows with `aria-current` and the arrow-key walk, the one close rule; drawn by 转换为 and 对齐 in 块操作's second column (the popover trigger half retired with 块类型 in #251)
value-menu/menu-focus.ts                 the enabled-row walk and the first-enabled-row open focus: the value menus and 块操作 take both, 插入内容 only the open focus because its arrows index a filtered list
editor/execute.ts                        what each command does: one executor for all five surfaces, whether each one can act at the caret, the table's seven, the block's eight transactional operations, 代码语言's setBlockLanguage, and the selection's active-construct test
editor/download.ts                       the one blob-and-anchor download: the two exports and 下载图片's own bytes
editor/align-extension.ts                TextAlign configured for the two node types and three values, with its four key bindings removed
editor/block-drag.ts                     the decoration that dims the block a drag is moving
editor/image-extension.ts                the image node: base64 allowed, width as a percentage, clamped to the measure
editor/image-upload-extension.ts         the upload block's node: an atom with one identity, no content, no HTML parse rule, and the React node view
editor/insert-image.ts                   the one insert the toolbar, a drop, a paste and 在上方插入's row share, and the one replacement 替换 uses
editor/migrate-draft.ts                  the pass that uploads a legacy draft's data: pictures when it opens: which pictures, which file, one at a time, and the transaction that rewrites a source without entering the history
hooks/use-block-drag/use-block-drag.ts   the drag gesture on 块手柄: the press, the 4px threshold, pointer capture, Escape, the dimmed source and the drop line's view
hooks/use-editor-command-state/…         the state at the cursor, read through TipTap's selector
hooks/use-selected-image/…               the image the selection is on, as the panel needs it
hooks/use-viewport-reposition/…          the one-per-frame redraw a fixed-position row needs on scroll and resize
core/commands.ts                         the one command table, its filters, the slash menu's subset and the conversion predicate
core/slash-trigger.ts                    the slash menu's prefix rule: a line start or Unicode whitespace, and why the byte-order mark is not one
core/slash-scope.ts                      the slash menu's vertical scope: a paragraph or a heading at any depth, except the document title and a code block
core/align.ts                            alignment's model: the two node types, the three values, and the one canonical HTML form both directions share
core/block.ts                            the block handle's rules: its words, the row plan with the six operations and the node rows (下载图片, 清空表格内容, 代码语言), the rail's height, the 44px and 4px constants, the two homes' placement under the pinned row's band, and the drop arithmetic
core/selection-toolbar.ts                where the selection toolbar goes: above the words, below them when the pinned row leaves no room, never inside the row's band, and inside the viewport at either edge
core/code-language.ts                    a code block's language: the field's one rule, the row's words and the value both writers read
core/table.ts                            the table's rules: the one default size and the seven actions' words
core/image-panel.ts                      the panel's rules: the four presets, the four controls' words, and where the bar sits under the pinned row's band
core/admission.ts                        what an image may be: the sniffed type, the two per-file limits, the count, and what a replacement is measured against
core/blob-host.ts                        the one reader of the public store host: the export's absolute URL, the import's document spelling, and the same-origin fallback
core/upload-block.ts                     the upload block's vocabulary: the node's name, the three stages, a fresh identity, the one reading of an identity, and the one state derivation
core/upload-entries.ts                   the live map's entry type and its six transitions: inserted, staged, stored, refused, unfinished, cancelled
core/document.ts                         what an empty document is, whether it says anything, where its title comes from, and the two readers both writers share (code text and heading level)
core/draft.ts                            the stored record's shape, its schema version and the guard that reads it back
core/save.ts                             the save-state machine: the 800ms debounce, the flush, the retry and old-revision rejection
core/copy.ts                             the save-state sentences, the retry label, the disabled history and block reasons, the clipboard refusal, the menus' sentences, the import confirmation's and the three image refusals
core/markdown.ts                         ProseMirror JSON to GFM
core/markdown-import.ts                  GFM to ProseMirror JSON
core/html.ts                             ProseMirror JSON to a complete standalone HTML document
core/html-import.ts                      sanitised HTML for the import and paste paths
core/import.ts                           which format a chosen file is, and the picker's accept value
core/naming.ts                           the filename rules: the export title, the image's alt text, the date and the extension
draft/draft-store.ts                     the hand-written IndexedDB store: open, read, write, remove
hooks/use-draft/use-draft.ts             the timer, the store and React: silent restore, debounce, flush, retry, clear
core/__tests__/commands.test.ts          the table's contract in Vitest
core/__tests__/slash-trigger.test.ts     the slash trigger's prefix truth table in Vitest
core/__tests__/slash-scope.test.ts       the slash menu's vertical truth table in Vitest: every block that opens it and the two that keep the slash
core/__tests__/align.test.ts             alignment's model: its two node types, three values, and the canonical form
core/__tests__/admission.test.ts         the image rules: each sniff, each limit, and the document's count
core/__tests__/image.test.ts             the image rules: the width clamp, the refused alt text, and the three spellings of a stored picture
core/__tests__/upload-block.test.ts      the upload block's state table: no entry, each stage, each refusal, and the identity
core/__tests__/upload-entries.test.ts    the live map's six transitions, as data
core/__tests__/blob-host.test.ts         the host reader, its same-origin fallback and both directions, with the environment set inside the test
core/__tests__/table.test.ts             the table's rules: the default size and the seven actions
core/__tests__/image-panel.test.ts       the panel's rules: the four presets, its words, and where the bar goes under the band
core/__tests__/selection-toolbar.test.ts the selection row's placement: the words' side, the band, and the viewport's edges
core/__tests__/block.test.ts             the block handle's rules: the menu's words, the row plan per node type, the rail's placement, the drop boundary and move
core/__tests__/code-language.test.ts     the language field's rule, the row's words, and the form both writers read
core/__tests__/save.test.ts              the state machine's transitions in Vitest
core/__tests__/copy.test.ts              the save status's wording, the menus' and the disabled reasons' words, and the punctuation in Vitest
core/__tests__/draft.test.ts             the stored record's guard in Vitest
core/__tests__/document.test.ts          the title, and the emptiness the import asks about
core/__tests__/markdown.test.ts          the Markdown writer, in GFM's terms
core/__tests__/markdown-import.test.ts   the Markdown reader, in the writer's terms
core/__tests__/html.test.ts              the standalone document and its escaping
core/__tests__/html-import.test.ts       the sanitiser: kept blocks, dropped scripts, importable task lists
core/__tests__/import.test.ts            the format rule, by name and then by content
core/__tests__/naming.test.ts            the filename rule, including the empty-title fallback
meta.ts                                  the Tool Registry entry
qa-checklist.md                          the manual QA checklist: what the gate asserts and what a person still checks
rules.md                                 this Tool's own rules, linked from this file
README.md                                this file: what it does, its files, a run, and the contract
```

```
apps/web/e2e/
  rich-text-editor-page.ts   the gate's page actions: open, type, select, press a control at its coordinates, read the store
  rich-text-editor.spec.ts   what the gate asserts on every pull request
```

The spec's `test.describe` names are its sections, and a dispatch names one of
them rather than a line.

## How a run works

1. **Open.** The route renders the shared `ToolPage` shell, a toolbar-shaped
   placeholder and an empty canvas. The editor is created in an effect after
   hydration (`immediatelyRender: false`), and only once the draft store has
   answered, so the server never renders a contenteditable and a late restore
   never lands on a cursor that is already typing. The placeholder is the
   toolbar's own height, so the canvas does not jump when the editor arrives.
2. **Restore.** One IndexedDB record is read before the editor exists: a schema
   version, the ProseMirror JSON document and its timestamp. A valid record
   becomes the editor's initial content, silently and with no prompt. No record,
   or one this build cannot read, is simply the empty document; a failed read is
   an empty canvas rather than a failure the visitor has to answer.
3. **Start.** The empty document is a `doc` with two empty text blocks: a
   `heading` at level 1 and a `paragraph`. The Placeholder extension
   paints 无标题 on the empty title heading and 输入 `/` 插入内容 on the
   document's first body block. An empty line the visitor makes with Enter
   paints nothing: that sentence is about an empty document, not about every
   empty line.
4. **Type.** A click puts the caret in a block and a real keyboard writes into
   it. The first keystroke in the paragraph makes it non-empty, so its
   placeholder disappears; the title's sentence stays until the title itself is
   typed.
5. **Save.** Each change moves the status to 未保存 and starts an 800ms window.
   When it closes the status is 保存中 while the record is written,
   then 已保存到本机. A change during a write starts its own window and makes
   the older completion stale, so a slow write cannot report "saved" over text
   it never saw. Hiding the page writes at once instead of waiting; if the
   browser refuses the write, the status says 保存失败，草稿还在页面上。 and
   a 重试 control re-attempts exactly the operation that failed.
6. **Format.** The row above the canvas holds 撤销, 重做 and 插入图片 in the
   middle, the save status and 文件 at the right end, and 表格 while the caret
   is in a table. Every control is a real `<button>` with its own 44px box; the
   two history buttons say why they are disabled when they are
   (先做一步修改。 / 先撤销一步。). The document's formatting commands live
   where they act: a selection of text shows the selection toolbar, whose
   leading 转换为 opens the twelve constructs the line can become with the one
   in force marked, whose six marks toggle with `aria-pressed` and whose link
   field sets, edits or removes a link, and typing `/` opens the menu of the
   constructs a line can become or receive. A selected node — a picture, an
   upload block — holds no words, so that row is not drawn for it: the picture
   draws its own 图片操作 panel and the block its own 换一个文件, and nothing
   else (#284). 高亮 is the sixth mark, and its `<mark>` carries no colour — the
   fill is the site's token. Undo and redo work from the row and from the
   keyboard, because they are the editor's own history.
7. **Handle a block.** The rail's second button, 在上方插入, and its
   44×44 块手柄 are always in the document and in the tab order. The handle is
   drawn beside the block holding the caret, moves to the block under the
   pointer, and the pair sits in the page's gutter or in the canvas's 100px
   inset so that neither covers a glyph. Pressing the handle at its coordinates
   opens the 块操作 menu: 上移 / 下移 / 删除, 复制块 / 拷贝文字 / 清除格式, a
   hairline, 转换为 — a second menu holding the constructs a block can become
   (正文, 标题 1–6, the three lists, 引用, 代码块), from the command table's own
   predicate and in its order — and, where the node adds one, 下载图片 on an
   image, 清空表格内容 on a table, or 代码语言 on a code block. 代码语言 names
   the language in force (代码语言：无 when there is none) and opens one field
   prefilled from the node's attribute; 应用 writes the trimmed value and an
   empty field clears it. The actions run the block's own executor map on the
   block the handle names, and the conversion rows run the table's block
   commands there. 复制块 puts an identical copy after the original and
   one 撤销 removes it; 拷贝文字 writes the block's words to the clipboard, says
   so on the refusal line if the browser refuses, and is disabled with its
   reason on a block with no words; 清除格式 leaves a plain paragraph with
   unmarked text and one 撤销 restores the type and the
   marks; 下载图片 downloads the image node's own bytes; 清空表格内容 empties
   every cell and keeps the frame. 上移 on the first block, 下移 on the last
   and 拷贝文字 on an empty block are disabled, and each row carries the
   sentence that says why for the pointer and for a screen reader. 转换为 is a
   menu item with `aria-haspopup="menu"`; its `aria-expanded` follows the menu,
   the arrow keys reach and open it, and Escape closes the submenu back
   into 转换为 before a second Escape closes 块操作 to the handle. A block that
   cannot become another — an image, a table, a rule — carries no 转换为 row.
   Applying a row closes the menu and leaves the caret in the
   canvas. 在上方插入 opens the same 插入内容 menu `/` does, with the
   same 转换为 and 插入 headings, and a chosen construct lands above the block
   the rail names; dismissing it changes nothing, because the page opens that
   menu itself and writes the paragraph above only when a row is
   applied. 图片 is the row that writes nothing even then: the image is inserted
   at the named block's own position once the picker returns a file, so
   dismissing that picker leaves the document and the draft exactly as they
   were, and the position it remembered is spent by the dismissal too. A press
   on the handle that moves less than 4px is still a press; crossing that
   distance starts a drag, which dims the block, draws a 2px ink line at the
   drop boundary, and on release reorders the document in one transaction —
   one 撤销 puts it back, and Escape mid-drag changes nothing. There is no
   auto-scroll and no ghost following the pointer.
8. **Write without the mouse.** Typing `/` at a line start or immediately after
   whitespace opens the slash menu at the caret, in a paragraph or a heading at
   any depth — a body heading, a list item's first paragraph, a quote's
   paragraph or a table cell's paragraph — while the document title and a code
   block keep the slash as text. What follows filters it (`标题` leaves the six
   headings), the arrow keys move the highlight, Enter or Tab deletes the typed
   `/query` and applies the command — Tab neither moves the focus out of the
   editor nor inserts a tab — and Escape closes the menu and leaves the slash as
   text. A space ends the match, so `/标题 ` is text rather than a command
   nobody can see. A query that matches no row closes the menu at once rather
   than drawing an empty box, and the suggestion session stays open, so one
   backspace back to a matching query brings the menu back; a query whose
   matches the caret's block cannot take is the same empty match and closes the
   same way. The rows are the table's block commands, drawn under two labelled
   groups: 转换为 holds the twelve that replace the line's construct
   (正文, 标题 1–6, the three lists, 引用, 代码块) and 插入 the three that put a
   new node there (分隔线, 图片, 表格). A top-level paragraph keeps all fifteen;
   a body heading keeps 正文, the six headings, 引用, 代码块 and the three
   inserts and loses the list rows by the #298 decision rather than by `can()`;
   a list item's first paragraph keeps 正文, the three lists and the three
   inserts and loses the six headings, 引用 and 代码块. The partition is the
   command table's own `convertsBlock` predicate, a heading appears only while
   its group has a matching row, and the arrow keys still walk the flat list —
   the filtered rows in the table's order — so neither Enter nor Tab can land on
   a heading.
9. **Type Markdown.** `#`/`##`/`###`, `-`, `1.`, `>`, a backtick pair, a fenced
   backtick block, `---`, `**`, `*` and `~~` become their block or mark as they
   are typed. Each rule needs its complete construct, so `#没有空格`,
   `-没有空格`, `` `未闭合 `` and `**未闭合` stay text — the gate holds both
   ends.
10. **Select and format.** A selection of text shows the floating toolbar just
    above the words (below them when there is no room above), with 转换为 at its
    leading edge, the six inline marks and the link action; pressing one applies
    it to the document selection the editor holds, and `Mod-K` opens the link
    field in the same row. 转换为 opens the table's twelve conversion rows in a
    menu below the trigger, marks the construct the selection already is with
    `aria-current` and converts every block the selection touches — a selection
    spanning two constructs marks none — and its menu closes on a commit, on
    Escape (back to the trigger) or on an outside press, while the row stays on
    screen so the marks are one press away (#286). A selected node is not a
    selection of words, so that row is not drawn for it: a picture draws only
    its 图片操作 panel, and `Mod-K` there opens nothing, because a link is a
    mark on text (#284). With a caret and no selection the row is absent too,
    except for `Mod-K`: the request mounts it in a link-only state anchored at
    the caret, so the field opens at a caret too — prefilled with the address
    when the caret is inside an existing link (#253).
11. **清空.** The file menu's 清空 replaces the canvas with `EMPTY_DOCUMENT`
    without emitting an editor update, and removes the stored record rather than
    writing an empty one. A reload therefore finds no draft to restore. A write
    that was already in flight is made stale by the revision bump, and IndexedDB
    runs the removal after it.
12. **Export.** The file menu's 导出 Markdown and 导出 HTML ask the editor for
    its JSON and hand it to the pure writer for that format. The writer returns
    a string; the toolbar wraps it in a blob, mints a temporary object URL,
    clicks an anchor named by `core/naming.ts`, and revokes the URL on the next
    task. The browser saves the file, so the gate can read the bytes back. The
    name is the sanitised title and today's local date with the format's
    extension, capped at 40 title characters, or 文档 with the date when the
    document has no title. An empty document exports as an empty Markdown file
    and an HTML file whose article is empty; both are still complete files.
13. **Import.** The file menu's 导入 row opens the hidden file input. The chosen
    file is read as text and its format is decided by `core/import.ts` from the
    extension (falling back to the content when the name says nothing). Markdown
    goes through `importMarkdown` to JSON — the reader for the writer, tables
    and images included (#220) — and its images then meet the same admission an
    inserted file does; HTML goes through `importHtml` and then through TipTap's
    `setContent`, whose DOMParser is the final word on the document either way.
    An image that breaks a rule is replaced by its alt text and the first rule's
    sentence is painted above the canvas, where a refused insert says the same
    thing. If the draft says anything (`isEmptyDocument`), an alert dialog asks
    first: cancelling closes it and changes nothing, confirming replaces the
    document. The confirmed replacement is a `setContent` that emits an update,
    so #209 saves it like any other change. The input's value is cleared after
    every choice, so importing the same file twice works. A file that sanitises
    to nothing leaves the empty document, and a paste of HTML takes the same
    sanitiser through `transformPastedHTML` before ProseMirror sees it.
14. **Read back.** The text is the editor's own document: the gate reads it from
    the contenteditable after typing, and the blocks are not re-seeded from the
    initial content when the page renders again. The same document comes back
    after a reload, marks included, because ProseMirror JSON is what the store
    holds.

## Verification

See [the QA checklist](./qa-checklist.md) for manual checks and the coverage of
`apps/web/e2e/rich-text-editor.spec.ts`. Pure transformations are tested in
`core/__tests__/`. Use `apps/web/docs/design/instruments.md` for measured UI
properties.
