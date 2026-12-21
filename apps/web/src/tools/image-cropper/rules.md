# image-cropper · 设计规则（工具级）

> **管什么**：这个 Tool 自己的设计与规则——取景模型、输入与准入、导出面、圆形头像与透明、三分线、重置、键盘与指针、访客文案、量具声明。**只约束 image-cropper；站点级规则**（外壳、设计语言、CSP、组件层、Tool 契约）在
> `apps/web/docs/design.md` 与
> `apps/web/docs/design/`，两者不互相重复。站点文档只装站点级规则，一个工具的私有规则住在这里，见
> `docs/adr/0014-tool-scoped-rules-live-with-the-tool.md`。**和它一起读**：`README.md`（怎么工作）、`qa-checklist.md`（门禁与手工清单）、`docs/agents/design-history.md`
> 的 `Image cropper`（2026-12-17；规格 #370）与
> `Image cropper — fixed picture and a wider workbench`（2026-12-18；规格 #390）两棵树——后者取代前者的固定框与缩放分支；还有
> `Media workbench — side toolbars around a fitted work area`（2026-12-19；规格 #398）——它在 1280px 及以上取代 2026-12-18 树的两栏工作台、604px 舞台下限 / 无高度上限与钉住的结果行；低于 1280px 仍保留旧的单栏布局与整宽 sticky 结果行。固定图片、无缩放、比例 / 重置、方向与 1280px 满宽规则保留；已定与已否分支的来由在那里，约束仍以本文件与站点文档为准。

## 词汇

站点术语表（`CONTEXT.md`）只定义站点词；下面几个是本工具的领域词，本站其它文档不继承它们的含义：

- **图片 / 原图**：一次导入的、已按浏览器 `from-image`
  解码摆正的位图。`picture.width × picture.height`
  就是界面上的「原图」，不是文件里存储的宽高；EXIF 的 5–8 会换边。
- **工作台 / 工作区**：1280px 起本工具与封面生成器共用的三栏结构叫**工作台**（`[data-slot="media-workbench"]`）；中间那一栏叫**工作区**（`[data-slot="media-workbench-centre"]`，可访问名 工作区），两边是左、右工具栏（可访问名 左侧工具栏 / 右侧工具栏）。
- **舞台（stage）**：`[data-slot="cropper-stage-view"]`，按当前方向下图片的宽高比（`orientedPicture(view)`）画出的盒子；一个舞台单位是正像原图在显示尺寸下的一个像素。视图里的裁切框以正像原图像素存，渲染时按百分比落进舞台。
- **视图（CropView）**：一次取景的全部状态：图片尺寸、方向、裁切框、比例，以及固定非正方形比例连续四分之一转期间携带的未重定框
  `turnFrame`。`turnFrame`
  以当前正像原图像素存，只在连续 90°/270° 转之间存在；预览与导出只读
  `picture`、`orientation`、`frame`、`ratio` 和导出设置；视图没有 `scale` 或
  `offset`。
- **裁切框（frame）**：`CropFrame { x, y, width, height }`，正像原图像素中的一个矩形。`cropOf(view)`
  把它夹进正像原图边界，导出取的就是这个矩形，界面读出的也是它。
- **常用比例**：八个单选项：自由加七个固定比例。`free` 不约束宽高。
- **方向（orientation）**：编辑造成的八状态方位群，与 EXIF 的 1–8 编号同形。初始是 1；四个动作分别对应 8、6、2、4，任意顺序合成。它与导入时读取 EXIF 标签是两件事：导入的方向由浏览器应用，`CropView.orientation`
  从 1 开始，只由四个按钮改。
- **圆形头像**：把裁切框锁成 1:1，并把框、框外蒙版与三分线画成内切圆的开关；不改导出格式。
- **三分线**：裁切框内 1/3、2/3 处的两根竖线与两根横线。它只是参考，不进导出，也不属于
  `OutputState`。
- **导出 / 结果**：一次成功生成的一个 Blob，连同文件名、像素尺寸、字节数与生成时的输出快照。自动下载与结果反馈的 下载 链接是同一份字节。

## 页面结构

- **空态** `cropper-empty`：虚线拖放区，里面是 选择图片 按钮与 `dropHint`
  那句提示。按钮打开页面里唯一一个隐藏的 `input[type=file]`；输入框**没有
  `accept`，也没有 `multiple`**，其无障碍名是 选择图片文件，每次改完清空
  `value`，所以同一文件可以再选一次。拖放与粘贴监听挂在 `window`
  上，空态和载入态都全页可用。**1280px 起**空态仍是三栏骨架：中栏是这块上传空态，左右工具栏可见、栏内全部控件禁用（常用比例、旋转与翻转、三分线、圆形头像、导出宽度 / 格式、重置裁切、导出裁切图片），`cropper-result`
  显示 先选择图片。；左栏顶部的文件行槽位也留着，载入图片后布局不跳。**低于 1280px**
  空态只显示拖放区，沿用 #399 之前的单栏布局，工作台与两条侧栏都不渲染。
- **文件行**
  `cropper-file-row`：文件名（`picture.name`，超长截断）、`原图 {width} × {height}`、换一张 与 移除。换一张 打开的是同一个隐藏输入框。1280px 起它在左工具栏顶部，空态时这个槽位已经预留；低于 1280px 它仍是页面最上面的文件行，在消息行与舞台之前。
- **消息行** `cropper-message`：常驻的 `aria-live="polite"`
  区域，显示 正在读取… 或最近一次拒绝 / 多文件提示。它不属于输出状态。1280px 起它在左工具栏文件行下方；低于 1280px 它仍在文件行之后、舞台之前。
- **工作台** `cropper-workbench`：**低于 1280px**
  渲染 #399 之前的单栏 DOM：文件行 → 消息行 → 舞台（`cropper-stage-column`）→ 设置区（`cropper-settings`，内含常用比例、旋转与翻转、三分线与圆形头像、导出）→ 隐藏文件输入 → 整宽 sticky 结果行
  `cropper-result`；`media-workbench` 与 `media-fit`
  不渲染。**从 1280px（`xl`）起**才渲染共享的
  `MediaWorkbench`（`apps/web/src/components/media-workbench/media-workbench.tsx`）三栏：左工具栏固定
  **272px**（`xl:w-[272px]`）、中栏弹性占满剩余宽度（`flex-1`）、右工具栏同为
  **272px**；两栏同宽、栏距 20px（`xl:gap-5`）。左栏自上而下是文件行（空态也占位）、消息行、常用比例、旋转与翻转、三分线；中栏是舞台与裁切读数；右栏是圆形头像、导出（宽度、格式、质量、重置裁切、导出按钮）与结果反馈。**1280×900 与 1440×900**，站点侧栏展开或收起，整页与两栏都没有滚动条，导航收起时中栏恰增 208px、两栏宽度不变。**1280px 宽而不足 900px 高**时仍是三栏，但不套一屏适配（`min-h-0`
  / `flex-1` 只在 `(min-width:1280px) and (min-height:900px)`
  下生效），页面纵向滚动。五组都渲染并可见，没有下拉、折叠面板或浮层。两种宽度各只渲染一套控件与 id。站点宽度与共享三栏规则在
  `apps/web/docs/design/layout.md`，量具按页声明锚点（`mediaWorkbench`，`railWidth`
  272），不在本文另立断点。
