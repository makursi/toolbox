# Design notes

Use this index only when revisiting a settled choice. Search for the named
heading in [the historical record](./design-history.md) and read that section.
Later decisions may supersede earlier ones. The current Tool rules and design
modules take precedence.

For new decisions follow [the ownership guide](./domain.md). Keep discussion
rounds and ticket breakdowns in the issue. The archive is closed.

## Index

| 界面区域                                                   | 定下它的树                                                  |
| ---------------------------------------------------------- | ----------------------------------------------------------- |
| 选中工具栏 / 浮动工具栏（「转换为」、节点选区与量具读数）  | `V7`, `a node selection's only surface`                     |
| 编辑器工具栏 / 吸顶行 / 浮动层（斜杠菜单的两组）           | `V5`                                                        |
| 命令表 / 草稿与保存                                        | `Rich Text Editor`                                          |
| 块手柄与块菜单 / 高亮 / 对齐（含选中工具栏的横向滚动）     | `V3`                                                        |
| 块操作与转换为（六个动作、标题级别、代码语言）             | `V4`                                                        |
| 斜杠菜单（cap、滚动与量具的 `slash-menu-box`）/ 块手柄横排 | `V6`, `V8`                                                  |
| 菜单面与 registry 组件                                     | `The editor's menus against the shadcn registry`            |
| UI 组件选择（shadcn 优先、手绘例外）                       | `shadcn components first for UI/UX`                         |
| 图片、表格与图片面板                                       | `V2`                                                        |
| 图片格式转换 / 格式卡行（1024px 起一行五张）               | `Image converter formats`                                   |
| 图片裁切（要做的 Tool、裁切模型与输入）                    | `Image cropper`                                             |
| 图片裁切交互 / 工具页宽度（固定图片、移动框、两列设置区）  | `Image cropper — fixed picture and a wider workbench`       |
| 媒体工作台 / 封面生成器与图片裁切的桌面布局（左中右三栏）  | `Media workbench — side toolbars around a fitted work area` |
| 图像上传 / 上传块（读取路由）                              | `Image upload`                                              |
| 封面与图片资源                                             | `Image assets`, `Asset processing`                          |
| 封面生成器的三处文件上传（形状、文案、反馈）               | `Cover uploads`                                             |
| 封面生成器的字体（系统字体与上传字体）                     | `Cover fonts`                                               |
| 图片转 PDF / 页面尺寸行（原始尺寸与结果行）                | `Image to PDF`                                              |
| 量具的知识（注释、skill 与清单）                           | `The instruments' knowledge`                                |
| 注释的规则（一句机制、知识的归处、指针可解析）             | `One mechanism per comment`                                 |
| 首页 / 页脚 / 工具页文案（描述、承诺、小字）               | `Quiet site copy`                                           |
| 首页 / 侧边栏 / 分类页（全站侧栏、桌面外壳）               | `Global sidebar`, `Desktop shell`                           |
| 分类侧栏组件 / 外壳（shadcn Sidebar）                      | `shadcn Sidebar replaces the hand-drawn sidebar`            |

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
