# 色彩 token 与明暗配色

> **管什么**：颜色的值（token）与模式（浅色 / 深色）怎么选、怎么存。**和它一起读**：`apps/web/docs/design/components.md`（配色开关与触控目标）、`apps/web/docs/design/assets.md`（唯一允许保留自己颜色的东西）。

## 值（token）

报纸与控件共享
`src/lib/tokens.ts`。根布局在绘制前写出两套 CSS 属性，Tailwind 语义名映射到这些属性。

| 用途                          | 浅色              | 深色              |
| ----------------------------- | ----------------- | ----------------- |
| 纸面 canvas                   | #f1eada           | #1c1b18           |
| 工作面 surface                | #faf5e9           | #25231f           |
| 悬停 surfaceHover             | #eae1cf           | #302d26           |
| 墨色 text                     | #27251f           | #eee6d4           |
| 说明 dimmed                   | #60584a           | #b8ad98           |
| 占位 placeholder              | #675f51           | #9a968e           |
| 栏线 hairline                 | #ada38e           | #655f53           |
| 朱红 vermilion                | #972f25           | #ed9583           |
| 错误 error                    | #a32321           | #ff8787           |
| 标记 highlight / highlightInk | #e9d391 / #111111 | #544730 / #edebe8 |

朱红用于报头、栏目和链接反馈。当前栏目另有下划线，错误提供文字说明。正文、说明、占位、标记、朱红与错误文字按
`src/lib/__tests__/tokens.test.ts`
的实际配对检查 4.5:1。装饰线不作为唯一的状态线索。没有采用实心错误按钮。标记色保持与编辑器 HTML 导出一致。

## 模式（明暗配色）

**配色只有唯一一个主人，而且是本站自己的**（#168 重新论证了 #126 的那条，见
`docs/adr/0017-the-site-owns-the-colour-scheme.md`）：`src/lib/color-scheme.ts`
一个模块，`<html>` 上一个属性 `data-color-scheme`，`localStorage` 里一个键
`toolbox-color-scheme`。根布局 `<head>`
里那段脚本在首屏前读持久化的选择（没有选择时读操作系统，那是只有它能读的东西）并写下属性。**变体定义在同一个属性上**：`globals.css`
用一条 `@custom-variant dark` 把 Tailwind 的 `dark:` 变体指到
`[data-color-scheme="dark"]`，而不是默认的 `prefers-color-scheme`，也没有
`.dark`
类、没有第二套主题库。留两套的代价不是风格问题：访客一旦手动选了与系统相反的配色，两个定义就会当场互相矛盾。

**默认跟随操作系统**，而且是**活着的跟随**：访客没有选择时，开关上挂的
`matchMedia`
监听会跟着系统切换（macOS 与 Windows 都会按时间表切换深色），它写属性、**不写存储**——系统的当前答案不是访客的选择。页头右侧那个两态开关（`ThemeToggle`，带
`.touch-target`；按钮自 #163 起是新层的 Primitive，框是量出来的 32×26、1px 发丝边框、表面色填充、4px 圆角、14px 字——为什么不是从注册表的档位里挑的，见
`apps/web/docs/design/components.md`）**只有图标**（浅色下是月亮、深色下是太阳），图标写的是**它将要切到的模式**。**一旦点过，就不再跟随系统**，直到清除站点数据——这是知情的取舍，见
`docs/adr/0008-manual-colour-scheme-switch.md`；**旧键里的选择会重置一次**（不读
`mantine-color-scheme-value`，否则库的名字会永远留在这个模块里），理由与取舍记在 ADR-0017。

持久化由那个模块自己完成（`localStorage.setItem`，读的时候 try/catch 兜底），根布局的脚本在首屏前读它，所以没有闪白也没有 hydration 不匹配。**`<html>`
上的 `suppressHydrationWarning` 是有意的**：脚本在首屏前写下的
`data-color-scheme`
与 React 的首个客户端渲染在这一个属性上不同，React 会为这个差异报警；这个属性就是告诉它不一致是预期的，也是唯一不闪白的方式。

**名字由样式表切，不由 JS 状态切**：图标与 `sr-only`
的名字都按模式各备一份、都在 DOM 里，`[data-color-scheme]`
决定哪一份活着。服务端不可能知道系统配色，所以任何在渲染期读 scheme 的做法，要么 hydration 不匹配、要么先撒一句谎再自我纠正——点击那一刻也是**从文档上读**当前配色（`currentScheme()`），不放在 React
state 里。也因此**它没有 `aria-label`**：写在组件里的 `aria-label`
是一个固定字符串，总有一种配色下会与实际显示的模式不符；而两份 `sr-only`
文字正好可以写成完整的句子（「切换到深色」），这是以前那个可见的词负担不起的。**这条理由与哪个库渲染这个控件无关**（#126），所以换库、换主人都不动它。

任何 token 都必须**先补齐两个模式**才能上线。禁止纯 `#000000` 与纯
`#ffffff`（见上：新层里由作用域挡住）：两者都撑不起层次；浅色画布之所以是暖白（bone），正是为了让白卡片能落在它上面。任何一"节"都不允许在页面中途翻转成反色主题。

## 圆角与阴影

报头、插画和告示用直角与实线分栏。常规组件的 sm 至 xl 半径均为 2px，圆形手柄和开关保留自身几何。告示悬停改变标题颜色与动作下划线，保持纸面平整。