- **舞台** `cropper-stage`：先是适配盒 `cropper-stage-fit`（`media-fit`），再是
  `cropper-stage-view`，按当前方向的
  `aspectRatio: oriented.width / oriented.height` 画出。**低于 1280px**
  宽上限 604px（`max-w-[604px]`）。**1280px 起** `xl:max-w-none`，高度 ≥900px 时
  `.media-fit` 容器把视图宽度设成
  `min(100cqw, 100cqh × var(--media-aspect))`：可用宽与「可用高 × 宽高比」取小，保持宽高比、不裁切、不放大小图；高度不足 900px 时适配不生效，视图按中栏宽撑开、页面滚动。低于 1280px 左右 6px 内边距（`px-1.5`），1280px 起左右与上下各 8px（`xl:px-2 xl:py-2`），让 44px 的手柄留在视口内。里面有：绝对定位的裁切遮罩层（`cropper-picture`
  图片、`cropper-frame-mask` 框外暗化）、可聚焦的裁切框
  `cropper-frame`（`role="application"`、`tabIndex=0`、无障碍名 裁切框），框内是
  `cropper-frame-outline`、可选的三分线 `cropper-grid`、八枚手柄按钮。舞台下只有
  `cropper-crop-readout`（裁切框宽 × 高像素）；没有缩放行、缩放读数、缩小或放大控件，也不恢复 zoom。
- **控件的形状与顺序**：1280px 起左栏是常用比例 → 旋转与翻转 → 三分线，右栏是圆形头像 → 导出（宽度、格式、质量、重置裁切、导出按钮、结果反馈）；低于 1280px 是文件行 → 消息行 → 舞台 → 设置区（常用比例、旋转与翻转、三分线与圆形头像、导出）→ 隐藏输入 →
  sticky 结果行。常用比例与导出格式都是 vendored `ToggleGroup`
  的单选模式（`radiogroup` /
  `radio`），比例两列、格式三项等宽（1280px 起格式项用 `xl:px-1`
  收窄横向内边距以放进右栏）；旋转与翻转是四枚只有图标、用 `aria-label` 与
  `title` 命名的按钮；三分线与圆形头像各是一个带 `<label for>`
  的 Switch（空态时随各自栏禁用）；质量是原生 `input[type=range]`，由
  `<label for>` 与同名的 `aria-label`
  命名为 质量。重置裁切 是文字按钮，放在导出段内，导出按钮紧随其后。
- **结果反馈**
  `cropper-result`：1280px 起在右工具栏导出段的最下方，不吸顶、也不铺整宽；每时每刻都渲染（空态也一样），在栏内且目标视口下不滚动就可见。它先放禁用理由（无图时是 先选择图片。，宽度不合法时是那句宽度 / 边长 / 像素原因），随后是一个
  `aria-live="polite"`
  区域，放失败句或结果句加 下载 链接。导出按钮是唯一的导出入口。**低于 1280px**
  保留 #399 之前的整宽 sticky 结果行（`sticky bottom-0 z-10 mt-auto`，`data-slot="cropper-result"`）：导出按钮在行内，后面是禁用理由与 live
  region，结果反馈仍在同一行；量具的 `resultRow` 标记与 `pinned-result-row`
  Claim 只服务这条低于 1280px 的行。页面根容器仍用 `flex-1` 撑满 `ToolPage`
  剩下的高度（`ToolPage` 的 `fill`），1280×900 及以上工作台根再带
  `min-h-0`/`flex-1`。
- 标题、`metadata` 与分类页上的 Tool Card 是站点级 `ToolPage`
  外壳与分类页的，不在本文件职权内。
- **手绘例外（裁切框与八枚手柄）**：裁切框是舞台上的可聚焦 `role="application"`
  几何面（`tabIndex=0`，方向键移动裁切框、指针拖动移动或改框），八枚手柄是钉在框边上、用
  `data-handle`
  驱动指针与键盘改框的绝对定位按钮。没有官方 shadcn 组件覆盖这种「坐标系内的矩形面 + 随框几何定位的手柄」结构与行为，官方
  `Button`
  的自带盒子、排版与动效也会和 44px 命中区覆盖层及几何定位冲突（站点规则的 a、b 两款例外）；所以这两处保留手绘的原生
  `div` 与 `<button>`，手柄仍挂 `.touch-target`
  达到 44px。改动它们时继续按这条记录复核。

## 取景模型

- **一个视图，一个框**：图片固定在舞台上；裁切框在图片上移动、由八枚手柄改大小，永远留在图片里。框的形状跟比例走，不是「在整张图上另画一个框」。`CropView`
  的字段是 `picture`、`orientation`、`frame`、`ratio`，以及可选的
  `turnFrame`（只在固定非正方形比例的连续四分之一转期间存在，见「方向」）。

- **初态**：`initialView(picture)`
  是方向 1、`frame = { 0, 0, picture.width, picture.height }`、比例 自由。整张图在舞台里、框就是整张图。`freshImport`
  在此基础上另把导出设置归零。

- **图片与边界**：`orientedPicture(view)`
  是先按方向换边后的尺寸；`frameBounds(view)` 就是
  `{ 0, 0, oriented.width, oriented.height }`，即整张正像原图。舞台按
  `oriented.width / oriented.height`
  画图，图片以显示尺寸铺满舞台，不能拖动、平移或缩放。`pictureCoversFrame(view)`
  是框在正像原图边界内。

