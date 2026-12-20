# 组件

> **管什么**：逐组件的外观与行为规则，含触控目标、图标、禁用态，以及注册表生成的 Primitive 带有的记录过的改动。**和它一起读**：`apps/web/docs/design/colour.md`（勾选态只换发丝颜色、配色开关）、`apps/web/docs/design/layout.md`（`sm`
> 到底是哪一个）、`apps/web/docs/design/assets.md`（封面例外）。

- **组件选择：shadcn 官方组件优先，手绘是记录过的例外**（2026-12-17）：任何 UI 页面、控件或交互工作开始前，先加载仓库的
  `shadcn`
  skill（`.agents/skills/shadcn/SKILL.md`），查官方 registry；日常开发用官方
  `components/ui` 的 Primitive 和 skill 的组合指导，`search` / `add` / `docs`
  通过本机 wrapper 走，生成的 Primitive 不手改（确需改动按本模块「注册表发来的 Primitive 可以带记录过的改动」一条）。**只有下列情况才手绘**：① 官方组件没有覆盖所需行为或结构；② 官方组件与已记录的站点规则冲突（暖单色、发丝线、圆角、44px 命中区、原生语义、自托管资源）；③ 页面外壳、布局或非交互语义元素，而不是控件；④ 必须运行在 React 树之外、不能抢焦点或归编辑器自己的几何。每条手绘的理由写在拥有它的设计文档或该 Tool 的
  `rules.md`，不需要逐次 owner 批准，正常 PR 审阅就是关卡。**只向前生效**：现有手绘表面不追溯迁移，某次工作真正踏到时再按本规则重估。默认优先并不推翻
  `docs/adr/0018-one-component-layer.md` 的「错误工具的 Primitive 不硬用」或
  `docs/agents/design-history.md` 的
  `The editor's menus against the shadcn registry`；记录下来的约束优先。官方 blocks 只作组合参考，不整块照搬；社区 registry 不算官方。
- **卡片**：一张发丝边框的容器，新层写法是
  `rounded-lg border border-border bg-background p-5`（容器圆角 8px、发丝线取
  `--site-hairline`、内边距 20px），外加一个 `lift`
  类，hover 时把阴影提到 4% 不透明度、过渡 200ms。**20px 不是 24px**：旧层的
  `p="lg"` 是 `1.25rem`，`components.md`
  以前把它写成 24px，是文档错了而不是值错了；`#163`
  把卡片搬到新层时按量到的 20px 写。**背景是画布色（`bg-background`）而不是表面色**：旧层的
  `Paper`
  默认就画画布，卡片与页面同色、只靠发丝线分开——搬过去时保住了这个事实，而不是顺手换成
  `bg-card`。
  **没有阴影是设计本身，不是漏写的样式**——「给卡片加个阴影」是后来者最容易"顺手修"的地方，所以特意写在这里。
- **卡片在窄屏上的形状**：封面在宽屏上在左侧（220×165），在窄屏上**移到文字下方**且**高度封顶 180px**（多余的裁掉），标题同时从 18px 升到 20px。理由：手机上封面占满屏宽会把标题挤到下面、又把卡片拉得很长，而直接隐藏封面等于把这张图在手机上删掉。换序由一对工具类完成：标里是
  `[封面, 文字]`，`flex-col-reverse md:flex-row`（`md` 是 48rem，与旧层的 `sm`
  是同一个 768；`sm:` 是 640，用错就多出 128px 的错位带，见
  `apps/web/docs/design/layout.md`）。**768px 以上的分类页网格里卡片仍是这一张**（#360 的规则在 #365 随侧栏断点搬到
  `md`）：最小宽 480px 由网格的 `minmax`
  给，最大宽 560px 写在整张卡的链接上（`md:max-w-[560px]`），所以点击区与卡片同宽，内部解剖不变（见
  `apps/web/docs/design/layout.md`）。
- **圆角**：容器 8px、控件 4px。一套体系两个值；**药丸形主按钮被否决**——放在方正的卡片里，它读起来像装饰。新层读的是同一套：`--radius-md`
  = 4px（注册表组装控件时用的名字）、`--radius-lg` / `--radius-xl` =
  8px（容器用的名字），理由与取舍见
  `apps/web/docs/design/colour.md`。**样式表里不留旧层的圆角变量**：卡片封面框那条规则原先读
  `var(--mantine-radius-sm)`，`#163` 把它改成元素上的
  `rounded-md`（同一个 4px），因为规则要比它引用的库活得久。
- **按钮**：主按钮用 `ink`
  调色板（浅色接近黑、深色接近白），对比色是**算出来的**（17.33:1）。注册表的
  `default` 变体就是 `bg-primary` /
  `text-primary-foreground`，读的是同一组 token；#168 之后全站只有这一种写法（旧层由 Mantine 的
  `filled`
  计算，那一支随库一起没有了）。**一处的字色是刻意变的**：404 的出口按钮在旧层里写的是纯白
  `rgb(255,255,255)`，新层的 `text-primary-foreground`
  是本站的纸——纯白是禁项，标签不豁免（`apps/web/docs/design/colour.md`）。
- **图标**：来自 Phosphor，由 Iconify 的 Tailwind
  v4 插件在**构建期**编进 CSS（`apps/web/src/app/globals.css` 里的
  `@plugin`），写成一个字面量类名 `icon-[ph--arrow-right-bold]`，绘制方式是
  `currentColor`
  的 mask，所以图标跟随所在文字的颜色与字号。**统一用 bold 一个字重**，尺寸就是
  `1em`，没有图标专用的尺寸 token。**不做包装组件**：Tailwind 是从源码里读出类名的，拼出来的名字不会被编译，`apps/web/src/app/__tests__/icons.test.ts`
  会拦下这种写法和写错的图标名。除了这三条，`.icon`
  只负责插件管不到的两件事（`flex-shrink`、以及把 inline-block 的图标下移
  `0.125em` 与文字对齐）。理由与取舍见
  `docs/adr/0009-phosphor-icons-through-iconify.md`。
- **折叠控件（disclosure）**：目前没有在用。要不要折叠是每个工具自己的决定，按工具级规则进工具自己的文档（`docs/adr/0014-tool-scoped-rules-live-with-the-tool.md`）；image-converter 的「高级选项」2026-09-18 已删，见它的
  `rules.md`。
- **Tool 页没有返回入口**：旧的「返回首页」一行（图标 + 文字）已随 #354 删掉，`ToolPage`
  从标题开始，导航由分类外壳承担；页头的 wordmark 仍指向 `/`（`/`
  现在是到落地分类的重定向，见
  `apps/web/docs/design/layout.md`）。404 页也不加这一行（它已经有一个主按钮）。
