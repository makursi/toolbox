# A global sidebar, and Categories are pages

> **Scope**: this decision binds the site shell — the header, the sidebar and
> its narrow form, the Category pages and the removed footer — and the
> site-level rules that own them (`apps/web/docs/design/layout.md`,
> `apps/web/docs/design/components.md`, `apps/web/docs/design/copy.md`,
> `apps/web/docs/design/instruments.md`, `apps/web/docs/adding-a-tool.md`). It
> amends the footer sentences in
> [`docs/adr/0021-the-rich-text-editor-uploads-its-pictures.md`](0021-the-rich-text-editor-uploads-its-pictures.md)
> and [`docs/adr/0005-no-outbound-requests.md`](0005-no-outbound-requests.md);
> it does not reopen the upload decision, ADR-0007's design language, ADR-0009's
> icons or ADR-0018's component layer.

> **Amendment (2026-12-16, #361):** the shell geometry of this decision — the
> centred 1212px shell, the 220px sidebar, the 32px gap, the fixed 960px content
> and the fixed content-on-collapse — is replaced by the
> **`Desktop shell — a flush sidebar and a full-width content area`** tree in
> [`docs/agents/design-notes.md`](../agents/design-notes.md) (2026-12-16) and
> spec [#358](https://github.com/makursi/toolbox/issues/358). The shell is flush
> to the viewport from 1280px up: a full-width header, a 250px sidebar at the
> left edge with no gap before a main area that fills the rest, a 64px collapsed
> rail whose freed width widens that main area, full-width Category content with
> 480–560px left-aligned Tool Cards, and Tool pages and the 404 keeping their
> 960px column left-aligned at the main area's content edge
> (`apps/web/docs/design/layout.md`). The Category model and routes, sidebar
> contents, collapse behaviour, shell note, footer removal and all other
> decisions above stand.

> **Amendment (2026-12-17, #365):** the desktop geometry in the 2026-12-16
> amendment above is replaced by the
> **`shadcn Sidebar replaces the hand-drawn sidebar`** tree in
> [`docs/agents/design-notes.md`](../agents/design-notes.md) (2026-12-17) and
> spec [#363](https://github.com/makursi/toolbox/issues/363). From 768px the
> official Radix Sidebar is fixed at the viewport's left edge for the full
> viewport height, 16rem expanded and 3rem collapsed; the header sits in the
> main/inset column with a site Button trigger at its left, the shell note is in
> the official `SidebarFooter`, and the existing `toolbox-sidebar` localStorage
> state and pre-paint `data-sidebar` attribute drive the provider
> (`apps/web/docs/design/layout.md`). Below 768px the old horizontal Category
> bar stays until #366 adds the mobile Sheet. The 1280px breakpoint, full-width
> header and 250px/64px widths are retired; the Category and Tool content rules
> moved to 768px. The Category model and routes, sidebar contents, shell note
> copy, footer removal and all other decisions above stand.

> **Amendment (2026-12-17, #366):** the sentence in the 2026-12-17 amendment
> above that keeps the old horizontal Category bar below 768px is replaced by
> the official Sidebar's mobile Sheet: below 768px the header trigger opens the
> Sheet, the six Categories keep their order, icons, names and
> `aria-current="page"` marker, selecting one closes the Sheet before
> navigation, and its close control, Escape and the overlay dismiss it. The
> Sheet carries the localized accessible
> title「分类侧栏」、description「选择要浏览的分类。」and close
> control「关闭分类侧栏」; the shell note sits in its `SidebarFooter`. Its open
> state is transient: it does not change the desktop `toolbox-sidebar` state or
> `<html data-sidebar>`, and no `sidebar_state` cookie or `Ctrl/Cmd+B` is added.
> The horizontal `SiteNav` bar is removed; the Category model, routes, desktop
> 16rem/3rem geometry, shell note copy and all other decisions above stand
> (`apps/web/docs/design/layout.md`, `apps/web/docs/design/components.md`).

Today the homepage is one grid of every Tool. A visitor who wants another Tool
goes back to that grid — by the wordmark or by the Tool page's `返回首页` row —
and opens the next one. The owner asked for a shell built around a collapsible
left sidebar that lists the Categories, a Category page when one is chosen, and
the Tools no longer stacked on one page. The stated requirement was
extensibility and maintainability: adding or changing parts later should stay
cheap. The settled tree is the `Global sidebar` section of
`docs/agents/design-notes.md` (2026-12-16); the spec is #351.

The site's constraints decided most of the shape. Every page is statically
rendered; the content column is 960px; the Instruments and the gate read the
image converter's format row at 1024×900 and the editor's reading measure at 768
and 1024, so a left column that narrowed the content at those widths would
falsify existing readings; colour carries error only; the component layer is one
layer.

## Decision

1. **The sidebar is the site's shell.** Every route, Tool pages and the 404
   included, is wrapped in it. The Tool page's `返回首页` row is removed: the
   shell is the navigation. The 404 keeps its own exit button.
2. **The shell has two shapes.** From 1280px up, the sidebar is a sticky,
   full-height left column beside the unchanged 960px content column; the header
   spans the whole shell and the sidebar starts below it. Below 1280px the
   Categories become a horizontal bar above the content, not sticky, and the
   header stays 960px. This keeps the 960px content column and the 1024/768
   readings unchanged. The wide sidebar keeps only its Category area scrollable
   and pins its note to the viewport bottom.
3. **The sidebar lists Categories only.** A Category page lists its Tools. On a
   Tool page its Category is marked active, on a Category page the page's own
   entry, and on the 404 none; the active state uses no colour. There is no
   visible `分类` heading and no per-Category Tool count.
4. **Categories are declared, flat and single-membership.** A Tool belongs to
   exactly one Category and Categories do not nest. The six definitions
   are开发工具 `dev`, 转换工具 `convert`, 媒体工具 `media`, 生活工具
   `life`, 办公工具 `office`, 实用工具 `utility`, each with one Phosphor
   icon. 转换工具 holds 图片格式转换 and 图片转 PDF; 媒体工具 holds 封面生成器; 办公工具 holds 富文本编辑器.
   The other three are empty, are listed all the same, and show
   `这个分类还没有工具。`. The Category definitions and the Tool Registry are
   the two sources: adding a Tool stays one `meta` field plus the registry
   import, and adding, renaming, reordering or re-iconing a Category is one
   definition.
5. **A Category is a static route, and `/` redirects to the landing Category.**
   `/categories/<slug>` is generated per Category. `/` goes to the first listed
   Category that holds a Tool (currently 转换工具), or to the first Category's
   empty page when every Category is empty. An empty Category remains clickable.
   There is no client-side tab state and no query parameter.
6. **The sidebar collapses to an icon rail.** Expanded entries show icon and
   name; collapsed entries show the icon alone, click an entry goes straight to
   its Category page, and the icon carries an accessible name and a title. A
   separate toggle expands and collapses. The first visit is expanded, the
   collapsed state is remembered in this browser, and below 1280px there is no
   collapse. A collapsed shell note shows its icon alone with the sentence in
   its accessible name and title.
7. **The footer is removed; the shell note takes its place.** The footer's
   default line, shield icon + `本地运行`, moves to the bottom of the wide
   sidebar, pinned to the viewport bottom; on `/tools/rich-text-editor` that
   spot carries `文档在本机，插入的图片上传到本站。`. Below 1280px neither is
   shown at all — a deliberate silence about the shell claim. This amends
   ADR-0021's rule that the footer tells the truth for the page it is on, and
   ADR-0005's note about where the default mark sits.
8. **The hero and the page titles move.** The site-name hero is removed. A
   Category page's h1 is the Category name, a Tool page's h1 is the Tool title,
   and the site name stays in the header wordmark.
9. **The visual language is unchanged.** Warm monochrome, hairline containers,
   the 8px/4px radii, the Tool Card and the type scale stay. Only the shell, the
   navigation and the page organisation move.

## Consequences

- `/categories/<slug>` becomes a public address and a sitemap entry. A slug is a
  URL from then on, not just a key; renaming one breaks links. `/` is stable,
  but the Category it redirects to follows membership.
- The navigation is data. The sidebar, the landing Category, the Category pages
  and the sitemap derive from the Category definitions and the Tool Registry;
  adding a Category or a Tool does not edit the shell component.
- The 960px content column and the 1024/768 instrument readings stay. At
  1280×900 — the gate's viewport and the fingerprint's 1280 width — the sidebar
  is now drawn, so the instruments' declarations, the accessibility route list
  and the README homepage screenshot need the new shell when it lands. The
  footer's `site-footer` anchor and its `contentinfo` landmark disappear with
  the footer; the design doc set must name the shell note's landmark role.
- On screens below 1280px the site makes no shell claim about uploads; the
  upload decision, the READMEs' promise and the editor's own handling are
  unchanged. That absence is a deliberate departure from ADR-0021's page-truth
  rule, and ADR-0021 and ADR-0005 need their footer sentences amended when the
  shell lands.
- The Category list is the one place new navigation grows. A future nested
  grouping or a Tool in two Categories reopens this decision rather than adding
  a field to the current model.
- The design doc set (`layout.md`, `components.md`, `copy.md`, `instruments.md`,
  `checklist.md`) and `apps/web/docs/adding-a-tool.md` are updated in the same
  change as the shell; until then they describe the old shell.

## Considered Options

- **A homepage-only sidebar.** Rejected: the owner wanted Category switching
  from every page, and Tool pages are where the navigation is used.
- **Client-side Category state, or `?category=`.** Rejected: one page with
  hidden sections loses direct addresses, refresh, the back button and the no-JS
  render; the query route also breaks static rendering.
- **Tools in the sidebar, nested Categories, or a Tool in two Categories.**
  Rejected: the sidebar is a Category index and the Category page is the one
  Tool list; a second Tool tree would duplicate the Registry, and nesting would
  turn the simple six-entry model into a tree.
- **Listing only the Categories that hold a Tool.** Rejected by the owner: the
  six definitions are the structure, and an empty Category shows its empty page.
  `/` skips empty Categories only for the landing.
- **The literal first Category as the landing page.** Rejected: it would open on
  an empty page while other Categories hold Tools.
- **A left column at 1024–1279px** (content column shrinking, or a 64px rail),
  or a drawer or vertical list on narrow screens. Rejected: the first makes the
  declared 960px column and the 1024 readings untrue; the owner chose the
  horizontal Category bar for the second.
- **A sidebar that hides completely, only narrows, starts collapsed, or does not
  remember its state.** Rejected: the icon rail keeps every Category one click
  away; the first visit is expanded and a collapse is remembered.
- **A sticky narrow Category bar.** Rejected: it would fight the Tool pages' own
  pinned toolbars.
- **Keeping the footer, or keeping only the editor exception below 1280px.**
  Rejected by the owner: the footer is removed outright and the shell note is
  absent on narrow screens. This is the one deliberate silence.
- **Keeping the site-name hero, a visible `分类` heading, or per-Category
  counts.** Rejected: the header already names the site, the Categories name
  themselves, and a count is derived state nobody asked for.
- **Keeping the Tool page's `返回首页` row**, retargeted to its Category or not.
  Rejected: the shell now does that job, and two affordances would be maintained
  for one move.
- **A header kept at 960px.** Rejected: the top line belongs to the wide shell.
- **The other URL shapes**: `/c/<slug>`, a root-level `/<slug>`, or `/`
  rendering the default Category without redirecting. Rejected: root-level slugs
  collide with future routes, and two addresses for one page are a duplicate.
- **A visual restyle in the same change.** Rejected by the owner: the design
  language stays; this decision is about navigation and page structure.
- **Reopening the upload rule in ADR-0021.** Not done: the editor still uploads
  its pictures; only the sentence that names the exception moves with the shell
  note.
