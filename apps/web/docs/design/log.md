# 验证方法与历史证据

合并前按 `apps/web/docs/design/checklist.md`
检查。新一轮结果写进对应的 PR。只有能复用的验证方法、尚未覆盖的场景和代码注释依赖的证据留在这里。历史条目中的编号和日期均指向文末的 Git 快照。

## 浏览器验证

1. 对生产构建验证交互。开发服务器等待 HMR 连接时，页面可能已经显示，事件却还没有绑定。
2. 无头 Chrome 通过 CDP 的 `DOM.setFileInputFiles`
   给实际文件输入设置文件，保留 React 的 change 事件。实现见
   `apps/web/scripts/cdp.mjs`。
3. 量具使用 Node 内置的 WebSocket、fetch 和 CDP 读取页面。浏览器启动器使用 Playwright 提供的 Chromium。行为断言归浏览器门禁，分工见
   `docs/adr/0012-playwright-for-the-browser-gate.md`。

## 仍有引用的实测结果

- 卡片边框迁移后的实测颜色为浅色 `rgb(234,234,234)`、深色 `rgb(49,48,48)`。
- 360px 下，44px 行落在分数像素时只读到 41，滚动位置也会改变读数。加到 46px 后再检查两侧命中范围。测量口径见
  `apps/web/docs/design/instruments.md`。
- 封面生成器的文件名断言曾故意预期 `16-9-示例文本.png`，实际得到
  `16-9-新品发布此刻.png`，验证了名称错误能让门禁失败。
- 2026-12-18 在 Windows 的 Turbo 任务中，Chromium 启动时退出码为
  `0x80000003`。仓库自有运行采用与 CI 相同的启动参数，见
  `apps/web/docs/design/instruments.md`。

## 人工验证

- 真实图片存储的覆盖范围与未验项见
  `apps/web/src/tools/rich-text-editor/qa-checklist.md`。手动创建的同名
  `BLOB_STORE_ID` 会阻止平台连接器配置环境，排查时先核对变量归属。
- 触屏、输入法、读屏器与真实文件的检查留在各工具的 QA 清单里。系统中文字体的取舍见
  `apps/web/docs/design/typography.md`。

## 历史快照

查旧轮次、测量环境或某次修复前后的读数时，从完整仓库历史调取原文，再按工单号或日期搜索。

```sh
git show d88a9c1b4fff40a395f07e693eec451c0918e39d:apps/web/docs/design/log.md
```