- **配色开关**：页头右侧，带
  `.touch-target`（页头的两个控件都靠它撑到 44×44）。**只有图标，没有可见文字**：浅色下是月亮、深色下是太阳，写的都是**将要切到的模式**。名字给读屏（「切换到深色」/「切换到浅色」），用
  `sr-only` 文字写在图标旁边，两套都在 DOM 里、由样式表切换（见
  `apps/web/docs/design/colour.md`）。**按钮本身自 #163 起是新层的 Primitive，配色仍然归旧层**：这一轮搬的是画出来的东西，provider、主题对象与配色脚本是**所有权**，它们随依赖一起走（#168）。它的框是量出来的，不是从变体里挑的——**32×26、1px 发丝边框、表面色填充、4px 圆角、8px 横向内边距、14px 字在 14px 行上**（旧层的
  `compact-sm`）：注册表最小的档是 24、`sm`
  是 32，都比它高，而页头的高度由旁边那个 28px 标记决定，所以一个更高的按钮会把页头撑开。这些数字写成工具类，覆盖注册表变体里的对应项（`cn`
  的同族合并会让后者输）。
- **输入控件**：发丝边框；占位符与标签的对比度都按它们实际所在的表面测过；聚焦环取 ink 色。
- **404 页**（`apps/web/src/app/not-found.tsx`）：三个东西，不多不少 —— 发生了什么、为什么可能发生、一个出口。**内置 404 是英文、没有样式、也没有回去的路**，所以这一页要自己画。用它自己的排版站起来（同一套 960px 内容列、`h1`、dimmed 说明、出口是一个主按钮）；**404 不是工具页，任何宽度都保留
  `min(960, 主区域宽)`
  的列（#395 起工具页在 1280px 以上已满宽），768px 以上这列仍由 `md:mx-0`
  左对齐到主区域左内容缘（`<main>`
  左缘 + 共享的 16px），宽度保持 960px（主区域更窄时随它收窄）、不拉伸，收起到 48px 图标栏时随
  `<main>` 左缘左移**（#361、#395，见
  `apps/web/docs/design/layout.md`）；**不放超大数字、不放插画、不列「你可能想找」的链接清单**
  —— 一个工具不多的站点没有那么多去处可推荐。**出口是 `asChild` 下的
  `next/link`**：Primitive 自己的元素是 `<button>`，`asChild`
  把它的属性交给那个链接，渲染出来仍是
  `<a href="/">`，所以关掉 JavaScript 也回得去，而页面保持 Server
  Component。旧层写的是
  `component="a"`（字符串让 Mantine 渲染成真锚点），当时的理由是
  `component={Link}` 会把一个**函数**交给 Client
  Component、构建会拒绝；`asChild`
  交出去的是一个**元素**，那条理由不再成立，所以这里用 `Link`——lint 的
  `no-html-link-for-pages`
  是被满足而不是被压掉。搬过来的数字全部量过：40px/64px 的上下内边距、10px 的堆叠间距、34px 标题在 1.3 行上、560px 宽度的 16px
  dimmed 说明在 1.55 行上、出口 42px 高、22px 横向内边距、上方 16px、16px 字——**那个 1px 透明边框也在**，旧层的按钮带它，少了它出口会窄 2px。**它是外壳的一部分，所以两个量具都读它**（2026-10-06，#161）：容器带
  `data-slot="not-found"`，在 `ui-fingerprint.mjs` 的 `PAGES`
  里按页声明（在那之前这一页在任何量具里都没有声明）；出口按钮带
  `.touch-target`，是这一页唯一自带的可点控件，由 `touch-targets.mjs`
  在两个指针、两套配色下量它的命中区域——**没有这个类它同时从点名与测量里消失**，而这一页当时正是这样（`named-controls`
  会因为找不到「回到首页」而变红，这是它该有的行为，不是可以省掉的一步）。
- **禁用的控件必须说明原因**：灰掉的按钮或输入框旁边要写清缺的是哪一步，而不是让人猜、也不是只把话藏进一个 tooltip。这些句子来自工具自己的纯文案层（先例：image-converter 的
  `core/hints.ts`），有单测；而且必须**随状态变化**，一句通用的"请完成上面的步骤"等于没说。
  **说话的方式是记下来的形状，不是各处的即兴**：句子挂在控件自己身上——`title`
  给指针（悬停读得到），`aria-describedby` 指向一段 `sr-only`
  的说明给读屏（读屏不读 `title`
  的可靠程度不够，而这正是要防的"灰了不说"）。两句一起给就是本文这一条允许的 tooltip；只给
  `title` 是把它藏起来，只给 `aria-describedby`
  是让指针用户看不到。**不写在控件旁边新起一行**：一条 44px 的常驻行里，动态出现的说明会在第一次击键时把下面的内容推走。先例三处、`rules.md`
  各写一次：撤销/重做（`HISTORY_DISABLED_REASON`，#207）、块菜单的上移/下移（`BLOCK_DISABLED_REASON`，#229），都是这个形状——它们是惯例而不是例外，所以写在这里。
- **窄屏上动作占满一行**：`.action-full-width` 在 `max-width: 640px`
  生效（Tailwind 的 `sm`），主要动作按钮按此占满，理由文字换行到按钮下方。
