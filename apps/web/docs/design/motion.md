# 动效

> **管什么**：入场与悬停动效，以及 reduced-motion 门控。**和它一起读**：`apps/web/docs/design/components.md`。

只用 CSS，并且**动效与过渡都在**
`@media (prefers-reduced-motion: no-preference)`
里：关掉动效后直接显示最终状态。

- **入场**：600ms、`cubic-bezier(0.16, 1, 0.3, 1)`
  的上浮淡入（`translateY(12px)`），分类页的标题与列表两个区块之间错开 80ms。
- 头版不依靠动画传达层次。分类版的入场与页面加载同步。
- 永远不要用 `window.addEventListener('scroll')`。只动画 `transform` 与
  `opacity`。**没有安装任何动效库**。
- **注册表 Primitive 自带的动画是关掉，不是加进去**：`PopoverContent` 与
  `AlertDialogContent` / `AlertDialogOverlay`
  自带 100ms 的淡入缩放，不是这里写的规则，所以在
  `prefers-reduced-motion: reduce` 里按各自的 `data-slot` 把 `animation`
  取掉（`globals.css`），而不是在 `no-preference` 里再加一遍。`#211`
  的导入确认是第一个用到 `alert-dialog` 的地方。