- **移动**：在裁切框里按下并拖动，整个裁切框跟着指针移动（`moveFrame`
  加上正像原图像素位移）；在框外按下什么都不开始，既不移动图片也不画新框。位移的屏幕像素按
  `orientedPicture(view).width ÷ 舞台渲染宽度` 换回正像原图像素；`frame.x` 夹在
  `[0, oriented.width − frame.width]`，`frame.y` 夹在
  `[0, oriented.height − frame.height]`，所以框任何时候都在图里，一次拖过头也不会积累「欠账」（拖回时立即跟随）。

- **八个手柄**：`HANDLES` 的顺序（也就是按钮顺序）是
  `nw, n, ne, e, se, s, sw, w`，无障碍名依次是 左上角手柄、上边手柄、右上角手柄、右边手柄、右下角手柄、下边手柄、左下角手柄、左边手柄。自由比例下，左右手柄只动对应边、上下手柄只动对应边、角手柄两轴一起动；固定比例下，对边或对角锚定，边手柄保持另一轴的中心，角手柄按两轴中较大的变化定新尺寸，始终维持比例。可选范围是
  `frameBounds(view)`（正像原图矩形）；任何一边不得小于一个正像源像素（固定比例的最小边由宽高比共同换算）。夹紧后回到同一
  `view` 就不算变化。

- **比例切换**：`applyRatio(view, ratio)` 选同一个比例是空操作；选 自由 只换
  `ratio`，不改框；选固定比例用
  `reshapeFrame(frame, ratio, frameBounds(view))`：保持框的中心与面积，宽 =
  √(面积 × 宽高比)，高 =
  √(面积 ÷ 宽高比)；新框超出图片边界时先等比缩到能放下（乘
  `min(1, bounds.width ÷ width, bounds.height ÷ height)`），再夹回边界。能放下时中心不动；边界不允许时中心会被夹到允许的位置。**边界始终是正像原图
  `frameBounds(view)`，不是框本身或舞台的可见区。**

- **方向**：`ACTION_ORIENTATIONS` 把四个按钮映射到
  `rotate-right = 6`、`rotate-left = 8`、`flip-horizontal = 2`、`flip-vertical = 4`，`applyOrientationAction`
  用矩阵把动作合成到当前状态上，八状态闭合。`orientView(view, action)`
  先把要映射的框四角按动作的 `orientationTransform` /
  `orientPoint`（以当前正像图的宽高为基准）映到新方向，得到轴对齐的框；新方向由
  `displaySize(view.picture, orientation)`
  给出。若动作是 90°/270° 换边（`swapsSides(transform)`）且当前是固定非正方形比例（`aspect !== null && aspect !== 1`），映射的是
  `view.turnFrame ?? view.frame`：没有携带框时取当前框，有携带框时取上一次转之前的未重定框；再用
  `reshapeFrame(mapped, view.ratio, 新方向的整图矩形)`
  围绕**变换后的框中心**按当前比例重新定框（保持比例，必要时缩小并夹进新图），并把
  `mapped` 记回
  `turnFrame`。所以连续的 90°/270° 转始终从最初的未重定框累计映射：累计到 180° 时选中区域按半转精确映射（例如 320
  × 200 图上满宽的 16:9 框 320 × 180 同向转两次仍是 320 × 180，不是 200 ×
  112.5），转四次回到原框；单次 90°/270° 仍按比例重定框。**1:1、180° 与两种翻转保持完全相同的选中区域与比例**；固定非正方形比例在
  **90°/270° 时让比例胜出**，选中内容改变而比例不变。翻转、真的移动或改大小、换比例和重置都丢掉
  `turnFrame`；夹紧后没有变化的移动或改大小、重选同一比例是无操作，携带框保留。舞台按
  `after` 的宽高重排（90°/270° 交换宽高）。预览的 CSS `matrix(...)`
  与导出的 canvas 变换都出自同一个 `orientationTransform`，裁切矩形都出自同一个
  `cropOf`。

- **重置裁切**：`resetView(view) = applyRatio(initialView(view.picture), view.ratio)`。它把方向、裁切框和携带的
  `turnFrame`
  清回初始视图，再套上当前比例：固定比例下得到的是「整张图能装下的、同比例、居中的最大框」，自由下就是整张图。比例本身、圆形头像、格式、宽度、质量和三分线开关都不在
  `CropView`
  里，因此保持不动；视图里也没有缩放或偏移可清。圆形头像开着时重置仍是 1:1 的圆，画框与圆形不变。

- **预览与导出共用几何**：`cropOf(view)` 把裁切框夹进
  `[0, oriented.width] × [0, oriented.height]`，返回正像原图像素里的
  `CropFrame`。舞台下的读数、宽度占位与导出都用 `exportSize(cropOf(view))` 或
  `exportPlan`，导出画布再由 `orientationTransform`
  与这个矩形画出，所以预览不可能和文件各说一套。

## 输入与准入

- **只看字节**：`sniffByteLength = 96`。JPEG 看
  `FF D8 FF`，PNG 看八字节签名，WebP 看 `RIFF` + `WEBP`。AVIF（brand `avif` /
  `avis` /
  `avio`）、HEIC（`heic`、`heix`、`hevc`、`hevx`、`heim`、`heis`、`hevm`、`hevs`、`mif1`、`msf1`）、GIF（`GIF87a`
  / `GIF89a`）与 BMP（`BM`
  且 DIB 头合法：已知 DIB 长度、平面数为 1、宽高非零、位深合法；纯文本以 `BM`
  开头不是图片）被认成「认识但不收」，其它字节是
  `null`，即不是图片。文件扩展名、`File.type` 与输入框的 `accept`
  从不参与决定（也没有 `accept`）。
- **四句拒绝**（`core/refusal.ts`，一句一类，互相不同，均有单测）：`null`
  → 这个文件不是图片，换一个再试。；认识的其它格式 → 这个格式的图片暂时不支持，请换成 JPEG、PNG 或 WebP 的图片。；认得出的图片但头部读不完、解不出来 → 这张图片已经损坏，读不出来，换一张再试。；动图 → 这张图是动图，只能裁静态图。GIF 归「格式不支持」，不归「动图」：它根本不在三种输入里。
- **两道量**：`MAX_IMAGE_MEGABYTES = 20`，`MAX_IMAGE_BYTES = 20 × 1024 × 1024`（MB 是 MiB，句子印 20
  MB）；`MAX_IMAGE_PIXELS = 40_000_000`。两边都是闭上限：恰好 20
  MB、恰好 4000 万像素都收。文件过大句点名文件自己的字节数换算的 MB（**向上取到 0.1**：`Math.ceil`）；像素过大句点名正像的
  `宽 × 高`（先按 EXIF 换边）与「4000 万」。数字是数据，句子结构固定。