- **触控目标 ≥44px**：视觉尺寸与可点尺寸不是一回事。`.touch-target`
  用一个居中的伪元素把可点区域撑到至少 44×44，不改绘制、也不改元素自己的框；**元素自己的框小于 44px 时，得由布局另外给它 44px**——伪元素撑不出元素没有的尺寸，图标结果行就是这种情况（见下条）。**它只能挂在「自己处理点击」的元素上**（`<button>`、`<a>`、`<label for>`），挂在只负责包裹的容器上不是把靶子变大，而是把点击吃掉：伪元素收到的点击算在它所属的元素头上，而容器没有处理器，于是鼠标永远点不中、键盘却照常能用。格式行因此不用这个类，改成把它的
  `<label>` 撑满整行——2026-10-06（#164）之后那个 `<label>` 自己就带着
  `.touch-target` 和 `min-h-11`，因为它正是那个 `<label for>`（注册表的
  `Checkbox` 是一个 `<button role="checkbox">`，而实测 `<label for>`
  指向按钮时点击会转发）；移除文件、配色开关、清空各自就是自己处理点击的元素（伪元素的点击属于生成它的元素，「拥有者」才是规则要的东西）。主要动作按钮是
  **42px** 高：注册表的档位里没有这一档（`default` 是 36、`lg`
  是 40，在触屏上偏小），所以写成 `h-[42px]`——旧层的写法是
  `size="md"`，那个 prop 随库一起没有了，数值没变。**但 42 ≠
  44**：那是写明的例外，不是达标线——凡是要 44 的地方都不许拿 42px 顶替（页头那 32×26 的开关与 404 那 42px 的出口因此都靠
  `.touch-target` 撑到实测 43）。**丢了 `.touch-target`
  就是丢了整个靶子**：量具只走带这个类的控件，一个没有名字的控件一旦丢了类，就同时从点名与测量里消失，而页面一个像素都没变。所以没有名字的控件必须在
  `touch-targets.mjs` 的 `carriers` 里按选择器声明（先例：封面生成器图标结果行的
  `.cover-icon-option`），并且每个声明的选择器至少要命中一个元素——命中 0 个的选择器守不住任何东西，量具按失败处理（#106）。
  **伪元素会被裁：Mantine 的 `Button` 自带
  `overflow: hidden`**，它把伪元素裁成按钮自己的框，于是挂在 `Button` 上的
  `.touch-target`
  只有声明、没有那个可点区域（2026-09-18 的绘制尺寸是 32×26 与 46×26，2026-09-20 用探针量到它们的可点区域是 31×25 与 45×27，而两者的
  `::after`
  一直算得出 44×44）。**2026-09-20 修好，2026-10-06 随最后一个这样的按钮一起删掉**（#166）：那条覆盖是
  `.touch-target.mantine-Button-root:not([data-loading]) { overflow: visible }`，守卫不是装饰——Mantine 需要那个裁切只在 loading 一个状态里（label 会向下滑出，还有一道模糊扫光会溢出），而
  `loading` 同时也会
  `disabled`，所以「保留裁切的状态」正是「不能被点的状态」。它死在自己的主语上：最后一个挂
  `.touch-target` 的 Mantine `Button`
  是第二个 Tool 的「清空」，#166 把它搬走了，于是**全站再没有一条写在旧库类名上的样式规则**。`CloseButton`
  不裁，从来不用管它。重量的结果（当时的量具是 360 / 390 / 768 /
  1024 四个宽度，加 375×667 一档，× 两套配色，`pnpm --filter @toolbox/web touch-targets`）全部达标；#353 起量具多出 1280×900 一档，#359 起再多出 1440×900 一档，当前档位见
  `apps/web/docs/design/instruments.md`。image-converter 那几个控件的逐个数在它的
  `rules.md`
  与 README。探针按像素中心向外走，正好 44 的量出来就是 43；它要求两侧都答得上，所以靶子长大盖住邻居也会读成不达标。**2026-09-30 复核**：上面那句「全部达标」此前对封面生成器那一页是假的——它从 #54 起就在这个脚本里红着（406 处失败），因为那时量具不进 CI、也没人跑；第十三轮修好后同一脚本 0 失败，逐条证据在
  `apps/web/docs/design/log.md`。**两种指针各量一遍（#84）**：窄屏与触屏是两件事，所以 360
  / 375 /
  390 会各量两次——先按「窄窗口的桌面」，再按「手机」（`hover: none`、粗指针）：触屏那一支允许把控件放大（image-converter 的拖放按钮就长到 50px），所以窄窗口那支才是严格的那一遍，而 768
  / 1024 只量桌面那支。
- **44px 的声明会被 flex 收缩打掉**：`.touch-target`
  只把可点区域撑大，元素多高是布局说了算。封面生成器的图标结果行（`mah={220}`
  的滚动栈里几十行）被 flex 收缩回最小内容高度 20px——修这一条时先只写了
  `h={44}`、内联样式也是
  `height: 44px`，计算值仍是 20px，因为 flex 收缩不看内联高度；让它真正立住的是再补一个
  `shrink-0`。在那之前，44px 的伪元素落在 20px 的行上会被相邻行的伪元素抢走，实测可点只剩 1–3px。修法是行上
  `h={44}` 加 `shrink-0`（栈照旧滚动）。两件事合起来就是
  `apps/web/docs/design/log.md`
  第十三轮里那 406 条失败：**声明与量出来的事实之间差的是布局**。
- **文件输入和可搜索下拉在新层上的形状**（2026-10-05，#130；2026-12-15，#342）：`input[type=range]`
  的 44px 来自自己的 `h-11`，`.touch-target`
  在它身上是量具的标记而不是遮罩；输入的名字来自
  `<label for>`。**文件输入走的是「一个文件按钮加一个隐藏的输入框」的形状**（#164）：`sr-only`
  的真输入接文件、保留自己的 `<label for>`
  名字，44px 的按钮开它，`.touch-target`
  挂在按钮上、按钮的名字是它自己的文字。**「替换元素不画
  `::after`」这句话是错的，2026-10-06（#172）实测纠正**：Chromium 会画这个遮罩，而且它**参与命中测试**——在文件输入自己还带
  `.touch-target` 的时候，量具读到的 `hit-testable 45`
  来自 46px 的遮罩，而不是输入框自己的 44px。那个遮罩对文件输入无害（点击照样落在输入框上），对
  `input[type=range]`
  却是这个 bug 的另一半：**遮罩画在 UA 自己的 thumb 之上，而 Chromium 只在触摸命中 thumb 时才开始拖动**——触摸落在轨道上什么都不做，鼠标落在轨道上却会把值移过去，这个不对称正是它躲过本仓所有检查的原因（鼠标那条路通、键盘那条路通、量具量的是控件自己的盒子而不是 thumb 的）。于是
  `globals.css` 多一条
  `input[type="range"].touch-target::after { pointer-events: none }`：遮罩退出命中测试，元素仍是量具走的那一个（`elementFromPoint`
  返回输入框本身，量具照旧计入），thumb 重新够得到。**原生 range 的 thumb 在触屏上要自己管**：浏览器的默认 thumb 约 16px，所以
  `globals.css` 用 `::-webkit-slider-thumb` / `::-moz-range-thumb`
  把它放大到 24px（两个伪元素都设 `appearance: none` 之后才吃自定义尺寸，颜色取
  `--site-text` 即 ink，与元素上的 `accent-[var(--site-text)]`
  同源，不引入新颜色）。**而 `touch-action`
  是故意不设的，这是个有数字的决定（#172）**：第一版给 `input[type=range]` 设了
  `touch-action: none`，理由是「页面抢走了手势」；实测说页面从来不是问题——问题就是上面那条遮罩，遮罩退出命中测试之后，thumb 在平台默认值下就能拖动（那条 spec 在没有
  `touch-action` 的构建上照样绿）。`touch-action: none`
  真正买到的是一块**死区**：落在**轨道**上（既不是 thumb、也不是拖拽把手）的斜向触摸，在默认值下把页面滚了 415px，加这条规则之后是 0px——而 #172 自己的用户故事第 4 条正是「thumb 之外的垂直滚动照常」。所以它不设，门禁把两半都断言：thumb 拖得动、轨道照样能滚。**这一条与上一条合起来才是修复，而第一版只发了
  `touch-action` 与放大 thumb、没有那条
  `pointer-events`**：门禁那条新 spec 第一次真正运行就红在这里（`value`
  停在 64）——「一个没人跑过的检查不算检查」在这次反向成立：**一个没跑过的修复也不算修复**。这条守的是
  `input[type=range]` 这个**平台**行为，写在对元素类型而不是对
  `.cover-field`（后者说「封面编辑器里的控件」，不是说「range」）。**可搜索的下拉用注册表的
  `Popover` +
  `Command`**（`shadcn add popover command`），因为规则要的是**按子串过滤加自己的空态文案**，而 Radix 的 select 只有 typeahead：`shouldFilter={false}`，过滤交给工具自己的纯规则（先例：`core/fonts.ts`
  的 `matchesFont`）。**触发器是一个只读的 `input`**，带
  `role="combobox"`、`aria-expanded`、`aria-controls`；把同一个 role 挂到
  `<button>` 上也是注册表自己的做法（它替换掉的 Radix
  select 就是），但本站的 a11y 规则要求这一处的触发器是**真的表单元素**，所以写成只读输入、搜索框放进弹出的列表里，并让列表打开时由
  `onOpenAutoFocus` 把焦点交给它（不用
  `autoFocus`，那条规则同样拒）。这一个元素上的 `jsx-a11y/prefer-tag-over-role`
  按元素关掉并写明理由，而不是把语义删掉。**它的开合动画由站点关掉**：注册表给
  `PopoverContent` 的 `animate-in` 是本站第一个「自己会动」的 Primitive，所以
  `globals.css` 在 `prefers-reduced-motion: reduce` 下按 Primitive 自己的
  `data-slot="popover-content"` 把 `animation` 取掉——写法与上面 `.reveal` /
  `.lift`
  相反（那两条是「加动画前先问偏好」，这里是「把库给的动画去掉」），而锚点是 #126 定的那条。
