# 图片资源

工具告示采用所有者提供的《重返未来：1999》马库斯图片。配文为以马库斯为核心的同人编辑稿，采用新闻报道文体，规则见
`copy.md`
的「马库斯编辑稿」。角色和图片的原有权利归各自权利人。所有图片从本站加载，仅在告示中以 CSS 灰度和轻微的亮度、对比度调整呈现，不反相，不影响工具输出。

| 文件                                | 所有者提供的原图                 |
| ----------------------------------- | -------------------------------- |
| `/tools/image-converter/story.jpg`  | ep04-f04.jpg                     |
| `/tools/image-to-pdf/story.jpg`     | ep01-f12.jpg                     |
| `/tools/cover-generator/story.jpg`  | ep04-f07.jpg                     |
| `/tools/image-cropper/story.jpg`    | ep04-f05.jpg                     |
| `/tools/rich-text-editor/story.jpg` | 微信图片_20260926172844_98_6.jpg |

`/fonts/press.woff2` 是 Noto Serif SC 的可变字体子集，随附
`/fonts/OFL.txt`。重做子集时覆盖报头、六个分类、工具名称与新闻标题，保留原许可证。

工具图片在 `meta.cover`
中声明，省略时不渲染图框。16:9 图片完整填入图框。资源测试检查本站公开文件的引用、注册表路径和图片头尺寸，最低尺寸 640×360。

站点保留原有马库斯图标与
`/brand/makursi.png`，报头不显示图形标志。此前的照片仍按原素材授权保留，照片预处理命令
`scripts/assets.py` 的 4:3 预设只适用于照片。原路径为
`/tools/image-converter/cover.jpg`（量具输入）、`/tools/image-to-pdf/cover.jpg`、`/tools/cover-generator/cover.jpg`、`/tools/image-cropper/cover.jpg`
和 `/tools/rich-text-editor/cover.jpg`。