- **判决顺序**（`core/admission.ts` 的
  `admitFile`）：不是图片 → 不支持的格式 → 字节超过 20 MB
  → 动图 → 头部为空 / 损坏 → 正像像素数超过 40 M。前两层由 `sniff`
  的返回值分；GIF 等「认识但不收」只到第二层，不读后面的字节数。
- **头部**（`core/image-header.ts`）：JPEG 走段头找 `SOF` 拿存储宽高，并从
  `APP1/Exif` 读 1–8 的方向（读不出、越界、不是 Exif 都按 1）；PNG 读
  `IHDR`；WebP 读第一个 chunk（`VP8X`、`VP8 ` 或
  `VP8L`）。PNG 与 WebP 没有本工具读取的方向，按直立算。宽度或高度为零、段在给出尺寸前断掉，返回
  `null`。**动画也读字节**：APNG 沿 PNG chunk 找到 `acTL`
  为止；动画 WebP 沿 RIFF chunk 找 `ANIM`，或 `VP8X` 的动画标志位
  `0x02`。JPEG 不看动画。两者都在解码前拒绝，绝不悄悄取第一帧。
- **解码**：通过准入后，`usePictureImport` 用
  `createImageBitmap(blob, { imageOrientation: "from-image" })`
  解一次，浏览器按 EXIF 把位图摆正；解码后的 `bitmap.width × bitmap.height` 再让
  `admitDecodedSize` 查一次 40 M（头部可能说谎）。随后
  `bitmap.close()`，`Picture` 存文件名、原
  `File`、解码后的宽高与格式。解码抛错一律回到损坏句。
- **一张图**：输入的多个文件只检查第一个。第一个被收下且一次来了多个，消息是 一次只能裁一张，已取第一张。；第一个被拒就只显示它的拒绝句，不再试后面的。读取是串行的
  `queue`，`pending` 计数归零才把 正在读取… 收起。每次 `importFiles`
  与 移除 都推进 `core/import-generation.ts`
  的代次：更早的排队读取即使后来完成，也不再改图片或消息；移除立即清掉 reading，所以它的迟到结果不会被页面收下。被拒的替换图不碰当前图片、视图、导出设置与已生成的结果；只有消息变。被收下的替换图走
  `freshImport`：比例 自由、框 = 整张新图、方向 1、圆形头像关、格式 PNG、宽度空、质量 90；`ratioBeforeCircle`
  也回到 自由。**三分线开关不在其中**，换图、移除、重置都保持它原来的值（见下节）。
- 移除 清掉图片、消息与读取状态，并把编辑器置于
  `EMPTY_EDITOR`（视图空、PNG、90、宽度空、圆形头像关）；三分线也算它的「原来的值」。

## 导出面

- **格式表**（`core/formats.ts`）：`exportFormats = ["png", "jpeg", "webp"]`，界面标签 PNG
  / JPEG / WebP，MIME 是 `image/png` / `image/jpeg` / `image/webp`，扩展名是
  `png` / `jpeg` / `webp`（JPEG 不是 `.jpg`）。`alpha`
  只有 PNG 与 WebP 为真，`quality`
  只有 JPEG 与 WebP 为真。`DEFAULT_FORMAT = "png"`。质量范围 0–100，步长 1，默认 90；`encoderQuality = quality ÷ 100`；`flattenBackground = "#ffffff"`。
- **宽度**：输入框
  `inputMode="numeric"`、无障碍名 导出宽度（像素）、提示 留空用裁切框的原尺寸。，占位是当前裁切的原始像素宽（`exportSize(crop).width`）。`exportPlan(crop, widthInput)`
  先 `trim`：
  - 空串：`exportSize(crop)` 用裁切自己的像素，宽高各自
    `max(1, round(裁切边长))`，然后照样过下面的尺寸守卫。
  - 非空：必须全数字（`/^\d+$/`）、是安全整数且在 1–8192，否则
    `size = null`、`reason = 宽度要在 1 到 8192 之间。`。合法宽度直接用，宽高比跟裁切，`height = max(1, round(width × crop.height ÷ crop.width))`；允许放大，不警告。
  - 守卫：先看最长边是否超过 8192，是则
    `导出图的边长不能超过 8192 像素。`；再看总像素是否超过 40,000,000，是则
    `导出图不能超过 4000 万像素。`；两者都过才给出
    `size`。边长守卫先说话；空宽度的原始裁切同样受这两道守卫。
  - 界面：`widthProblem = plan?.reason ?? null`。有图时把它显示在右栏的
    `cropper-result` 里（`#cropper-export-width-reason`）；输入框同时
    `aria-invalid`，`aria-describedby`
    指向提示与带 id 的原因（有原因时）。无图时 `cropper-result`
    显示 先选择图片。；导出按钮在 `picture === null`、`plan.size === null`
    或导出进行中时禁用。
- **格式与质量**：导出格式是单选
  `ToggleGroup`，三项等宽（`flex-1`），默认 PNG；左右 / 上下方向键移动焦点并改选择、首尾回绕，选择状态与
  `aria-checked` 跟着走。质量是带 `<label for>` 的原生
  `input[type=range]`，只给 JPEG 与 WebP 画；PNG 下那一行**根本不渲染**。质量值在格式之间保留；新图把它重置回 90。原生 range 是记录在案的路径：vendor 的 Slider 单个 thumb 没有可访问名。
- **一次导出**：`useExport.start` 先看 `running`，只容一次运行；状态置
  `exporting`、清旧结果。重新从 `source.file` 切出 Blob，以 `from-image`
  解成新位图；`encodeImage` 用 `exportSize(frame, width)`
  的新 canvas（`size.width × size.height`），取 2D
  context；是否先填白由下一节的底色规则决定；开圆就 `arc` 内切圆并 `clip`。然后
  `setTransform` 把 `orientationTransform(orientation, bitmap.width/height)` 与
  `scaleX = size.width ÷ frame.width`、`scaleY = size.height ÷ frame.height`、再减去
  `frame.x/y` 合在一起，`drawImage(bitmap, 0, 0)`；最后
  `canvas.toBlob(resolve, spec.mime, spec.quality ? quality ÷ 100 : undefined)`。整个写出只用浏览器自己的 canvas 编码器，**没有 Worker、WASM 或新依赖**。`toBlob`
  返回 `null` 时抛错并走失败路径。