- **拖放区在两种指针下是两个形状**（2026-10-05，#130；规则本身写在
  `apps/web/src/app/globals.css` 的 `.dropzone-touch-flat` /
  `.add-files-button`）：有指针时虚线框就是投放目标；`hover: none`
  的触屏上**没有东西可拖**，于是框退场，里面的文件按钮成为「添加文件」的全部并长到拇指尺寸（50px）。两个方向都由量具的一条声明守着（`touch-targets.mjs`
  的 `drop-zone-pointer`），而它的证伪 **必须跑在触屏那一支上**——列表里的
  `touch: true` 就是为这件事加的，因为默认那支是桌面指针，在它上面证明不了
  `hover: none`
  的行为。**image-converter 的那个框自 #164 起也是本站自己的元素**（`.add-dropzone`），所以这条声明读的
  `.cover-dropzone`
  与它同形不同名：三个 Tool 各有一个投放框，形状规则是站点级的，锚点是各自的。
- **一个文件按钮加一个隐藏的输入框，是「选择文件」的形状**（2026-10-06，#164；2026-11-27，#211 复用；2026-12-15，#342 复用）：`input[type=file]`
  是替换元素，画不成一个主按钮，而 `role="button"`
  挂在一个 div 上又是本仓拒掉的写法；所以那个按钮是一个真
  `<button>`，它只做一件事——把旁边 `sr-only`
  的输入框点开——而真正收文件的是输入框（门禁与两个量具都按 `input[type=file]`
  找它）。输入框每次选完清空
  `value`，否则再选同一个文件不会再触发 change。**按钮因此第一次进了量具的点名清单**：旧层用它自己的
  `FileButton` 画这个按钮，没挂
  `.touch-target`，于是「把文件交出去」这个主控件从来不在检查范围内。富文本编辑器的「导入」是同一形状：文件菜单里一行真按钮开那个隐藏输入框。
- **一个确认框用一个模态**（2026-11-27，#211）：富文本编辑器导入一份文件、而草稿非空时会替换它，所以先问。用的是注册表生成的
  `alert-dialog.tsx`（`radix-ui` 的
  `AlertDialog`，没有新依赖），确认是本站的 ink 实心按钮、取消是描边；标题与说明同时给，读屏才有一个完整的问句。注册表的遮罩
  `bg-black/50` 与开合动画都没有改：动画按 `apps/web/docs/design/motion.md`
  的规则在 `reduce` 下按 `data-slot`
  关掉。这是本站第一个模态，它只承担一个短问句，不承担命令面板或长表单。
- **菜单行、分组、多选一与分隔线各归谁**（2026-12-01，#259）：**菜单**用注册表的
  `DropdownMenu` 系列——行是 `DropdownMenuItem`，成组的行外面要有
  `DropdownMenuGroup`，两组之间是 `Separator` 而不是画出来的发丝
  `<span>`；**2–7 个里选一个**用 `ToggleGroup` + `ToggleGroupItem`，不要 loop
  `Button` 自己管选中态（先例：Image to
  PDF 的纸宽、封面生成器的标签）；**分隔线**一律用 registry 的分隔件，`<hr>` 与
  `div className="border-t"` 都不算数：独立的线用 `Separator`（装饰性，默认
  `decorative`，不要让它凭空多出一句读屏）；**注册表菜单内部**的线用那个菜单自己的
  `DropdownMenuSeparator`（它是
  `role="separator"`，菜单里的组边界本来就该被读出来）；**手绘的菜单**（`role="menu"`
  是我们自己写的那种，例如块操作）没有「自己的」分隔件，仍用装饰性的
  `Separator`。**一条写明的例外**：一个面的行住在**另一个面自己的卡片里**、被第三方插件挂在**页面的 React 树之外**、或者它**绝不能拿走焦点**时，用哪个组件归它自己的 Tool 决定，并写进那个 Tool 的
  `rules.md`（`docs/adr/0014-tool-scoped-rules-live-with-the-tool.md`）——富文本编辑器的块菜单、斜杠菜单、当前值菜单与浮动工具栏就是这四个。这条是**站点级**的，因为它管的是「这个形状由谁画」；那个例外管的是「谁拥有这个行为」，两件事。
- **被拒的文件用一行 `Alert`
  说，不弹提示**（2026-11-27，#216）：富文本编辑器拒绝一张图片时，那句话画在工具栏与画布之间的同一行里，哪一个动作被拒、句子就在它旁边。用的是注册表的
  `Alert`（`destructive`
  变体），但画出来的是**画布上的文字**：`apps/web/docs/design/colour.md`
  记着实心的 `destructive`
  在深色下过不了 AA，所以错误面在界面上只当文字用，这一条是决定、不是待办。不弹提示、没有关闭按钮：一个没被收下的文件不是模态，访客的下一步就是再选一个文件，下一次尝试会把这一句替换掉。形状与 image-converter、Image
  to PDF 的拒绝清单同源（`AlertTitle` 加一句话），这里只有一句所以只用
  `AlertDescription`；四条准入规则各一句，句子住在工具自己的
  `core/copy.ts`，由单测盯住措辞与数字。它只在文件被拒之后存在，所以不进命中区量具的常驻清单，由门禁读那一句（`apps/web/src/tools/rich-text-editor/rules.md`
  的「图片」）。
- **选中的图片上有一条浮动操作行**（2026-11-27，#218）：富文本编辑器里点中一张图片，图片旁边出现「替换 / 替代文本 / 删除」与四个宽度预设。它是本站第二个**跟着一个盒子走**的浮层（第一个是 #207 的浮动工具栏），所以两者共用同一个层级，数值只写一遍；也共用同一套定位纪律：位置由纯函数从「图片的盒子、自己量到的宽高、视口」算出来，先画、再量、再落位，滚动与缩放只重算、不动画（`apps/web/docs/design/motion.md`）。它在图片没有被选中时整个不渲染，不做「画出来再隐藏」：`.touch-target`
  是量具的标记，一排 `visibility: hidden`
  的按钮会被量成答不上来的控件，读屏与 Tab 顺序里也不该有一排看不见的按钮。四个动作各是 44px 的真
  `<button>`（`替换`
  就是上面那条「一个按钮加一个隐藏输入框」的形状），整个区域是一个有名字的
  `<section>`（「图片操作」）。它是临时表面，所以不进命中区量具的常驻清单，由门禁按坐标按；工具自己的规则在
  `apps/web/src/tools/rich-text-editor/rules.md` 的「图片面板」。
