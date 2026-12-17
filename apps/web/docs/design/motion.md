# 动效

> **管什么**：入场与悬停动效，以及 reduced-motion 门控。**和它一起读**：`apps/web/docs/design/components.md`（那条 200ms 的阴影提升定义在卡片上）。

只用 CSS，并且**动效与过渡都在**
`@media (prefers-reduced-motion: no-preference)`
里：关掉动效的人仍然看得到悬停阴影，只是它立刻出现。

- **入场**：600ms、`cubic-bezier(0.16, 1, 0.3, 1)`
  的上浮淡入（`translateY(12px)`），分类页的标题与列表两个区块之间错开 80ms。
- **悬停**：`apps/web/docs/design/components.md` 里那条 200ms 的阴影提升，只对
  `box-shadow` 做过渡。
- 它在**加载时**触发，不是滚动触发——因为分类页只有两个区块且都在首屏内，装一个滚动观察器会是一套没有观察对象的机器。
- 永远不要用 `window.addEventListener('scroll')`。只动画 `transform` 与
  `opacity`。**没有安装任何动效库**。
- **注册表 Primitive 自带的动画是关掉，不是加进去**：`PopoverContent` 与
  `AlertDialogContent` / `AlertDialogOverlay`
  自带 100ms 的淡入缩放，不是这里写的规则，所以在
  `prefers-reduced-motion: reduce` 里按各自的 `data-slot` 把 `animation`
  取掉（`globals.css`），而不是在 `no-preference` 里再加一遍。`#211`
  的导入确认是第一个用到 `alert-dialog` 的地方。
- **官方 Sidebar 自带的宽度、位置与菜单行过渡也在 reduce 下关掉**（#365）：
  `globals.css` 对 `[data-slot="sidebar-gap"]`、`[data-slot="site-nav"]` 与
  `[data-sidebar="menu-button"]` 写 `transition: none`，所以收起/展开与首屏前的
  `data-sidebar` 状态不会在要求少动效的访客眼里滑动；`SidebarProvider` 不再注册
  `Ctrl/Cmd+B`。**移动 Sheet 的入场、退场与遮罩淡入也按同一条规则关掉**（#366）：
  `globals.css` 在 reduce 下对 `[data-slot="sheet-overlay"]` 与
  `[data-slot="sidebar"][data-mobile="true"]` 写 `animation: none`，后者还写
  `transition: none`，所以官方 Sheet 自带的 slide/fade 不会在要求少动效的访客眼里播放。