- **失败**：`toBlob` 抛错 / 返回 `null`、解码抛错，都进 `catch`：原始错误只
  `console.error`，界面显示 导出失败，请再试一次。，没有下载、没有「已生成」，按钮回到 导出裁切图片 并可重试。失败状态与结果状态都在
  `cropper-result` 的 `aria-live="polite"` 区里。
- **进行中**：状态 `exporting` 时按钮文案换成 正在导出… 且 `disabled`，`running`
  再挡一次程序化点击。输出改变时 `generation`
  自增：这次运行最后拿到的位图若已过期，就不设结果、不自动下载；`finally` 里清
  `running`，代次不符时把状态收回
  `idle`。进行中选当前已选的比例不算变化（UI 层直接返回），运行照常落地。

## 圆形头像、透明与三分线

- **开关**：`changeCircle(true)` 先把当前 `view.ratio` 记进
  `ratioBeforeCircle`，再用 `applyRatio(view, "1:1")`
  走同一套保中心、保面积的重塑，最后把 `circle` 置真。`RatioRow` 得到
  `disabled={empty || circle}`，空态或开圆时八项全部禁用，开圆时 1:1 被选中。`changeCircle(false)`
  用记下的比例再 `applyRatio` 一次，然后 `circle`
  置假；它恢复的是**比例选项**，不是开圆之前的那个框的形状或位置（比如原来是 自由，关掉后仍是当前的方框，只是宽高不再联动）。开关从不改格式，JPEG 可以开圆，PNG 也可以不开。
- **画**：圆开着时，裁切框的无障碍名与位置仍是方框，八个手柄仍在方框的边上；`cropper-frame-outline`、`cropper-frame-mask`
  用 `borderRadius: 50%`，`cropper-grid` 用圆角加 `overflow: hidden`
  裁进圆里。框的绘制与手柄不是一套尺寸：手柄永远按**方框**的边摆，圆只改轮廓与蒙版。
- **导出**：`circleMask(size)` 给
  `{ cx: width ÷ 2, cy: height ÷ 2, radius: min(width, height) ÷ 2 }`；因为圆锁 1:1，半径就是半边长。`circleBackdrop(format)`
  对有 alpha 的格式返回 `null`（框外透明），对没有 alpha 的返回
  `#ffffff`。`encodeImage`
  的判断只有一条：`circle ? circleBackdrop(format) : spec.alpha ? null : flattenBackground`；非
  `null` 就先 `fillRect` 整张画布纯白，开圆再
  `clip`。所以：PNG 与 WebP 的圆外透明；JPEG 的圆外是纯白；JPEG 不论开不开圆，透明像素与半透明像素都压到纯白上；PNG 与 WebP 的圆内（以及非圆时全图）保留原 alpha。圆的边缘由 canvas 的裁剪抗锯齿，门禁读到了半透明的像素。透明压白是访客文件自己的像素，不是站点表面颜色，不受站点「禁纯黑纯白」的约束（与 Image
  to PDF 的 `rules.md` 同一条）。
- **三分线**：`grid` 是 `ImageCropper` 自己的 React 状态，初值
  `true`；`ThirdsGrid` 是带 `<label for>`
  的 Switch，名为 三分线，位于左栏 旋转与翻转 之后（圆形头像在右栏开头）。它在框里画四个
  `span`：两条竖线在宽 1/3、2/3，两条横线在高 1/3、2/3，颜色是
  `bg-white mix-blend-difference` 的 1px 发丝线。开圆时被圆角裁切。它**不进
  `OutputState`、不进编码、不触发结果失效**，换图、移除、重置也只沿用原值，不归默认。

## 命名、结果与失效

- **文件名**：`outputName(sourceName, extension)` 取最后一个 `.`
  作分隔；点在位置 0（无扩展名或纯点开头）时把整个名字当 stem；结果是
  `stem + "-裁切." + extension`（extension 去掉前导点）。源名字的大小写和中间的
  `.` 保留，旧扩展名被替换。没有文件名输入框。
- **结果**：成功后 `useExport` 存
  `{ name, blob, width, height, bytes: blob.size, output }`，状态
  `done`；`download(blob, name)` 用临时 `<a download>`
  自动开始一次下载并在一秒后撤销临时 URL。结果反馈显示
  `generatedLine(...)`：`已生成 {name}，{width} × {height} 像素，{KB} KB。`，其中 KB 是
  `max(1, round(bytes ÷ 1024))`；旁边是 下载，一个真的
  `<a download>`，链接用同一 Blob 的 object URL。`cropper-result` 的 live
  region 会把结果句读出来。没有图片时是 先选择图片。，不显示结果。
- **失效的唯一规则**：`core/invalidation.ts` 的 `OutputState` 是
  `{ picture, view, format, quality, width, circle }`。`sameOutput`
  逐项比较：`picture` 按**对象身份**（同名同尺寸的新图也是新图）；`view` 比
  `orientation`、`ratio`、`picture.width/height`、`frame.x/y/width/height`（没有缩放或偏移字段）；`turnFrame`
  不参与比较，它只决定下一次转动的映射，当前导出只读
  `cropOf(view)`；宽度不比原始字符串，而是用 `cropOf(view)` 与
  `exportPlan(crop, width)`
  比实质输出（计划尺寸的宽高与原因都相同才算相同：`""`、`" 320 "`、`"0320"`
  与裁切宽 320 时的 `"320"` 等价；改变尺寸或可用性才失效）；再比
  `format`、`quality` 与 `circle`。`useExport` 有一个 effect 盯
  `output`：`sameOutput` 为假就更新 `previous`、`generation`
  加一、`setResult(null)`，并且不在运行时把状态收回 `idle`；渲染时
  `currentResult` 再用一次 `sameOutput`
  过滤。所以改变图片、裁切框（移动或改大小）、比例、方向、翻转、圆、格式、宽度或质量都会让下载链接与「已生成」句立刻消失并重新武装按钮；重选当前比例 / 格式、把框拖到夹紧处不动、切三分线都不是输出变化，结果照旧。输出改变发生在运行中时，那次运行最终既不设结果也不下载。
- **两条来源**：`result.output` 是 `start` 当时传进去的旧快照；`output`
  是每渲染重算的当前快照。它的失效不靠组件记得调用
  `reset()`，只靠这扇唯一的比较门。

## 键盘与指针

- **裁切框**：`role="application"`、`tabIndex=0`、无障碍名 裁切框。方向键在框自己（`event.target === event.currentTarget`）上移动裁切框：`arrowDelta(key, shift, orientedPicture(view).width, 舞台渲染宽度)`
  把 1 屏幕像素（Shift 是 10）换成正像原图像素，再走 `moveFrame`
  的夹紧；焦点留在框上。`ctrl` / `meta` / `alt` 组合与 `defaultPrevented` 不走。