- **「表格」只在表格里存在，是同一个控件的唯一状态**（2026-11-27，#217；#250）：一个控件只在一种状态里存在，是「不许有不说理由的禁用控件」这条规则的应用（失败态的「重试」是同一个先例）。**这个控件的完整规则归它自己的 Tool**——读什么、什么时候渲染、`aria-haspopup`
  为什么无条件、七行菜单与 10 × 10 的降级，都在
  `apps/web/src/tools/rich-text-editor/rules.md`
  的「表格」一节；站点文档只留这一句，两处不各写一份。
- **注册表发来的 Primitive 可以带记录过的改动，记录写在本文、文件里只有代码**（2026-10-05，#130；2026-10-06，#164；2026-12-01，#261；#273；2026-12-17，#364）：生成件默认是原样保留，改动必须是写明的、有理由的，并记在下面按文件排的条目里——生成器会重写
  `apps/web/src/components/ui/`，写在文件顶部的说明活不过下一次生成。重新生成这个目录时照单再改一遍；除此以外仍是注册表自己的代码，按
  `oxfmt` 格式化（`CONTEXT.md` 的 Primitive 一条）。
- **`command.tsx` 的两处**（#130）：删掉
  `lucide-react`——本站图标是构建期编译的 Phosphor 字面量类（规则与理由见本模块「图标」一条与
  `docs/adr/0009-phosphor-icons-through-iconify.md`），那个包根本不是依赖，而 #130 要迁移的这条路径上再引入第二套图标系统，正是那张票自己的验收条件所禁止的；搜索图标因此写成字面量类。删掉
  `CommandDialog`——本站没有模态命令面板，而这个变体是唯一把生成的
  `dialog.tsx`（连同它自己的 lucide 图标）拉进包里的东西，所以文件随变体一起删掉，先例是 #128 删掉那个叫不出名字的
  `slider`。
- **`checkbox.tsx` 的一处**（#164）：注册表从 `lucide-react` 取
  `CheckIcon`，换成本站的 Phosphor 字面量 `icon-[ph--check-bold]`，尺寸写
  `text-[14px]`——注册表要的 `size-3.5`
  就是 14px，而勾选指示器是一个 16px 的框，14px 是那个框里该有的那一档，不是另挑的。这与
  `command.tsx`
  是同一条例外：注册表从不存在的包里取的图标，用本站自己的图标替换，绝不靠加那个包来解决。
- **`dropdown-menu.tsx` 的一处**（2026-12-01，#261）：注册表从 `lucide-react`
  取三个图标，换成 Phosphor 字面量——勾 `icon-[ph--check-bold]`、单选点
  `icon-[ph--circle-fill]`、子菜单箭头
  `icon-[ph--caret-right-bold]`，尺寸保持注册表要的档位（勾与箭头 `size-4`、圆点
  `size-2`）。三个都写
  `aria-hidden`：它们只重复行自己的文字或状态，读屏再念一遍就是把同一句话说两次。
- **`spinner.tsx`
  的三处，和一个要一起保住的锚点**（#273）：字形换成 Phosphor 字面量
  `icon-[ph--spinner-bold]`，并且是一个带图标遮罩的 `<span>` 而不是
  `<svg>`——本站的图标是构建期从字面量类名编进 CSS 的遮罩（同一条例外，注册表带的是
  `Loader2Icon`）。旋转写成
  `motion-safe:animate-spin`：注册表自己的类一直在转，而
  `apps/web/docs/design/motion.md` 把每一段过渡与动画都放在
  `prefers-reduced-motion: no-preference`
  下，所以要求少动效的访客得到一个静止的字形——这一处是**遵站点规则，不是偏差**，旁边那句 live 的状态句已经在说等待正在发生，静止的字形没有少说任何事。去掉注册表的
  `Loading`
  可访问名，这一处是**写明的偏差**：那个名字既不是本站的语言，也不是状态句实际说的事，而一个在旁边那句 live 状态句前自报名字的 spinner 会把同一件事读两遍；每个调用点都把字形标成装饰、让句子去说，所以内建的名字在任何调用点都是死标记。`data-slot="spinner"`
  要一起保住：它是每个 Primitive 都带的锚点，重新生成后组件靠它保持自己的名字。
- **`sidebar.tsx`、`sheet.tsx` 与 `use-mobile` 是官方 Radix
  Sidebar 的前置引入**（2026-12-17，#364）：通过本机 wrapper 的
  `shadcn add sidebar` 生成官方 Radix 版的 `sidebar.tsx`，以及它要求的
  `sheet.tsx`、`tooltip.tsx`、`skeleton.tsx` 与
  `use-mobile`。这一票没有页面使用它们，手绘侧栏照旧；#365 起 `SiteSidebar`
  才用官方 Sidebar 替换手绘侧栏。`sidebar.tsx` 从 `lucide-react` 取用的
  `PanelLeftIcon` 换成本站 Phosphor 字面量
  `icon-[ph--sidebar-simple-bold]`，`sheet.tsx` 的 `XIcon` 换成
  `icon-[ph--x-bold]`；两处都带 `icon`、`size-4` 与
  `aria-hidden`，颜色跟随所在文字，并且不引入 `lucide-react`。`use-mobile.ts`
  按本仓「目录名等于文件名」的规则落在
  `src/hooks/use-mobile/use-mobile.ts`，`sidebar.tsx`
  的 import 随之改写；`sidebar.tsx`
  自带的注释全部删掉（生成的 Primitive 层不带注释，见
  `docs/adr/0023-a-comment-carries-one-mechanism-and-knowledge-has-a-home.md`）。`tooltip.tsx`
  与 `skeleton.tsx`
  原样保留，依赖集合不变（`radix-ui`、`cn`、`class-variance-authority`
  本来就在）。为了过本仓的 `--deny-warnings` lint：`use-mobile.ts` 的
  `useState` + effect 改成
  `useSyncExternalStore(subscribe, isMobile, isMobileOnServer)`（官方写法在 effect 里同步
  `setState`，`react(set-state-in-effect)`
  是错误；导出名、768px 断点、`matchMedia` 的 change 订阅与服务端 `false`
  都不变）；`sidebar.tsx` 的 `toggleSidebar` 两个回调参数由 `open` 改名
  `value`（`no-shadow`），三处 `style` 的 `as React.CSSProperties`
  断言删掉（`apps/web/src/app/css-properties.d.ts` 已给 `--*`
  键加了索引签名），`SidebarMenuSkeleton` 的随机宽度写成固定的
  `70%`（`react(purity)` 不接受渲染期里的 `Math.random`）。
  **#365 在同一个文件上的站点偏差**：`SidebarProvider` 不再写 `sidebar_state`
  cookie、也不再注册 `Ctrl/Cmd+B` 监听（状态归
  `apps/web/src/lib/sidebar-state.ts` 的
  `toolbox-sidebar`）。**#366 接上移动 Sheet 并删掉生成件里的英文占位与隐藏关闭钮**：移动分支的
  `SheetTitle` / `SheetDescription` 与关闭控件的可访问名改读必填的 `mobileTitle`
  / `mobileDescription` /
  `mobileCloseLabel`（没有默认值，站点文案「分类侧栏」「选择要浏览的分类。」「关闭分类侧栏」只住在
  `SiteSidebar`），`SheetContent` 把调用点传入的 `className`
  一起合进类名（`border-sidebar-border` 因此在移动分支也落在 `border-r`
  上，发丝线不在窄屏退回 `currentColor`），并传 `showCloseButton={false}` 且去掉
  `[&>button]:hidden`，改由组件自己渲染一枚带 `aria-label`、`.touch-target` 的
  `SheetClose`「关闭分类侧栏」——它在 Sheet 顶部独占一行（行高 44px），排在六条分类之前；官方生成的那句
  `Close` 与标题、说明的英文都不再进入DOM。站点触发不用生成的
  `SidebarTrigger`（它的英文名与 lucide 图标不是本站的语言），而用本站 Button 调官方
  `useSidebar()` 的 `toggleSidebar`。菜单行在调用点带 `.touch-target` 与
  `min-h-11`，收起态加
  `group-data-[collapsible=icon]:overflow-visible`，否则官方行自己的
  `overflow-hidden` 会把 44px 遮罩裁成 32px（实测 31×43）；外壳注记在
  `SidebarFooter` 里，官方 `SidebarContent` 是唯一的滚动区。`sidebar.tsx` 的
  `data-slot` 由调用点按外壳锚点覆盖（`site-nav` / `site-nav-link` / `site-main`
  / `page-shell`）。
- **Sidebar 的主题名字映射到本站 token**（2026-12-17，#364）：生成器会往
  `globals.css` 追加 `:root` / `.dark` 两组 `--sidebar-*`
  原始色值（含纯白）；本站不引入第二套色板，色值仍只在
  `apps/web/src/lib/tokens.ts`，名字仍只在 `globals.css` 的 `@theme inline`
  一个块里映射：`--color-sidebar` →
  `var(--site-canvas)`，`--color-sidebar-foreground` →
  `var(--site-text)`，`--color-sidebar-primary` →
  `var(--site-text)`，`--color-sidebar-primary-foreground` →
  `var(--site-canvas)`，`--color-sidebar-accent` →
  `var(--site-surface-hover)`，`--color-sidebar-accent-foreground` →
  `var(--site-text)`，`--color-sidebar-border` →
  `var(--site-hairline)`，`--color-sidebar-ring` →
  `var(--site-text)`。`shadcn add` 追加的那两块 raw 色值连同它们引用的
  `--sidebar-*` 变量一起删掉。
- **`button.tsx`、`separator.tsx`、`input.tsx`
  没有被覆盖**（2026-12-17，#364）：`shadcn add sidebar`
  把这三个已安装的 Primitive 列成 overwrite；逐文件 `--diff`
  核对后，registry 内容与仓库版本只差 `oxfmt`
  的 import 顺序、引号、分号与换行，没有功能或站点改动，所以保留仓库里的版本（`pnpm fmt`
  后与 registry 语义相同）。这一轮没有给它们新增站点改动；`command.tsx`、`checkbox.tsx`、`dropdown-menu.tsx`
  与 `spinner.tsx` 的记录仍在上面各条。
- **生成了却没人用的 Primitive 不留**：`card.tsx`
  生成后没有被采用（格式卡与 Tool Card 都是同一套本站工具类，注册表的 `Card`
  自带静止阴影、24px 块内距与表面色填充，四项都要覆盖），所以它和 #128 的
  `slider` 一样被删掉了，而不是留在 `apps/web/src/components/ui/`
  里等一个也许不会来的用处。
- **进度条**（2026-10-06，#166）：注册表的
  `Progress`，两个值都是本站的——轨道是 hover 表面（`bg-secondary`）、已完成的段是 ink（`bg-primary`），高 8px、圆角 8px。**注册表自己的默认是
  `bg-primary/20` 与 `rounded-full`，调用点两处都覆盖掉了**（`progress.tsx`
  本身没改，所以它不在上面的记录里）：一个 token 的 alpha 是一个没人量过的值，而这份调色板里有两个可以点名的值；药丸形容器是明确否掉的方向，旧层那条也是 8px 圆角。它只在一次 Batch 跑过之后才有内容（`已完成 1 / 1`），所以量具要靠声明
  `convert` 才能读到它。
- **下载链接**：输出行右边那一个「下载」是一个真 `<a download>`，`.touch-target`
  挂在它身上（它就是处理点击的元素），而它本身只有 28×20——**在门槛之下，全靠那个遮罩撑到 43×43**。所以它是
  `carriers`
  里按选择器声明的那一类：文件名是运行期从来源名推出来的，量具写不下这个名字，而一个丢了类的链接会在一个像素都不动的情况下从报告里消失。
- **页头**（`src/components/site-header/site-header.tsx`）：在 `<main>`
  的第一行（#365），一行——最左是站点 Button 的侧栏触发（`data-slot="site-sidebar-trigger"`、`.touch-target`、`size-7`、可访问名「切换分类侧栏」、`aria-expanded`
  在桌面跟 `useSidebar()` 的 `open`、在窄屏跟
  `openMobile`（Sheet 的开关）、Phosphor `sidebar-simple`
  图标；每个宽度都渲染，#366 起窄屏也有它），然后是同一个指向 `/`
  的链接里放着 28px 的标记（见
  `apps/web/docs/design/assets.md`）与 16px/1.55 的字重 600 的站点名，两者相距 8px；右侧是配色开关（`data-slot="theme-toggle"`）。**标记是装饰性的**（`alt=""`）：旁边的站点名已经说了它是什么，读屏把两个都念出来就是把站名说两遍。**高度 61px，上限 80px**，不吸顶：内容这么少，一条粘住的横条只会收走注意力而付不出回报。上下各 16px、下面一条发丝线；内层（`site-header-inner`）在 768px 以下仍是 960px 内容列，768px 起随
  `<main>`
  铺满（`md:max-w-none`），触发在内容盒左缘、wordmark 随之，配色开关在右缘（#365）——高度与内距是量出来的（旧层的
  `py="md"`、`Container size="md"`、`--mantine-color-default-border`，后者解析出来正是
  `--site-hairline`，所以发丝线是搬家而不是重新挑色；768px 起的 `<main>`
  内铺满见
  `apps/web/docs/design/layout.md`）。**这条「不吸顶」是站点外壳的规则，不是「任何行都不许吸顶」**：一条每次击键都要用的工具行可以把自己钉在视口顶端（rich-text-editor 的画布上方那一行，#252），只要它不盖住正在写的字——那是三个固定浮层把行的下沿当作视口上沿、光标由
  `scroll-padding-top` 留在行下面换来的；页头没有这个需要，工具行有。
  **wordmark 链接自己带
  `.touch-target`**：可访问名就是站点名「马库斯的大书箱」，命中区量具在每条路由上按这个名字点它（`apps/web/docs/design/instruments.md`）。