- **手柄**：八枚都是真
  `<button type="button">`，无障碍名就是上文的八个名字，箭头键在自己的
  `onKeyDown` 里走
  `resizeFrame`，同样 1 或 10 屏幕像素，固定比例下仍锁比例、仍夹在 `frameBounds`
  内；事件 `stopPropagation`，焦点留在这枚按钮上。它们的可点击区域靠
  `.touch-target` 扩到 44px，类挂在自己身上，不挂外层 `span`。
- **没有缩放键与滚轮监听**：`window` 上没有 `+` / `-` 缩放键；舞台元素上没有
  `wheel`
  监听，普通滚轮与 Ctrl/⌘ + 滚轮都不拦、页面照常滚动。舞台也没有捏合跟踪。
- **指针**：指针事件挂在 `cropper-stage-view`（舞台本体带
  `touch-none select-none`）。鼠标只认左键；每次 `pointerdown` 做
  `setPointerCapture`，握着的指针超过一枚时不再开始手势（第二枚落下会取消手势，不做捏合或缩放）。单个指针若按在手柄上就是改框（手柄优先），按在框内就是移动裁切框，按在框外什么都不开始、也不移动图片。`pointermove`
  用起始视图加上按 `orientedPicture.width ÷ 舞台渲染宽度` 换算的屏幕位移，走
  `moveFrame` / `resizeFrame`；`pointerup` / `pointercancel`
  收起相应手势。手柄的 `touch-action`
  是 none，舞台也是 none：手指在图上不会滚页面。
- **Tab 顺序**（门禁逐项走过）：**1280px 起**左栏里在 移除 之后是 常用比例 的选中项（组内一个停点，方向键换）→ 四枚旋转 / 翻转 → 三分线 → 中栏的 裁切框 → 八枚手柄 → 右栏的 圆形头像 → 导出宽度 → 导出格式里选中项（同样一个停点）→
  JPEG/WebP 时显示的 质量 → 重置裁切 → 导出裁切图片 → 隐藏输入框（无障碍名 选择图片文件）。顺序由 DOM 的 左栏 → 中栏 → 右栏 决定，隐藏输入框在工作台之后；没有缩放读数或缩放控件在 Tab 顺序里。**低于 1280px**
  沿用 #399 之前的 DOM 顺序：移除 → 裁切框 → 八枚手柄 → 常用比例里选中项 → 四枚旋转 / 翻转 → 三分线 → 圆形头像 → 导出宽度 → 导出格式里选中项 →
  JPEG/WebP 时显示的 质量 → 重置裁切 → 隐藏输入框（无障碍名 选择图片文件）→ 导出裁切图片。

## 文案

以下原文都在代码里，`core/hints.ts`、`core/limits.ts`、`core/refusal.ts`
的由各自单测盯住；手柄名在 `crop-stage/crop-stage.tsx`，隐藏输入框的
`aria-label` 在 `ImageCropper.tsx`。数字是数据（比如示例里的 320 × 200 或 142
KB），句子结构固定；访客可见文案不用长破折号、短破折号或中点（`hints.test.ts`
明确检查这一点）。自 #391 起只删掉缩放相关的 缩小 / 放大 / 缩放比例 与百分比读数。#398 也没有新增可见访客文案，桌面把旧的整宽结果行换成右栏结果反馈（低于 1280px 的整宽 sticky 结果行仍保留）；新增的只有工作台三个区域的无障碍名 左侧工具栏 / 右侧工具栏 / 工作区（`apps/web/src/components/media-workbench/labels.ts`）。

- 入口与文件：选择图片；拖入图片，或粘贴剪贴板里的图片。；选择图片文件；换一张；移除；正在读取…；一次只能裁一张，已取第一张。
- 区域与控件名：左侧工具栏；右侧工具栏；工作区；常用比例；旋转与翻转；三分线；圆形头像；导出；导出格式；质量；裁切框；重置裁切；导出裁切图片；正在导出…；下载。
- 比例：自由；1:1 头像；3:4 小红书；4:3 横图；16:9 封面；9:16 竖屏；2:3 海报；5:7 证件。
- 方向：向左旋转 90°；向右旋转 90°；水平翻转；垂直翻转。
- 手柄：左上角手柄；上边手柄；右上角手柄；右边手柄；右下角手柄；下边手柄；左下角手柄；左边手柄。
- 宽度：导出宽度（像素）；留空用裁切框的原尺寸。；宽度要在 1 到 8192 之间。；导出图的边长不能超过 8192 像素。；导出图不能超过 4000 万像素。
- 状态与结果：先选择图片。；导出失败，请再试一次。；原图 {width} ×
  {height}；裁切框 {width} × {height} 像素；已生成 {name}，{width} ×
  {height} 像素，{kilobytes} KB。。
- 拒绝与上限：这个文件不是图片，换一个再试。；这个格式的图片暂时不支持，请换成 JPEG、PNG 或 WebP 的图片。；这张图片已经损坏，读不出来，换一张再试。；这张图是动图，只能裁静态图。；这个文件有 {megabytes}
  MB，上限是 20 MB。；这张图有 {width} ×
  {height} 像素，上限是 4000 万。；一次只能裁一张，已取第一张。
- 站点身份（`meta.ts`）：标题 图片裁切；描述 裁切图片，调整比例与方向，导出 PNG、JPEG 或 WebP。；分类 媒体工具。

## 量具与门禁

- **命中区量具**（`apps/web/scripts/touch-targets.mjs` 的
  `PAGES`）：两个页面条目覆盖 image-cropper 的两种状态，两条都声明
  `mediaWorkbench: { kind, railWidth: 272 }` 与
  `resultRow: true`，在 1280×900 与 1440×900 各读展开 / 收起两态。`image-cropper`
  的 `fileInput` 是隐藏的
  `input[type=file]`，先把共享 fixture 交给它，再用页面自己的 导出格式 单选切到 JPEG，好让载入态的
  `controls` 按名包含：换一张、移除、八枚手柄、八条比例、四枚方向、PNG / JPEG /
  WebP、重置裁切、导出裁切图片、**质量**（原生 range 带同名
  `aria-label`，`LABEL`
  读得到），加上外壳控件。导出宽度输入、三分线、圆形头像只由 `<label for>`
  命名，`LABEL` 读不到，所以仍放在
  `carriers`：`#cropper-export-width`、`#cropper-thirds-grid`、`#cropper-circle-avatar`（每个都必须带
  `.touch-target`）；两个条目都 `outgoing: ["body"]`，载入态条目还打开
  `cropperGeometry: true`。`image-cropper-empty` 没有 `fileInput`，在空态按名量
  **选择图片** 与外壳控件。`resultRow` 供只在低于 1280px 跑的
  `pinned-result-row`
  Claim 读旧整宽 sticky 结果行；1280px 起结果反馈在右栏，没有整宽行。