- **分类导航**：`SiteSidebar`
  （`src/components/site-sidebar/site-sidebar.tsx`）是官方 Radix Sidebar 的
  `Sidebar`（`collapsible="icon"`，移动分支就是官方 Sheet）加 `SidebarContent` /
  `SidebarGroup` / `SidebarMenu` / `SidebarMenuItem` / `SidebarMenuButton`
  （`asChild`，链接用 `next/link`）/
  `SidebarFooter`。768px 以上侧栏固定在视口左缘、占满视口高，展开 16rem、收起 3rem（#365，`apps/web/docs/design/layout.md`）。外层挂
  `data-slot="site-nav"`，`<nav aria-label="分类">` 里六条链接各带
  `data-slot="site-nav-link"` 与 `data-sidebar="menu-button"`；六条就是
  `src/tools/categories.ts` 的定义顺序：Phosphor
  bold 的字面量图标（`aria-hidden`）加分类名。**不列 Tool 名、不显示计数、没有可见的「分类」标题**。每个链接自己带
  `.touch-target`、`min-h-11`（44px）与 1px 透明边框；链接始终以分类名为可访问名（`aria-label`），收起时再补同样内容的
  `title`，活动项带
  `aria-current="page"`：分类页是页面自己的分类，Tool 页是 Tool 的
  `meta.category`，404 没有。**选中态不用颜色**：透明边框换成墨色发丝边框、字重加到
  `font-semibold`、底色换成次表面色，和纸宽那一行的选中态同一套；颜色仍然只表达错误。**折叠状态归侧栏**：
  `apps/web/src/lib/sidebar-state.ts` 用 `toolbox-sidebar` 存 `expanded` /
  `collapsed`，根布局 `<head>` 的脚本在首屏前写 `<html data-sidebar>`（首访是
  `expanded`；`<html>` 的 `suppressHydrationWarning` 因此也覆盖它），`SiteShell`
  用 `useSyncExternalStore` 把同一个状态交给 `SidebarProvider` 的受控 `open` /
  `onOpenChange`；样式在 768px 以上按 `[data-sidebar="collapsed"]`
  做首屏前的导轨，水合后官方 `data-collapsible`
  样式接手，所以窄屏既不会闪、也没有图标栏。不采用 `sidebar_state` cookie 与
  `Ctrl/Cmd+B`（#365）；唯一的折叠开关是页头那枚站点 Button（见上），侧栏没有第二枚开关，也没有 edge
  rail。**收起后**侧栏是 48px 图标栏，链接只剩图标（标签
  `display:none`，`aria-label` 与 `title` 仍是分类名）， `aria-current`
  照旧，点击直接去分类页；官方菜单行的 `overflow-hidden` 在收起态被
  `group-data-[collapsible=icon]:overflow-visible` 覆盖，让 `.touch-target`
  的 44px 遮罩不被裁（实测过 31×43）。**768px 以下**官方 Sidebar 渲染成页头触发的移动 Sheet：链接的
  `onClick` 在窄屏先 `setOpenMobile(false)` 再把导航交给
  `next/link`，所以选中分类先收起 Sheet 再进入目标页；Sheet 的
  `data-mobile="true"` 容器带本地化的
  `SheetTitle`「分类侧栏」、`SheetDescription`
  「选择要浏览的分类。」和顶部那枚 44px 的
  `SheetClose`「关闭分类侧栏」，六条链接、图标、名字、`aria-current`
  与 44px 行和桌面共用同一份内容。**桌面记住的 `collapsed`
  不影响窄屏**：`SiteSidebar` 把 `collapsed` 算成
  `state === "collapsed" && !isMobile` 再交给
  `ShellNote`，Sheet 里的分类名、`aria-label`、注记整句都照常可读，也没有
  `title`；`state` 与 `openMobile` 是 `SidebarProvider`
  的两个状态，移动 Sheet 的开关不落盘、不碰 `<html data-sidebar>`、不写
  `sidebar_state` cookie。旧的横向 `SiteNav`
  （`src/components/site-nav/site-nav.tsx`）随横栏一起删掉（#366）。
- **外壳注记**（`src/components/shell-note/shell-note.tsx`）：原页脚的那一行，在官方
  `SidebarFooter` 里贴侧栏底部（#365），768px 以下就在移动 Sheet 的同一个
  `SidebarFooter` 底部（#366）；旧 `SiteNav` 里那份不带 `.touch-target`
  的 hidden 副本随横栏删掉，默认（Sheet 关闭）的窄屏视图里没有它；指纹也只在 768px 及以上声明
  `shell-note`
  这类侧栏锚点（#367，`apps/web/docs/design/instruments.md`）。它是一枚
  `<p data-slot="shell-note" role="note">`，**不是 `<footer>`、也没有
  `contentinfo` landmark**；`role="note"`
  不是 landmark，而段落本身带不了可访问名，这个角色让整句能成为注记的可访问名。默认句是站点级的「本地运行」标记——bold 的
  `shield-check`
  字形（`icon-[ph--shield-check-bold]`，14px，与文字相距 6px，装饰性、`aria-hidden`）在前，后面是「本地运行」；富文本编辑器那一页在同一个位置换成它的例外（文档在本机，插入的图片上传到本站。）与另一枚 bold 的
  `cloud-arrow-up` 字形（`icon-[ph--cloud-arrow-up-bold]`）。路由用
  `usePathname`
  在客户端组件里读：布局拿不到 pathname，而它在路由的静态渲染时已经解析，所以第一次绘制就是正确的那一句。**排版**：**12px、1.4 行高、dimmed**，发丝上边框，`bg-background`，`px-3 py-4`，没有药丸；注记
  `shrink-0` 在 `SidebarContent` 之后、官方 `SidebarFooter` 里，`SidebarContent`
  是唯一的滚动区，不透明底色盖住滚到它下面的分类内容，所以注记贴侧栏和视口底边。它自己带
  `.touch-target`（#365），44px 命中区覆盖注记（收起时宽 48、高约 50）。展开时显示图标与整句，可见的句子与图标都
  `aria-hidden`，整句由注记的 `aria-label`
  给出；收起时可见文字隐藏（`display:none`），只剩居中的图标，可访问名仍是整句，`title`
  也写成整句，展开时去掉 `title`；首屏前的 `[data-sidebar="collapsed"]`
  样式也隐藏标签与内边距。窄屏移动 Sheet 里 `SiteSidebar` 传下来的 `collapsed`
  同样被 `!isMobile` 关掉，所以不管桌面存储是什么，注记都显示整句、没有
  `title`。例外只写在那一条路由上，不写进全站，理由见
  `docs/adr/0021-the-rich-text-editor-uploads-its-pictures.md` 与
  `docs/adr/0025-a-global-sidebar-and-category-pages.md`。**不复述导航**（页头与分类导航已经各有一份），不放第二组链接，不放版权年份。