- **Claim
  `media-workbench`**（#401，两个工具共读）：两个条目在 1280×900 与 1440×900、展开态读完切到收起态再读、最后切回。读三栏与工作台的盒子、可访问名（左侧工具栏 / 工作区 / 右侧工具栏）、页面根与两栏的客户 / 滚动尺寸、适配盒与媒体盒与
  `--media-aspect`，以及裁切五组的归属。阈值（比较容 ±1px，媒体适配 ±2px）：`flex`
  的
  `row`、三栏有序不相交；左右栏各 272px 且两栏相等，收起时中栏恰增 208px、栏宽不变；页面与两栏横竖都不滚；媒体在适配盒内、宽度是「可用宽」与「可用高 × 宽高比」的较小值，高度随比例。证伪覆盖：左栏 200px、中栏固定 400px、左栏 200px 高造成栏内滚动、工作台 1200px 高造成页面滚动、封面预览宽 150%
  / 比例改成 1:1、裁切舞台宽上限 200px
  / 比例改成 1:1、只在收起态生效的中栏与右栏注入。缺工作台、栏位或媒体时报红而不是沉默。
- **Claim `cropper-geometry`**（#383 复审）：只在带图载入的 `image-cropper`
  条目跑。`CROPPER_GEOMETRY`
  先由页面自己的 圆形头像 开关切到圆模式，读五组几何，再把开关关回去：八条比例成两列四行（同行顶边 ±1px、左缘对齐、第二列在右、每行都在上一行下方）；三个导出格式项等宽（最大最小宽差 ≤1px）；圆模式下裁切框为正方形（±2px）且
  `cropper-frame-outline` 与 `cropper-frame-mask` 四角半径为 `50%`
  或半宽（±1px）；八枚手柄中心落在方框四角与四边中点（±2px）；`cropper-grid`
  的四条发丝线两条竖向、两条横向，中心落在 1/3 与 2/3（±2px）且长度铺满框（±2px）。证伪：1440×900 给
  `[data-slot="cropper-ratios"] [role="radiogroup"]` 注入
  `grid-template-columns: 1fr`，比例网格变一列，只有比例那一行变红，其余四行保持绿。
- **Claim `cropper-workbench`**（#401）：只在带图载入的 `image-cropper`
  条目、1280×900 与 1440×900、两种侧栏状态跑。五个分组（常用比例、旋转与翻转、三分线 → 左栏；圆形头像、导出 → 右栏）各一个、可见、在各自栏内；`cropper-file-row`
  与 `cropper-message` 在左栏；`cropper-result`
  在右栏且在视口内；`cropper-stage`、`cropper-stage-fit`、`cropper-stage-view`、`cropper-crop-readout`
  在中栏且可见，读数匹配
  `裁切框 W × H 像素`。证伪：把常用比例移出左栏、隐藏裁切读数、把结果移出右栏、隐藏圆形头像、只在收起态隐藏结果。
- **Claim
  `cropper-empty-workbench`**（#401）：空态条目在 1280×900 与 1440×900、两种侧栏状态跑。中栏有可见的上传空态与可见、未禁用的 选择图片 按钮，没有舞台或图片；左右栏有可见盒子，栏内每个
  `.touch-target` 都可见、在栏内且禁用。证伪：隐藏左栏全部
  `.touch-target`、隐藏 选择图片 按钮、隐藏右栏。
- **Claim
  `pinned-result-row`**（#383 复审，修复后只服务低于 1280px）：两个条目在低于 1280px 的各宽度跑；`PINNED_RESULT_ROW`
  读顶部、正中、底部三个滚动位置的结果行上下沿、滚动位置与视口。页面滚得动（滚动余量大于 40px）时，三个位置的行框都在视口内且顶部与正中的底沿落在视口底边（±2px）；不可滚动的空态页则三个位置的底沿都贴住视口底边（±2px）。证伪：390×900 带图页给
  `position: static`；1024×900 空态页给
  `margin-top: 0`。1280px 起不再跑（右栏结果反馈由 `cropper-workbench` 读）。
- **Claim `cropper-load-stable`**（本次修复）：只在 `image-cropper-empty`
  条目、1280×900 与 1440×900 跑。`measureCropperSkeletonLoad`
  先读空态的工作台三栏、文件行、消息、五个分组与结果反馈的盒子，再用页面自己的隐藏输入框放进共享 fixture、等载入态稳定，重读同一组盒子，最后按 移除 回到空态。判定每个盒子在载入前后左 / 上 / 宽都不变（±1px），骨架固定槽位（两条栏、中栏、文件行、消息与五个分组）的高也不变；`cropper-export`
  与 `cropper-result` 的高度随空态禁用理由让位给 live
  region 而变化，只比较位置。空态有 `cropper-empty`
  且无舞台、载入后反过来。证伪：1280×900 把 `[data-slot="cropper-file-row"]` 的
  `min-height`
  归零，空态文件行槽位塌掉而载入态仍按内容撑开，消息与控件下移，`cropper-load-stable`
  变红。
- **指纹**（`apps/web/scripts/ui-fingerprint.mjs`）：`fileInput`
  给共享 fixture 后，低于 1280px 的 `anchors` 是 #399 之前的载入态：`tool-page`
  与外壳锚点，再加上
  `cropper-file-row`、`cropper-message`、`cropper-workbench`、`cropper-stage-column`、`cropper-stage`、`cropper-stage-view`、`cropper-picture`、`cropper-frame-mask`、`cropper-frame`、`cropper-frame-outline`、`cropper-grid`、`cropper-crop-readout`、`cropper-settings`、`cropper-ratios`、`cropper-orientation`、`cropper-thirds`、`cropper-circle`、`cropper-export`、`cropper-export-controls`、`cropper-result`（#395 去掉
  `cropper-zoom-readout`）；1280px 的 `desktopAnchors` 换成共享工作台三栏
  `media-workbench`、`media-workbench-left`、`media-workbench-centre`、`media-workbench-right`
  与 `cropper-stage-fit`，不再有 `cropper-settings`。空态只有
  `cropper-empty`，由 `emptyAnchors`
  在放文件之前单独读（页面级读一次）；它不放进
  `anchors`，否则每个文件后的视图都会把它读成缺锚点。`cropper-grid`
  在默认三分线开着时存在，指纹拍的正是这个默认状态。
- **其它门禁**：`apps/web/e2e/image-cropper.spec.ts` 断言 `qa-checklist.md`
  里的 ▣ 项（路由、目录卡、sitemap、导入、拒绝、固定图片上的移动框与手柄、无缩放行为、方向与比例、重置、导出、结果与键盘），包括空态三栏骨架与侧栏禁用、载入后控件与结果回到各自栏、等价宽度拼写不失效与移除取消进行中的读取；等宽格式项、比例两列、圆框半径、手柄在方框边、三分线位置的**绘制几何**只在
  `cropper-geometry` 量具里断言，1280×900 与 1440×900 的工作台几何只在
  `media-workbench` / `cropper-workbench` / `cropper-empty-workbench` /
  `cropper-load-stable`
  量具里断言，门禁不再直接读这些计算样式或盒子。门禁的默认视口是 1280×900（因此走桌面工作台）；窄屏回归在 1024×900 与 900×600 断言没有
  `media-workbench`、DOM 顺序是文件行 → 消息 → 舞台 → 设置 → 结果行，整宽结果行 sticky 且在滚动前后都留在视口内（贴底边的精确几何归
  `pinned-result-row`
  Claim）；滚轮那条把视口设成 900×600，触摸那条是 390×844。`apps/web/e2e/no-outbound-requests.spec.ts`
  另跑一次本页的导入与导出，断言零跨源请求、零 console 噪音与零未捕获错误；`apps/web/e2e/accessibility.spec.ts`
  在 `/tools/image-cropper`
  的浅色与深色各跑一遍 axe（1280×900）；`site-shell.spec.ts` 与
  `categories.spec.ts` 从共享的 `TOOLS`
  读本页的路径、标题、描述和分类。阈值与数量的变动以站点文档和量具为准，本文不重复它们的阈值。
- **单测**：`core/__tests__/`
  覆盖所有纯层：嗅探、准入顺序与两道限制、解码尺寸复查、APNG
  / 动画 WebP、八值方向与 EXIF 读法、取景算术（移动与夹紧、带与不带比例锁的手柄、八状态方向映射与 1:1
  / 180°
  / 翻转的精确区域、固定非正方形比例 90°/270° 围绕变换后重定框、连续四分之一转携带未重定框（半转与任意固定框精确还原）、比例重塑、重置、`cropOf`）、键盘步长与方向键选择回绕、新图默认值、导出尺寸与守卫、圆与底色、格式表与质量映射、命名、失效比较、每句访客原文；`__tests__/meta.test.ts`
  盯身份与封面。复审补的单测盯住：宽度等价拼写的失效比较、BMP 头字段校验、比例 / 格式共用的方向键回绕、`core/import-generation.ts`
  的代次取消。

## 已知风险

- **移动端 canvas 面积上限**低于 4000 万像素（约 1670 万）：在限制内但超过手机 canvas 上限的 PNG
  /
  WebP 会在解码或导出时由浏览器自己失败。这里记录了风险，没有另立更小的上限去拒绝桌面能处理的图；真机的手工检查在
  `qa-checklist.md`。
- **浏览器自己的 EXIF 行为**：导入与导出都靠
  `createImageBitmap(..., { imageOrientation: "from-image" })`
  摆正；门禁只在 Chromium 上用一张合成方向的 JPEG 验过（值是 6），八个值的映射与 EXIF 读法有单测，真实手机照片、镜像值（2、4、5、7）与其它浏览器是手工项。
- **编码器是浏览器的**：JPEG /
  WebP 的质量曲线、WebP 在某个浏览器是否可编码、超大 canvas 的失败方式都由
  `canvas.toBlob`
  决定，门禁读的是 Chromium 的输出；别的浏览器与真实大图在手工清单里。
- **头部不是承诺**：像素数在准入时按头部算一次（JPEG SOF、PNG
  IHDR、WebP 首个 chunk），解码后按位图再查一次；两次都查过不代表浏览器不会在更大的图上先耗尽内存。
- **EXIF 只用于摆正**：来源 EXIF、GPS 与其它元数据不写回；导出是一次重编码，只有 canvas 编码器自己的输出。
- **重采样的观感**由 `drawImage`
  的平滑算法决定，没有任何滤镜或锐化；画质是手工项。

## 不在范围内

- 撤销 / 重做、缩放入口或缩放状态、平移图片、框外拖画新框、更多比例、背景填充、更多参考线、处理历史、批量裁切；更多输入格式（AVIF、BMP、GIF、HEIC）；任意角度旋转或拉直；滤镜与修图；动画裁切；保留源元数据；文件名字段；账号、云存储或持久化；新依赖、WASM 编解码器、Worker 池；没有这些平台 canvas
  API 的旧浏览器；参考站的营销、导航与登录。

## 指向

- 设计树：`docs/agents/design-history.md` 的
  `Image cropper`（2026-12-17；规格 #370，票 #371–#384）与
  `Image cropper — fixed picture and a wider workbench`（2026-12-18；规格 #390，票 #391–#396）两节；后者取代前者的固定框与缩放分支。还有
  `Media workbench — side toolbars around a fitted work area`（2026-12-19；规格 #398，票 #399–#402）——它取代 2026-12-18 树的两栏工作台、604px 舞台下限 / 无高度上限与钉住的结果行，固定图片、无缩放、比例 / 重置、方向与 1280px 满宽规则保留。设计树记已定与已否的分支和原因，它是记录，不是绑定规则；约束以本文件与站点文档为准。
- 规格与票：issue #370（#371–#384）、revision
  #390（#391–#396）与 #398（#399–#402）。
- 浏览器门禁：`apps/web/e2e/image-cropper.spec.ts` 与同目录的
  `image-cropper-page.ts`；无出站用例在
  `apps/web/e2e/no-outbound-requests.spec.ts`；axe 路由在
  `apps/web/e2e/accessibility.spec.ts`。
- 量具：`apps/web/scripts/touch-targets.mjs`、`apps/web/scripts/ui-fingerprint.mjs`，说明在
  `apps/web/docs/design/instruments.md` 与
  `.agents/skills/instruments/references/`。
- 运行证据：`apps/web/docs/design/log.md`（按日期或工单号查历史快照）；指纹基线是本地文件，不在仓库里。