- **锚点：`data-slot`**（`apps/web/src`
  里的自有组件，2026-10-05，#114）：凡是指纹要量的区域，都在自有组件上盖一个
  `data-slot="<名字>"`——页面外壳与 `<main>`（`page-shell` /
  `site-main`）、页头与它的内层（`site-header` /
  `site-header-inner`）、侧栏触发与配色开关（`site-sidebar-trigger` /
  `theme-toggle`）、侧栏区域与六条分类链接（`site-nav` /
  `site-nav-link`）、外壳注记（`shell-note`）、工具卡片及其封面框 / 标题 / 描述、工具页外壳（`tool-page`）、image-converter 的格式卡与三个区（`converter-add`
  / `converter-formats` /
  `converter-files`，2026-10-06 的 #164 与 #165）、它的一行文件与一行输出（`file-row`
  / `output-row`，可重复，与分类页的 Tool
  Card 同形）、封面生成器的两列 / 预览框 / 标签行 / 三个标签 / 三个面板、404 页自己的容器（`not-found`，#161）、分类页自己的容器与空态行（`category-page`
  /
  `category-empty`，#352）。它是一个**锚点，不是样式、也不是行为**：加不加它，画出来的东西一个像素都不变（#114 前后、指纹未改动的 123 项读数全等）。词汇取的是新组件层自己的约定（它给每个组件盖
  `data-slot`），所以迁移时两边说的是同一种话、不需要翻译表。名字要在
  `apps/web/scripts/ui-fingerprint.mjs` 的 `PAGES`
  里**按页声明**：命中 0 个就是失败，因为一个什么都没命中的选择器守不住任何东西，而「什么都没动」和「什么都没量」否则印出来是同一句话。三条只在桌面侧栏与打开的 Sheet 里才有的锚点（`site-nav`、`site-nav-link`、`shell-note`）只从 768px 起声明，低于这一档的默认视图不要求它们（#367，`apps/web/docs/design/instruments.md`）。没被声明的
  `data-slot`
  仍然会出现在大纲里，所以漏声明表现为一处差异而不是静默。理由、证据与它换来的东西见
  `apps/web/docs/design/log.md` 第二十三轮。
- **指纹量不到的状态，由页面声明它自己要带的那件东西**（2026-10-06，#165）：第二个 Tool 的文件列表与输出只在**丢进一个文件之后**才存在，而指纹的默认状态里没有文件——一条声明命中 0 个元素就是失败，所以那里的选择是「量这些区」或「对它们什么都不说」。选前者：页面在
  `ui-fingerprint.mjs` 的 `PAGES` 里声明
  `fileInput`，抓取时先丢文件、再等页面重新静止，然后把这一页的十个视图状态都读一遍。**丢文件与等静止都在共享连接层**（`cdp.mjs`
  的 `setFile` /
  `settle`，ADR-0015 的 2026-10-06 更新段），所以这不是「第二套 ready-to-measure」，而是同一个定义被第二个消费者用上。
- **新层画出来的区域标
  `data-layer="primitive"`**（2026-10-05，#126）：它不是量具的锚点（那是
  `data-slot` 的活）、自己也不画任何东西，只有一个地方读它——`globals.css`
  在这个作用域里把 Tailwind 的 `white` 与 `black`
  重指到本站的纸与墨。理由是强制项：禁纯 `#000000` / `#ffffff`
  不由组件层决定，而注册表发来的组件不是我们手改的东西，它自己的变体里就写着
  `text-white`。**它有作用域、不是全局**，因为 `bg-white`
  在别处是正当的：封面生成器预览框画的是**导出产物的底色**，而"导出的图片像素不算"正是颜色规则早已记下的例外——全局重指会让访客下载到的文件变一个颜色。**它标在会渲染注册表组件、且那些组件可能自己写
  `white`/`black`
  的区域上**（封面生成器的两列），不是"凡新层皆标"：外壳、工具页外壳与 404 只写本站自己的工具类，没有一处
  `text-white` /
  `bg-white`，所以它们不带这个属性——同一作用域里那条 46px 的命中区覆盖也随之不适用，而这三个地方最小的一对靶子（配色开关 32×26、404 出口 42px）在 44px 覆盖下实测都是 43，本来就不需要它。
- **两套样式之间那条线：什么算"库的补丁"、什么算"本站的规则"**（2026-10-05，#126）：对准旧库内部的选择器是一份**它的怪癖清单**，把等量的一份搬进新层只是把同一种脆弱重新刷一遍漆。所以每一条在删掉之前都要先问它当初守的是什么，而两类东西的处置不同：**库的补丁**随库一起死；**本站的规则**改成挂在我们自己的锚点（`data-slot`）上，这样换层之后它照样成立。#126 按这条把封面生成器标签行的三条全部改成锚点（`.cover-tabs`
  → `[data-slot="cover-tabs"]`、`.cover-tabs .mantine-Tabs-tab` →
  `[data-slot="cover-tab"]`、`.cover-tabs .mantine-Tabs-list` →
  `[data-slot="cover-tab-row"]`，共四条规则），它们守的都是本站的事（一排标签欠手指 46px、钉住的那一行要有自己的底色、发丝线取本站的暖色）；同一轮里**凡是读
  `--mantine-color-*`
  的本站规则，都改成读本站自己的属性**（`var(--site-hairline)`
  这一族）——同一个模块、同一个值，中间不再隔着一个库。
  **仍然写在旧库类名上的：一条都没有了，而且库本身也走了**（#168 之后的现状）。#132 之后试点页上没有挂
  `.touch-target`
  的旧层按钮，#163 之后外壳上也没有了，#164 与 #165 之后 image-converter 的前两区也没有了，最后一条——`.touch-target.mantine-Button-root:not([data-loading])`——的主语是那一页的「清空」，#166 把它搬走时这条规则也随之删掉。原来属于那一页的两条（`.format-row .mantine-Checkbox-*`
  与
  `.mantine-Dropzone-root`）已随 #164 消失：前者守的是「一行 44px、点哪都能勾」这件本站的事，现在由组件里的
  `flex items-center` + `min-h-11` + 挂在 `<label>` 上的 `.touch-target`
  表达；后者守的是框的底色、发丝与拖拽态，现在由
  `bg-card border-dashed border-input` 与 `.add-dropzone[data-dragging]`
  表达。**#168 之后 `globals.css` 里连库的名字都不剩**：两条 `@import` 与
  `@layer` 里的 `mantine` 一起走了，配色的属性名换成本站自己的
  `data-color-scheme`（`src/lib/color-scheme.ts`）。而 `touch-targets.mjs` 的
  `no-outgoing-layer`
  所有页面都扫整份文档——命中数必须是 0，所以「这一层搬完了」是被读出来的，不是被推出来的；**在库已经不在依赖里之后，这条声明仍然是那条纪律的守卫**：它读的是渲染结果，而不是
  `package.json`。
