import {
  BLOCK_HANDLE,
  CARET_LINE,
  caretInFirstBlock,
  clearRichTextDocument,
  CONVERT_MENU_NATURAL,
  CONVERT_MENU_ROWS,
  CROPPER_SETTINGS_GROUPS,
  DROPZONE,
  FORMAT_CARD_COUNT,
  FORMAT_ROW,
  hitAreaLine,
  IMAGE_MEASURE,
  IMAGE_PANEL,
  isCoverDesktop,
  isCoverDesktopGroup,
  judgeRowBox,
  judgeRowFit,
  LAYOUT,
  MEASURE,
  measureBlockMenus,
  measureConvertMenu,
  measureCropperGeometry,
  measureCropperSkeletonLoad,
  measureFileMenu,
  measureIconResults,
  measureMediaWorkbench,
  measureRowFit,
  measureSlashMenu,
  measureTableControl,
  measureUploadBlock,
  openSection,
  PINNED_RESULT_ROW,
  PINNED_ROW,
  placeCaretInBody,
  PREVIEW_MAX_SHARE,
  readCarriers,
  READING_MEASURE,
  readOutgoing,
  readPresence,
  RESULT_ROW,
  ROW_BOX,
  selectImageOnce,
  SELECTION_CLEARANCE,
  selectRatio,
  selectTab,
  selectTextOnce,
  TOOL_WIDE_FROM,
  SLASH_MENU_CAP,
  SLASH_MENU_VIEWPORT_GUARD,
  SPAN_RESOLUTION,
  STICKY,
  typeLongDocument,
  waitForElement,
} from "./touch-targets.mjs";

const toolWidth = (viewport, available) =>
  viewport >= TOOL_WIDE_FROM ? available : Math.min(960, available);

async function workbenchReading(ctx) {
  if (!ctx.cache.has("workbench")) {
    ctx.cache.set("workbench", await measureMediaWorkbench(ctx.client, ctx.page.mediaWorkbench));
  }
  return ctx.cache.get("workbench");
}

const boxWithin = (inner, outer, tolerance = 1) =>
  inner.left >= outer.left - tolerance &&
  inner.top >= outer.top - tolerance &&
  inner.right <= outer.right + tolerance &&
  inner.bottom <= outer.bottom + tolerance;

function judgeWorkbench(reading, subject, judgeState) {
  if (reading.missing !== undefined) {
    return [
      {
        ok: false,
        line: `  FAIL  the ${subject} has no ${reading.missing} to read — the page never drew the surface this claim is about`,
      },
    ];
  }
  return judgeState("desktop", reading);
}

const COVER_ROUTINE_CONTROLS = [
  { id: "cover-left-text", name: "左侧文字", side: "left" },
  { id: "cover-right-text", name: "右侧文字", side: "left" },
  { id: "cover-weight", name: "字重", side: "left" },
  { id: "cover-icon-visible", name: "显示图标", side: "left" },
  { id: "cover-icon-background", name: "图标背景", side: "left" },
  { label: "选择图标", name: "选择图标", side: "left" },
  { id: "cover-icon-search", name: "搜索图标", side: "left" },
  { label: "选择图片", name: "背景图", side: "left" },
  { label: "清除", name: "清除背景", side: "left" },
  { label: "选择字体", name: "选择字体", side: "left" },
  { label: "获取系统字体", name: "获取系统字体", side: "left" },
  { id: "cover-font", name: "系统字体", side: "left" },
  { id: "cover-font-size", name: "字体大小", side: "right" },
  { id: "cover-icon-size", name: "图标大小", side: "right" },
  { id: "cover-icon-radius", name: "图标圆角", side: "right" },
  { id: "cover-spacing", name: "间距", side: "right" },
  { id: "cover-proportional", name: "等比缩放", side: "right" },
  { id: "cover-background-opacity", name: "背景不透明度", side: "right" },
  { id: "cover-background-blur", name: "背景模糊", side: "right" },
  { id: "cover-background-grayscale", name: "背景灰度", side: "right" },
  { id: "cover-color-sync", name: "颜色同步", side: "right" },
  { id: "cover-text-color", name: "文字颜色", side: "right" },
  { id: "cover-icon-color", name: "图标颜色", side: "right" },
  { id: "cover-background-color", name: "背景颜色", side: "right" },
  { label: "全部", name: "阴影范围 全部", side: "right" },
  { label: "文字", name: "阴影范围 文字", side: "right" },
  { label: "图标", name: "阴影范围 图标", side: "right" },
  { label: "无", name: "阴影范围 无", side: "right" },
  { id: "cover-shadow-color", name: "阴影颜色", side: "right" },
  { id: "cover-filename", name: "文件名", side: "right" },
  { id: "cover-transparent", name: "背景透明", side: "right" },
  { label: "1:1", name: "比例 1:1", side: "right" },
  { label: "4:3", name: "比例 4:3", side: "right" },
  { label: "16:9", name: "比例 16:9", side: "right" },
  { label: "21:9", name: "比例 21:9", side: "right" },
  { label: "1x", name: "导出缩放 1x", side: "right" },
  { label: "2x", name: "导出缩放 2x", side: "right" },
  { label: "3x", name: "导出缩放 3x", side: "right" },
  { label: "4x", name: "导出缩放 4x", side: "right" },
  { label: "下载 16:9", name: "下载", side: "right" },
];

export const CLAIMS = [
  {
    name: "named-controls",
    about: "every control the page says it must carry is on the page",
    falsification: {
      source: "take one declared name off its control, the way #82 took 清除's class away",
    },
    per: "section",
    read: (ctx) => ctx.read("measure", MEASURE),
    judge: (measured, ctx) => {
      const names = ctx.names.filter((name) => !isCoverDesktopGroup(ctx.page, ctx.shape, name));
      return names.map((name) => {
        const shellName = measured.controls.some(
          (control) => control.nav === true && control.label === name,
        );
        const found = measured.controls.some((control) =>
          shellName
            ? control.nav === true && control.label === name
            : control.nav !== true && control.label.includes(name),
        );
        return { ok: found, line: `  ${found ? "PASS" : "FAIL"}  ${name}` };
      });
    },
  },
  {
    name: "class-carriers",
    about: "every control matching a declared selector carries the hit-area class",
    falsification: {
      source: "take the class off one matching control — one line in the Tool's component (#106)",
    },
    per: "section",

    only: (ctx) => ctx.carriers.length > 0,
    read: (ctx) => ctx.read("carriers", readCarriers(ctx.carriers)),
    judge: (read) =>
      read.map((entry) => {
        if (entry.matched === 0) {
          return {
            ok: false,
            line: `  FAIL  nothing matches ${entry.selector} — a declaration that matches nothing guards nothing`,
          };
        }
        if (entry.missing.length > 0) {
          return {
            ok: false,
            line: `  FAIL  ${entry.missing.length} of ${entry.matched} matching ${entry.selector} do not carry the hit-area class: ${entry.missing.join(", ")}`,
          };
        }
        return {
          ok: true,
          line: `  PASS  every control matching ${entry.selector} carries the hit-area class — ${entry.matched} matched`,
        };
      }),
  },
  {
    name: "no-outgoing-layer",
    about: "every region a page declares renders nothing from the component layer it is leaving",
    falsification: {
      source:
        "put one component of the outgoing layer back inside a declared region — an injected style cannot add a class name, and a class name is what this reads",
    },

    per: "section",

    only: (ctx) => ctx.outgoing.length > 0,
    read: (ctx) => ctx.read("outgoing", readOutgoing(ctx.outgoing)),
    judge: (read) =>
      read.map((entry) => {
        if (entry.matched === 0) {
          return {
            ok: false,
            line: `  FAIL  nothing matches ${entry.selector} — a declaration that matches nothing guards nothing`,
          };
        }
        const ok = entry.count === 0;
        return {
          ok,
          line: `  ${ok ? "PASS" : "FAIL"}  ${entry.selector} renders nothing from the outgoing layer — ${entry.count} class name(s) found${
            ok ? "" : `: ${entry.found.join(", ")}`
          }`,
        };
      }),
  },
  {
    name: "section-isolation",
    about: "nothing another section owns is on the page while a section is open",
    falsification: {
      source: "render one section's named control inside another section's panel",
    },
    per: "section",
    only: (ctx) => ctx.page.sections !== undefined && !isCoverDesktop(ctx.page, ctx.shape),
    read: (ctx) => ctx.read("measure", MEASURE),
    judge: (measured, ctx) => {
      const leaked = ctx.page.sections
        .filter((other) => other.tab !== ctx.section.tab)
        .flatMap((other) => other.controls)
        .filter((name) => measured.controls.some((control) => control.label === name));
      return [
        {
          ok: leaked.length === 0,
          line: `  ${leaked.length === 0 ? "PASS" : "FAIL"}  nothing from the other sections is on the page${
            leaked.length === 0 ? "" : ` — found ${leaked.join(", ")}`
          }`,
        },
      ];
    },
  },
  {
    name: "section-presence",
    about: "the section that is showing is this one, and nothing else is",
    falsification: {
      source:
        "render a second panel's contents — `forceMount` on the incoming layer's `TabsContent` since #117, which is what `keepMounted` was to the outgoing one, and the shape #94 proved red on the gate's panel claim. A style cannot do it, and since the tab row moved it is for a simpler reason than before: the panel that is not picked is not in the DOM at all, so there is no element for a rule to land on (measured 2026-10-01 on the outgoing layer, both 360 and 1024, where a forced display left the count at 0)",
    },
    per: "section",
    only: (ctx) => ctx.presence !== undefined && !isCoverDesktop(ctx.page, ctx.shape),
    read: (ctx) => ctx.read("presence", readPresence(ctx.presence)),
    judge: (read) => {
      const problems = [
        ...read.present
          .filter((entry) => entry.showing === 0)
          .map((entry) => ({
            ok: false,
            line: `  FAIL  ${entry.selector} is not showing — this section's own panel is not the open one`,
          })),
        ...read.absent
          .filter((entry) => entry.showing > 0)
          .map((entry) => ({
            ok: false,
            line: `  FAIL  ${entry.selector} is showing while another section is open (${entry.showing} of ${entry.matched} matched)`,
          })),
      ];
      if (problems.length > 0) return problems;
      const summary = [
        ...read.present.map((entry) => `${entry.selector} showing`),
        ...read.absent.map((entry) => `${entry.selector} hidden`),
      ].join(", ");
      return [{ ok: true, line: `  PASS  this is the section that is showing — ${summary}` }];
    },
  },
  {
    name: "horizontal-overflow",
    about:
      "the page does not scroll sideways, with 块操作 and its submenus open where the page has them",
    falsification: {
      source: "give a row a fixed width wider than the narrowest case — the shape #54's 938px was",
    },
    per: "section",

    read: async (ctx) => {
      const measured = await ctx.read("measure", MEASURE);
      if (ctx.page.block === undefined) return { base: measured.overflow };

      return {
        base: measured.overflow,
        menu: await measureBlockMenus(ctx.client, ctx.page.block),
      };
    },

    judge: (reading) => {
      const results = [];
      if (reading.base > 0) {
        results.push({ line: `  FAIL  horizontal overflow: ${reading.base}px`, ok: false });
      }
      if (reading.menu !== undefined) {
        if (reading.menu.missing !== undefined) {
          results.push({
            line: `  FAIL  the page declares 块操作, and ${reading.menu.missing} did not open for the page-width reading`,
            ok: false,
          });
        } else if (reading.menu.overflow > 0) {
          results.push({
            line: `  FAIL  horizontal overflow with 块操作 and 转换为 open: ${reading.menu.overflow}px`,
            ok: false,
          });
        }
      }
      return results;
    },
  },
  {
    name: "reading-measure",
    about:
      "the canvas's text is set in a measure no wider than the declared 720px, in a card centred in the main area's column",
    falsification: { injection: true },
    per: "page",

    only: (ctx) => ctx.page.reading !== undefined,
    read: (ctx) => ctx.read("reading", READING_MEASURE(ctx.page.reading)),
    judge: (reading, ctx) => {
      if (reading.missing !== undefined) {
        return [
          {
            ok: false,
            line: `  FAIL  the reading measure has no ${reading.missing} to read — the page never drew the canvas this claim is about`,
          },
        ];
      }
      const { card, column, editable, layout } = reading;

      const declared = 720;
      const textInside = editable.width <= declared + 1;
      const cardInside = card.width <= declared + 1;

      const contentBox = Math.abs(editable.width - card.contentWidth) <= 1;

      const expectedWidth = toolWidth(ctx.shape.width, layout);
      const columnWell = near(column.width, expectedWidth, 1);
      const inside =
        card.left >= column.contentLeft - 1 &&
        card.left + card.width <= column.contentLeft + column.contentWidth + 1;

      const gapLeft = card.left - column.contentLeft;
      const gapRight = column.contentLeft + column.contentWidth - card.left - card.width;
      const centred = Math.abs(gapLeft - gapRight) <= 1;
      const problems = [
        textInside ? null : `the text measure is past the declared ${declared}px`,
        cardInside ? null : `the card is past the declared ${declared}px`,
        contentBox ? null : "the editable area is not the card's content box",
        columnWell ? null : `the column is ${column.width}px instead of ${expectedWidth}px`,
        inside ? null : "the card is outside the column's content box",
        centred ? null : "the card is not centred in the column",
      ].filter((problem) => problem !== null);
      const ok = problems.length === 0;
      return [
        {
          ok,
          line: `  ${ok ? "PASS" : "FAIL"}  the canvas's text is set in ${editable.width}px of a ${card.width}px card inside the column's ${column.contentWidth}px content box — card inset ${card.insetLeft}+${card.insetRight}, hairline ${card.hairlineLeft}+${card.hairlineRight}; the declared measure is ${declared} in a ${column.width}px column within the ${layout}px main area with px-4${
            ok ? "" : ` — ${problems.join("; ")}`
          }`,
        },
      ];
    },
  },
  {
    name: "image-measure",
    about: "the picture the document stores is drawn inside the 720px reading measure",
    falsification: { injection: true },
    per: "page",

    only: (ctx) => ctx.page.image !== undefined && ctx.page.reading !== undefined,
    prepare: async (ctx) => {
      ctx.reset();
      await selectImageOnce(ctx.client, ctx.page.image);

      await placeCaretInBody(ctx.client);
    },
    read: (ctx) => ctx.read("imageMeasure", IMAGE_MEASURE(ctx.page)),
    judge: (reading) => {
      if (reading.missing !== undefined) {
        return [
          {
            ok: false,
            line: `  FAIL  the picture's measure has no ${reading.missing} to read — the page never drew the picture this claim is about`,
          },
        ];
      }
      const { card, editable, picture } = reading;

      const declared = 720;
      const drawn = picture.width > 0 && picture.height > 0;
      const withinMeasure = picture.width <= declared + 1;
      const inside = picture.left >= editable.left - 1 && picture.right <= editable.right + 1;
      const problems = [
        drawn ? null : "the picture has no box to read",
        withinMeasure
          ? null
          : `the picture is ${picture.width}px wide, past the declared ${declared}px`,
        inside ? null : "the picture is drawn outside the editable area's measure",
      ].filter((problem) => problem !== null);
      const ok = problems.length === 0;
      return [
        {
          ok,
          line: `  ${ok ? "PASS" : "FAIL"}  the picture is drawn ${picture.width}x${picture.height} inside the editable's ${editable.width}px measure of a ${card.width}px card — picture ${picture.left}..${picture.right}, editable ${editable.left}..${editable.right}; the declared measure is ${declared}${
            ok ? "" : ` — ${problems.join("; ")}`
          }`,
        },
      ];
    },
  },
  {
    name: "hit-areas",

    get about() {
      return `every .touch-target control answers at ${SPAN_RESOLUTION}+ on both axes`;
    },
    falsification: { injection: true },
    per: "section",

    read: async (ctx) => {
      const measured = await ctx.read("measure", MEASURE);
      const extra = {};

      if (ctx.page.files !== undefined) {
        extra.fileMenu = await measureFileMenu(ctx.client, ctx.page.files);
      }
      if (ctx.page.table !== undefined) {
        extra.table = await measureTableControl(ctx.client, ctx.page.table);
      }
      if (ctx.page.slash !== undefined) {
        extra.slash = await measureSlashMenu(ctx.client, ctx.page.slash, ctx.page.row);
      }
      if (ctx.page.upload !== undefined) {
        extra.upload = await measureUploadBlock(ctx.client, ctx.page);
      }

      return Object.keys(extra).length === 0 ? measured : { ...measured, ...extra };
    },
    judge: (measured, ctx) => {
      const lines = measured.controls.map(hitAreaLine);

      if (measured.fileMenu !== undefined) {
        const menu = measured.fileMenu;
        if (menu.missing !== undefined) {
          lines.push({
            ok: false,
            line: `  FAIL  the file menu's four rows could not be read — ${
              menu.missing === "文件" ? "文件 is not on the page" : "文件 did not open it"
            }`,
          });
        } else {
          lines.push(
            ...ctx.page.files.rows.map((name) => {
              const row = menu.controls.find((control) => control.label === name);
              return row === undefined
                ? {
                    ok: false,
                    line: `  FAIL  button "${name}" — no such row in the open file menu`,
                  }
                : hitAreaLine(row);
            }),
          );
        }
      }

      if (measured.table !== undefined) {
        const table = measured.table;
        if (table.missing !== undefined) {
          lines.push({
            ok: false,
            line: `  FAIL  the 表格 control and its menu could not be read — ${table.missing} did not arrive`,
          });
        } else {
          lines.push(hitAreaLine(table.control));
          lines.push(
            ...ctx.page.table.rows.map((name) => {
              const row = table.rows.find((control) => control.label === name);
              return row === undefined
                ? {
                    ok: false,
                    line: `  FAIL  button "${name}" — no such row in the open 表格 menu`,
                  }
                : hitAreaLine(row);
            }),
          );
        }
      }

      if (measured.slash !== undefined) {
        const menu = measured.slash;
        if (menu.missing !== undefined) {
          lines.push({
            ok: false,
            line: `  FAIL  the slash menu's rows could not be read — ${menu.missing} did not arrive`,
          });
        } else if (menu.rows.length === 0) {
          lines.push({
            ok: false,
            line: "  FAIL  the slash menu opened with no row to read, so the reading guarded nothing",
          });
        } else {
          const menuLines = menu.rows.map(hitAreaLine);
          if (menuLines.some((entry) => !entry.ok)) {
            menuLines.push({
              ok: true,
              line: `  NOTE  the slash menu was read at document top ${menu.menuTop} with the page at scroll ${menu.scrollY}; caret ${menu.caret === null ? "none" : `${menu.caret.top},${menu.caret.left}`}, page ${menu.page} against viewport ${menu.viewport}, body overflow ${menu.overflow}`,
            });
          }
          lines.push(...menuLines);
        }
      }

      if (measured.upload !== undefined) {
        const upload = measured.upload;
        if (upload.missing !== undefined) {
          lines.push({
            ok: false,
            line: `  FAIL  the upload block's control could not be read — ${upload.missing} did not arrive`,
          });
        } else {
          const line = hitAreaLine(upload.control);
          lines.push({
            ...line,
            line: `${line.line} — in the block a refused file left behind, which says ${upload.sentence}${
              line.ok
                ? ""
                : ` [button at ${upload.at.left},${upload.at.top} in a ${upload.viewport.width}x${upload.viewport.height} viewport at scroll ${upload.scrollY}; ${upload.blocks} block(s) on the page; the centre answers ${upload.hit}]`
            }`,
          });
        }
      }

      return lines;
    },
  },
  {
    name: "drop-zone-pointer",
    about:
      "the background drop zone is a dashed box for a pointer and only a file button for a finger",
    falsification: { injection: true },
    per: "page",
    only: (ctx) => ctx.page.layout === true,

    prepare: async (ctx) => {
      ctx.reset();
      const section = ctx.page.sections?.find((one) => one.tab === "内容");
      if (section === undefined) return;
      await openSection(ctx.client, ctx.page, section, ctx.shape);
    },
    read: (ctx) => ctx.read("dropzone", DROPZONE),
    judge: (drop) => {
      if (drop.missing === true) {
        return [{ ok: false, line: "  FAIL  the background drop zone is not on the page" }];
      }

      const touch = drop.hoverNone === true;
      const boxGone = drop.borderStyle === "none" && drop.borderWidth === "0px";
      const boxDrawn = drop.borderStyle === "dashed";

      const ok = touch
        ? boxGone && (drop.buttonHeight ?? 0) >= 50
        : boxDrawn && (drop.buttonHeight ?? 0) >= 44;
      return [
        {
          ok,
          line: `  ${ok ? "PASS" : "FAIL"}  ${
            touch
              ? 'the browser reports no hover, and the box is gone, leaving the file button as the whole of "add files"'
              : "with a pointer the drop zone still draws its dashed box"
          } — border ${drop.borderWidth} ${drop.borderStyle}, file button ${drop.buttonHeight}px`,
        },
      ];
    },
  },
  {
    name: "column-order",
    about: "the cover generator's two columns are on the side of the breakpoint its rule names",
    falsification: { injection: true },
    per: "page",
    only: (ctx) => ctx.page.layout === true && ctx.shape.width < TOOL_WIDE_FROM,
    read: (ctx) => ctx.read("layout", LAYOUT),
    judge: (layout, ctx) => {
      if (layout.missing === true) {
        return [
          { line: "  FAIL  the cover generator's two columns are not on the page", ok: false },
        ];
      }
      const ok = ctx.narrow
        ? layout.canvas.top < layout.editor.top &&
          Math.abs(layout.canvas.width - layout.editor.width) <= 1
        : layout.editor.left < layout.canvas.left &&
          Math.abs(layout.canvas.top - layout.editor.top) <= 1;
      return [
        {
          ok,
          line: `  ${ok ? "PASS" : "FAIL"}  ${
            ctx.narrow
              ? "the canvas column comes before the editor's"
              : "the editor and the canvas are side by side"
          } — editor ${layout.editor.width}px at ${layout.editor.left},${layout.editor.top}; canvas ${layout.canvas.width}px at ${layout.canvas.left},${layout.canvas.top}; the page's own direction is ${layout.direction}`,
        },
      ];
    },
  },
  {
    name: "preview-default-ratio",
    about:
      "at the default ratio the preview is capped on a narrow screen and exactly its column on a wide one",
    falsification: { injection: true },
    per: "page",
    only: (ctx) => ctx.page.layout === true && ctx.shape.width < TOOL_WIDE_FROM,

    prepare: async (ctx) => {
      ctx.reset();
      await selectTab(ctx.client, "导出");
      await selectRatio(ctx.client, "16:9");
    },
    read: (ctx) => ctx.read("layout", LAYOUT),

    judge: (layout, ctx) => {
      if (layout.missing === true || layout.preview === null) return [];
      const share = Math.round(PREVIEW_MAX_SHARE * 100);
      const ceiling = Math.round(layout.viewport * PREVIEW_MAX_SHARE);
      const ok = ctx.narrow
        ? layout.preview.height <= ceiling + 1
        : Math.abs(layout.preview.width - layout.canvas.width) <= 1;
      return [
        {
          ok,
          line: `  ${ok ? "PASS" : "FAIL"}  ${
            ctx.narrow
              ? `at the default ratio the preview is no taller than ${share}% of the viewport`
              : "at the default ratio the preview is exactly its column"
          } — pane ${layout.preview.width}x${layout.preview.height}, column ${layout.canvas.width}px, ceiling ${ceiling}px of ${layout.viewport}px`,
        },
      ];
    },
  },
  {
    name: "preview-cap",
    about:
      "on 1:1 the preview is capped on a narrow screen and still fills its column on a wide one",
    falsification: { injection: true },
    per: "page",
    only: (ctx) => ctx.page.layout === true && ctx.shape.width < TOOL_WIDE_FROM,

    prepare: async (ctx) => {
      ctx.reset();
      await selectTab(ctx.client, "导出");
      await selectRatio(ctx.client, "1:1");
    },
    read: (ctx) => ctx.read("layout", LAYOUT),
    judge: (capped, ctx) => {
      if (capped.missing === true || capped.preview === null) {
        return [
          { line: "  FAIL  the cover generator's preview pane is not on the page", ok: false },
        ];
      }
      const share = Math.round(PREVIEW_MAX_SHARE * 100);
      const ceiling = Math.round(capped.viewport * PREVIEW_MAX_SHARE);
      const ok = ctx.narrow
        ? capped.preview.height <= ceiling + 1
        : Math.abs(capped.preview.width - capped.canvas.width) <= 1;
      return [
        {
          ok,
          line: `  ${ok ? "PASS" : "FAIL"}  ${
            ctx.narrow
              ? `on 1:1 the preview is no taller than ${share}% of the viewport`
              : "on 1:1 the preview still fills its column"
          } — pane ${capped.preview.width}x${capped.preview.height}, ceiling ${ceiling}px of ${capped.viewport}px, column ${capped.canvas.width}px`,
        },
      ];
    },
  },
  {
    name: "tab-row-pinned",
    about: "the tab row keeps its place while the page scrolls, and does not sit over the preview",
    falsification: { injection: true },
    per: "page",
    only: (ctx) => ctx.page.layout === true && ctx.shape.width < TOOL_WIDE_FROM,

    prepare: async (ctx) => {
      ctx.reset();
      await selectTab(ctx.client, "内容");
    },
    read: (ctx) => ctx.read("sticky", STICKY),
    judge: (sticky, ctx) => {
      if (sticky.missing === true) {
        return [{ line: "  FAIL  the cover generator's tab row is not on the page", ok: false }];
      }
      const endOk = sticky.end.row.top >= 0 && sticky.end.row.bottom <= sticky.end.viewport;
      const pane = sticky.middle.pane;

      const shouldPin =
        pane !== null &&
        sticky.paneStaticTop !== null &&
        sticky.paneStaticTop - sticky.middle.scrollY <= 18;
      const pinned = !shouldPin || Math.abs(pane.top - 16) <= 2;
      const clears = !ctx.narrow || pane === null || sticky.middle.row.top >= pane.bottom - 1;
      const midOk = !sticky.scrollable || (pinned && clears && sticky.middle.row.top >= 0);
      const ok = endOk && midOk;
      return [
        {
          ok,
          line: `  ${ok ? "PASS" : "FAIL"}  the row keeps its place while the page scrolls — halfway: row ${sticky.middle.row.top}..${sticky.middle.row.bottom}, preview ${
            pane === null ? "none" : `${pane.top}..${pane.bottom}`
          } of a ${sticky.middle.viewport}px viewport at scroll ${sticky.middle.scrollY}${shouldPin ? " (pinned is required here)" : " (too short to reach the pin)"}; at the end: row ${sticky.end.row.top}..${sticky.end.row.bottom}${sticky.scrollable ? "" : " (the page does not scroll)"}`,
        },
      ];
    },
  },
  {
    name: "pinned-action-row",
    about:
      "the Image to PDF result row keeps its place while the page list scrolls, and does not sit over the last row",
    falsification: { injection: true },
    per: "page",

    only: (ctx) => ctx.page.pinned === true && ctx.narrow,
    read: (ctx) => ctx.read("resultRow", RESULT_ROW),
    judge: (read) => {
      if (read.missing === true) {
        return [{ ok: false, line: "  FAIL  the Image to PDF result row is not on the page" }];
      }

      if (!read.scrollable) {
        return [
          {
            ok: false,
            line: `  FAIL  the page does not scroll (${read.reach}px of travel), so the pinned row was not exercised — the list has to be long enough for this reading`,
          },
        ];
      }
      if (read.end.last === null) {
        return [
          {
            ok: false,
            line: "  FAIL  the page list has no row for the result row to stay clear of",
          },
        ];
      }
      const height = read.end.row.bottom - read.end.row.top;

      const flowTopMid = read.flowTop - read.middle.scrollY;
      const shouldPin = flowTopMid + height > read.middle.viewport;
      const pinned = !shouldPin || Math.abs(read.middle.row.bottom - read.middle.viewport) <= 2;
      const inside =
        read.top.row.top >= 0 &&
        read.top.row.bottom <= read.top.viewport &&
        read.middle.row.top >= 0 &&
        read.middle.row.bottom <= read.middle.viewport &&
        read.end.row.top >= 0 &&
        read.end.row.bottom <= read.end.viewport;
      const clears = read.end.row.top >= read.end.last.bottom - 1;
      const ok = pinned && inside && clears;
      return [
        {
          ok,
          line: `  ${ok ? "PASS" : "FAIL"}  the result row stays inside the viewport while the page list scrolls, and does not sit over the last row — halfway: row ${read.middle.row.top}..${read.middle.row.bottom} of a ${read.middle.viewport}px viewport at scroll ${read.middle.scrollY}${shouldPin ? " (pinned is required here)" : " (too short to reach the pin)"}; at the end: row ${read.end.row.top}..${read.end.row.bottom}, last row ends ${read.end.last.bottom}`,
        },
      ];
    },
  },
  {
    name: "pinned-result-row",
    about:
      "below 1280px the Image cropper result row stays at the viewport's bottom whether or not the page scrolls",
    falsification: { injection: true },
    per: "page",

    only: (ctx) => ctx.page.resultRow === true && ctx.shape.width < TOOL_WIDE_FROM,
    read: (ctx) => ctx.read("pinnedResultRow", PINNED_RESULT_ROW),
    judge: (read) => {
      if (read.missing === true) {
        return [{ ok: false, line: "  FAIL  the Image cropper result row is not on the page" }];
      }
      const states = [read.top, read.middle, read.end];
      const inside = states.every(
        (state) => state.row.top >= 0 && state.row.bottom <= state.viewport,
      );
      if (!read.scrollable) {
        const atBottom = states.every((state) => Math.abs(state.row.bottom - state.viewport) <= 2);
        const ok = inside && atBottom;
        const problems = [
          inside ? null : "one of the readings finds the row outside the viewport",
          atBottom ? null : "the row is not on the viewport's bottom edge",
        ].filter((problem) => problem !== null);
        return [
          {
            ok,
            line: `  ${ok ? "PASS" : "FAIL"}  the non-scrolling result row sits on the viewport's bottom — top ${read.top.row.top}..${read.top.row.bottom}, halfway ${read.middle.row.top}..${read.middle.row.bottom}, end ${read.end.row.top}..${read.end.row.bottom} of a ${read.middle.viewport}px viewport (${read.reach}px of travel)${
              ok ? "" : ` — ${problems.join("; ")}`
            }`,
          },
        ];
      }

      const pinned = [read.top, read.middle].every(
        (state) => Math.abs(state.row.bottom - state.viewport) <= 2,
      );
      const ok = inside && pinned;
      const problems = [
        inside ? null : "one of the readings finds the row outside the viewport",
        pinned ? null : "the top or halfway reading is not on the viewport's bottom edge",
      ].filter((problem) => problem !== null);
      return [
        {
          ok,
          line: `  ${ok ? "PASS" : "FAIL"}  the result row stays at the viewport's bottom while the page scrolls — top ${read.top.row.top}..${read.top.row.bottom}, halfway ${read.middle.row.top}..${read.middle.row.bottom}, end ${read.end.row.top}..${read.end.row.bottom} of a ${read.middle.viewport}px viewport at scroll ${read.top.scrollY}/${read.middle.scrollY}/${read.end.scrollY}${
            ok ? "" : ` — ${problems.join("; ")}`
          }`,
        },
      ];
    },
  },
  {
    name: "cropper-geometry",
    about:
      "the Image cropper draws its ratio grid, format row, circular frame, handles and guide lines as declared",
    falsification: { injection: true },
    per: "page",
    only: (ctx) => ctx.page.cropperGeometry === true,
    read: (ctx) => measureCropperGeometry(ctx.client),
    judge: (reading) => {
      if (reading.missing !== undefined) {
        return [
          {
            ok: false,
            line: `  FAIL  the Image cropper's geometry has no ${reading.missing} to read — the page never drew the surface this claim is about`,
          },
        ];
      }

      const { formats, frame, handles, lines, maskRadii, outlineRadii, ratios } = reading;
      const results = [];

      const ratioProblems = [];
      if (ratios.length !== 8) {
        ratioProblems.push(`it drew ${ratios.length} ratio choices instead of 8`);
      } else {
        for (let row = 0; row < 4; row += 1) {
          const left = ratios[row * 2];
          const right = ratios[row * 2 + 1];
          if (!near(left.top, right.top, 1)) {
            ratioProblems.push(`row ${row + 1}'s pair is not side by side`);
          }
          if (right.left <= left.left) {
            ratioProblems.push(`row ${row + 1}'s second item is not to the right of the first`);
          }
          if (!near(left.left, ratios[0].left, 1) || !near(right.left, ratios[1].left, 1)) {
            ratioProblems.push(`row ${row + 1} does not align with the two columns`);
          }
          if (row > 0 && left.top <= ratios[(row - 1) * 2].top + 10) {
            ratioProblems.push(`row ${row + 1} is not below row ${row}`);
          }
        }
      }
      results.push({
        ok: ratioProblems.length === 0,
        line: `  ${ratioProblems.length === 0 ? "PASS" : "FAIL"}  the eight ratio choices form two columns of four rows — ${ratios.map((box) => `${Math.round(box.left)},${Math.round(box.top)}`).join(" ")}${ratioProblems.length === 0 ? "" : ` — ${ratioProblems.join("; ")}`}`,
      });

      const formatProblems = [];
      if (formats.length !== 3) {
        formatProblems.push(`it drew ${formats.length} format choices instead of 3`);
      } else {
        const widths = formats.map((box) => box.width);
        const spread = Math.max(...widths) - Math.min(...widths);
        if (spread > 1) formatProblems.push(`their widths span ${spread.toFixed(2)}px`);
      }
      results.push({
        ok: formatProblems.length === 0,
        line: `  ${formatProblems.length === 0 ? "PASS" : "FAIL"}  the three format choices are equal in width — ${formats.map((box) => `${Math.round(box.width)}px`).join(", ")}${formatProblems.length === 0 ? "" : ` — ${formatProblems.join("; ")}`}`,
      });

      const circleProblems = [];
      if (!near(frame.width, frame.height, 2)) {
        circleProblems.push(
          `the frame is ${frame.width.toFixed(1)}×${frame.height.toFixed(1)} instead of square`,
        );
      }
      for (const [label, radii] of [
        ["outline", outlineRadii],
        ["mask", maskRadii],
      ]) {
        for (const radius of radii) {
          const circular = radius === "50%" || near(parseFloat(radius), frame.width / 2, 1);
          if (!circular) {
            circleProblems.push(`${label} radius ${radius} is not the circle's half-width`);
          }
        }
      }
      results.push({
        ok: circleProblems.length === 0,
        line: `  ${circleProblems.length === 0 ? "PASS" : "FAIL"}  the circle frame is square with circular outline and mask radii — frame ${frame.width.toFixed(1)}×${frame.height.toFixed(1)}, outline ${outlineRadii.join("/")}, mask ${maskRadii.join("/")}${circleProblems.length === 0 ? "" : ` — ${circleProblems.join("; ")}`}`,
      });

      const expectedHandles = [
        ["nw", 0, 0],
        ["n", 0.5, 0],
        ["ne", 1, 0],
        ["e", 1, 0.5],
        ["se", 1, 1],
        ["s", 0.5, 1],
        ["sw", 0, 1],
        ["w", 0, 0.5],
      ];
      const handleProblems = [];
      if (handles.length !== expectedHandles.length) {
        handleProblems.push(
          `it drew ${handles.length} handles instead of ${expectedHandles.length}`,
        );
      }
      const handleOffsets = [];
      for (const [name, fx, fy] of expectedHandles) {
        const handle = handles.find((candidate) => candidate.handle === name);
        if (handle === undefined) {
          handleProblems.push(`${name} is missing`);
          continue;
        }
        const dx = handle.x - (frame.left + fx * frame.width);
        const dy = handle.y - (frame.top + fy * frame.height);
        handleOffsets.push(`${name} ${dx.toFixed(1)},${dy.toFixed(1)}`);
        if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
          handleProblems.push(`${name} is ${dx.toFixed(1)},${dy.toFixed(1)} off its square bound`);
        }
      }
      results.push({
        ok: handleProblems.length === 0,
        line: `  ${handleProblems.length === 0 ? "PASS" : "FAIL"}  the eight handles sit on the square frame's edges — ${handleOffsets.join(" ")}${handleProblems.length === 0 ? "" : ` — ${handleProblems.join("; ")}`}`,
      });

      const guideProblems = [];
      const vertical = lines.filter((box) => box.width <= 2 && box.height > 2);
      const horizontal = lines.filter((box) => box.height <= 2 && box.width > 2);
      if (lines.length !== 4 || vertical.length !== 2 || horizontal.length !== 2) {
        guideProblems.push(
          `it drew ${lines.length} lines (${vertical.length} vertical, ${horizontal.length} horizontal) instead of 2 + 2`,
        );
      }
      if (vertical.length === 2) {
        const centres = vertical.map((box) => box.x);
        if (!near(Math.min(...centres), frame.left + frame.width / 3, 2)) {
          guideProblems.push("the first vertical hairline is not at one third");
        }
        if (!near(Math.max(...centres), frame.left + (frame.width * 2) / 3, 2)) {
          guideProblems.push("the second vertical hairline is not at two thirds");
        }
        for (const box of vertical) {
          if (!near(box.height, frame.height, 2)) {
            guideProblems.push("a vertical hairline does not span the frame");
          }
        }
      }
      if (horizontal.length === 2) {
        const centres = horizontal.map((box) => box.y);
        if (!near(Math.min(...centres), frame.top + frame.height / 3, 2)) {
          guideProblems.push("the first horizontal hairline is not at one third");
        }
        if (!near(Math.max(...centres), frame.top + (frame.height * 2) / 3, 2)) {
          guideProblems.push("the second horizontal hairline is not at two thirds");
        }
        for (const box of horizontal) {
          if (!near(box.width, frame.width, 2)) {
            guideProblems.push("a horizontal hairline does not span the frame");
          }
        }
      }
      results.push({
        ok: guideProblems.length === 0,
        line: `  ${guideProblems.length === 0 ? "PASS" : "FAIL"}  the four guide hairlines sit at the thirds and span the frame — ${lines.length} line(s), vertical ${vertical.length}, horizontal ${horizontal.length}${guideProblems.length === 0 ? "" : ` — ${guideProblems.join("; ")}`}`,
      });

      return results;
    },
  },
  {
    name: "media-workbench",
    about:
      "both media Tools draw the shared three-column workbench under the compact Masthead, with equal fixed rails, a flexible centre holding its fitted media in proportion, and no page or rail scrollbar",
    falsification: { injection: true },
    per: "page",
    only: (ctx) => ctx.page.mediaWorkbench !== undefined && ctx.shape.width >= TOOL_WIDE_FROM,
    read: (ctx) => workbenchReading(ctx),
    judge: (reading, ctx) => {
      const descriptor = ctx.page.mediaWorkbench;
      const results = judgeWorkbench(reading, "workbench", (label, state) => {
        const lines = [];
        const problems = [];
        for (const [name, box] of [
          ["workbench", state.workbench],
          ["left", state.left],
          ["centre", state.centre],
          ["right", state.right],
        ]) {
          if (box.width <= 0 || box.height <= 0) problems.push(`${name} has no box`);
          if (
            box.left < -1 ||
            box.top < -1 ||
            box.right > state.viewport.width + 1 ||
            box.bottom > state.viewport.height + 1
          ) {
            problems.push(`${name} leaves the viewport`);
          }
        }
        if (
          state.labels.left !== "左侧工具栏" ||
          state.labels.centre !== "工作区" ||
          state.labels.right !== "右侧工具栏"
        ) {
          problems.push(`the three regions are named ${JSON.stringify(state.labels)}`);
        }
        if (state.workbench.display !== "flex" || state.workbench.flexDirection !== "row") {
          problems.push(
            `the workbench is ${state.workbench.display}/${state.workbench.flexDirection}`,
          );
        }
        if (state.left.right > state.centre.left + 1 || state.centre.right > state.right.left + 1) {
          problems.push("the three columns overlap or are out of order");
        }
        if (!near(state.left.width, descriptor.railWidth, 1)) {
          problems.push(`the left rail is ${state.left.width}px, not ${descriptor.railWidth}px`);
        }
        if (!near(state.right.width, descriptor.railWidth, 1)) {
          problems.push(`the right rail is ${state.right.width}px, not ${descriptor.railWidth}px`);
        }
        if (!near(state.left.width, state.right.width, 1)) {
          problems.push(`the rails are ${state.left.width}px and ${state.right.width}px`);
        }
        const gap = Number.parseFloat(state.workbench.columnGap);
        const expectedCentre =
          state.workbench.width - state.left.width - state.right.width - 2 * gap;
        if (!Number.isFinite(gap) || gap < 0 || !near(state.centre.width, expectedCentre, 1)) {
          problems.push(
            `the centre is ${state.centre.width}px instead of the remaining ${expectedCentre}px`,
          );
        }
        lines.push({
          ok: problems.length === 0,
          line: `  ${problems.length === 0 ? "PASS" : "FAIL"}  ${label}: workbench ${state.workbench.width}px, left ${state.left.width}px, centre ${state.centre.width}px, right ${state.right.width}px, gap ${state.workbench.columnGap}; labels ${JSON.stringify(state.labels)}${problems.length === 0 ? "" : ` — ${problems.join("; ")}`}`,
        });

        const scrollProblems = [];
        if (state.page.overflowX > 0) {
          scrollProblems.push(`the page overflows sideways by ${state.page.overflowX}px`);
        }
        if (state.page.overflowY > 0) {
          scrollProblems.push(
            `the page is ${state.page.scrollHeight}px tall in a ${state.page.clientHeight}px viewport`,
          );
        }
        for (const [name, box] of [
          ["left", state.left],
          ["right", state.right],
        ]) {
          if (box.scrollWidth > box.clientWidth + 1) {
            scrollProblems.push(
              `the ${name} rail scrolls sideways by ${box.scrollWidth - box.clientWidth}px`,
            );
          }
          if (box.scrollHeight > box.clientHeight + 1) {
            scrollProblems.push(
              `the ${name} rail scrolls vertically by ${box.scrollHeight - box.clientHeight}px`,
            );
          }
        }
        lines.push({
          ok: scrollProblems.length === 0,
          line: `  ${scrollProblems.length === 0 ? "PASS" : "FAIL"}  ${label}: page ${state.page.clientWidth}×${state.page.clientHeight} holds ${state.page.scrollWidth}×${state.page.scrollHeight}; left ${state.left.clientWidth}×${state.left.clientHeight} holds ${state.left.scrollWidth}×${state.left.scrollHeight}; right ${state.right.clientWidth}×${state.right.clientHeight} holds ${state.right.scrollWidth}×${state.right.scrollHeight}${scrollProblems.length === 0 ? "" : ` — ${scrollProblems.join("; ")}`}`,
        });

        if (descriptor.kind !== "cropper-empty") {
          const fitProblems = [];
          const { fit, media, mediaAspect: aspect } = state;
          if (fit === null) fitProblems.push("there is no fit box");
          if (media === null) fitProblems.push("there is no media box");
          if (fit !== null && media !== null) {
            const contentWidth = fit.width - fit.padLeft - fit.padRight;
            const contentHeight = fit.height - fit.padTop - fit.padBottom;
            if (
              media.left < fit.left + fit.padLeft - 1 ||
              media.top < fit.top + fit.padTop - 1 ||
              media.right > fit.right - fit.padRight + 1 ||
              media.bottom > fit.bottom - fit.padBottom + 1
            ) {
              fitProblems.push("the media is outside the fit box");
            }
            if (
              media.left < state.centre.left - 1 ||
              media.top < state.centre.top - 1 ||
              media.right > state.centre.right + 1 ||
              media.bottom > state.centre.bottom + 1
            ) {
              fitProblems.push("the media is outside the centre");
            }
            if (!(Number.isFinite(aspect) && aspect > 0)) {
              fitProblems.push(`the media has no aspect (${state.mediaComputedAspect})`);
            } else {
              const expectedWidth = Math.min(contentWidth, contentHeight * aspect);
              const expectedHeight = expectedWidth / aspect;
              if (!near(media.width, expectedWidth, 2)) {
                fitProblems.push(
                  `the media is ${media.width}px wide instead of the fitted ${expectedWidth.toFixed(2)}px`,
                );
              }
              if (!near(media.height, expectedHeight, 2)) {
                fitProblems.push(
                  `the media is ${media.height}px high instead of ${expectedHeight.toFixed(2)}px`,
                );
              }
            }
          }
          lines.push({
            ok: fitProblems.length === 0,
            line: `  ${fitProblems.length === 0 ? "PASS" : "FAIL"}  ${label}: ${descriptor.kind} fit ${fit === null ? "none" : `${fit.width}×${fit.height}`}, media ${media === null ? "none" : `${media.width}×${media.height}`}, aspect ${state.mediaAspect}${fitProblems.length === 0 ? "" : ` — ${fitProblems.join("; ")}`}`,
          });
        }
        return lines;
      });
      return results;
    },
  },
  {
    name: "cover-workbench",
    about:
      "from 1280px the Cover generator shows 内容 in the left toolbar and 样式 and 导出 in the right, with every declared routine control present once, visible and inside its rail, and no tabs",
    falsification: { injection: true },
    per: "page",
    only: (ctx) => isCoverDesktop(ctx.page, ctx.shape),
    read: (ctx) => workbenchReading(ctx),
    judge: (reading) =>
      judgeWorkbench(reading, "Cover generator workbench", (label, state) => {
        const problems = [];
        if (state.tabs.count !== 0 || state.tabs.tabs || state.tabs.row) {
          problems.push(
            `tabs are still present (${state.tabs.count} tab(s), tabs ${state.tabs.tabs}, row ${state.tabs.row})`,
          );
        }
        for (const [slotName, side, heading] of [
          ["cover-panel-content", "left", "内容"],
          ["cover-panel-style", "right", "样式"],
          ["cover-panel-export", "right", "导出"],
        ]) {
          const panel = state.slots[slotName];
          if (panel === undefined) {
            problems.push(`${slotName} is missing`);
            continue;
          }
          if (state.slotCounts[slotName] !== 1) {
            problems.push(`${slotName} is drawn ${state.slotCounts[slotName]} times`);
          }
          if (!panel.visible) problems.push(`${slotName} is not visible`);
          if (panel.in !== side)
            problems.push(`${slotName} is in ${panel.in}, not the ${side} rail`);
          if (!boxWithin(panel, state[side])) {
            problems.push(`${slotName} leaves the ${side} rail`);
          }
          if (!state.headings[side].includes(heading)) {
            problems.push(`${heading} is not heading the ${side} rail`);
          }
        }
        const routine = state.controls.filter(
          (control) => control.in === "left" || control.in === "right",
        );
        if (routine.length === 0) problems.push("the toolbars show no routine control");
        const invisible = routine
          .filter((control) => !control.visible)
          .map((control) => control.label || control.id || "(unnamed)");
        if (invisible.length > 0) {
          problems.push(
            `${invisible.length} routine control(s) are not visible: ${invisible.slice(0, 8).join(", ")}`,
          );
        }
        const outside = routine
          .filter((control) => !boxWithin(control, state[control.in]))
          .map((control) => control.label || control.id || "(unnamed)");
        if (outside.length > 0) {
          problems.push(
            `${outside.length} routine control(s) leave their rail: ${outside.slice(0, 8).join(", ")}`,
          );
        }
        for (const entry of COVER_ROUTINE_CONTROLS) {
          const matches = state.controls.filter((control) =>
            entry.id === undefined ? control.label === entry.label : control.id === entry.id,
          );
          if (matches.length !== 1) {
            problems.push(`${entry.name} is drawn ${matches.length} times, not once`);
            continue;
          }
          const control = matches[0];
          if (!control.visible) problems.push(`${entry.name} is not visible`);
          if (control.in !== entry.side) {
            problems.push(`${entry.name} is in ${control.in}, not the ${entry.side} rail`);
          }
          if (!boxWithin(control, state[entry.side])) {
            problems.push(`${entry.name} leaves the ${entry.side} rail`);
          }
        }
        const inCentre = state.controls.filter((control) => control.in === "centre");
        if (inCentre.length > 0) {
          problems.push(`${inCentre.length} control(s) sit in the centre`);
        }
        return [
          {
            ok: problems.length === 0,
            line: `  ${problems.length === 0 ? "PASS" : "FAIL"}  ${label}: tabs ${state.tabs.count}, panels content/style/export ${state.slotCounts["cover-panel-content"]}/${state.slotCounts["cover-panel-style"]}/${state.slotCounts["cover-panel-export"]}, routine controls ${routine.length} (${state.iconOptions} icon option(s) excluded), inventory ${COVER_ROUTINE_CONTROLS.length}, headings ${JSON.stringify(state.headings)}${problems.length === 0 ? "" : ` — ${problems.join("; ")}`}`,
          },
        ];
      }),
  },
  {
    name: "cropper-workbench",
    about:
      "the Image cropper's desktop workbench puts the file row, message, 常用比例, 旋转与翻转 and 三分线 on the left, 圆形头像, 导出 and result feedback on the right, and the stage with its 裁切框 readout in the centre",
    falsification: { injection: true },
    per: "page",
    only: (ctx) => ctx.page.mediaWorkbench?.kind === "cropper" && ctx.shape.width >= TOOL_WIDE_FROM,
    read: (ctx) => workbenchReading(ctx),
    judge: (reading) =>
      judgeWorkbench(reading, "Image cropper workbench", (label, state) => {
        const problems = [];
        for (const [index, group] of CROPPER_SETTINGS_GROUPS.entries()) {
          const side = index < 3 ? "left" : "right";
          const groupBox = state.cropperGroups[group.key];
          if (groupBox === null || groupBox === undefined) {
            problems.push(`${group.label} is missing`);
            continue;
          }
          if (groupBox.count !== 1) {
            problems.push(`${group.label} is drawn ${groupBox.count} times`);
          }
          if (!groupBox.visible) problems.push(`${group.label} is not visible`);
          if (groupBox.in !== side) {
            problems.push(`${group.label} is in ${groupBox.in}, not the ${side} rail`);
          }
          if (!boxWithin(groupBox, state[side])) {
            problems.push(`${group.label} leaves the ${side} rail`);
          }
        }
        for (const [slotName, side] of [
          ["cropper-file-row", "left"],
          ["cropper-message", "left"],
          ["cropper-result", "right"],
          ["cropper-stage", "centre"],
          ["cropper-stage-fit", "centre"],
          ["cropper-stage-view", "centre"],
          ["cropper-crop-readout", "centre"],
        ]) {
          const slot = state.slots[slotName];
          if (slot === undefined) {
            problems.push(`${slotName} is missing`);
            continue;
          }
          if (state.slotCounts[slotName] !== 1) {
            problems.push(`${slotName} is drawn ${state.slotCounts[slotName]} times`);
          }
          if (!slot.visible) problems.push(`${slotName} is not visible`);
          if (slot.in !== side) problems.push(`${slotName} is in ${slot.in}, not the ${side}`);
          if (!boxWithin(slot, state[side])) {
            problems.push(`${slotName} leaves the ${side}`);
          }
        }
        const result = state.slots["cropper-result"];
        if (
          result !== undefined &&
          (result.top < -1 ||
            result.left < -1 ||
            result.right > state.viewport.width + 1 ||
            result.bottom > state.viewport.height + 1)
        ) {
          problems.push("the result feedback is outside the viewport");
        }
        const readout = state.cropReadout;
        if (readout === null || !/^裁切框 \d+ × \d+ 像素$/.test(readout.text)) {
          problems.push(`the centre readout says ${JSON.stringify(readout?.text ?? null)}`);
        }
        const groups = CROPPER_SETTINGS_GROUPS.map(({ key, label: name }) => {
          const box = state.cropperGroups[key];
          return box === undefined || box === null
            ? `${name} missing`
            : `${name} ${box.in} ${box.left}..${box.right}`;
        }).join(", ");
        return [
          {
            ok: problems.length === 0,
            line: `  ${problems.length === 0 ? "PASS" : "FAIL"}  ${label}: ${groups}; result right ${state.slots["cropper-result"]?.left ?? "?"}..${state.slots["cropper-result"]?.right ?? "?"}, readout ${JSON.stringify(readout?.text ?? null)}${problems.length === 0 ? "" : ` — ${problems.join("; ")}`}`,
          },
        ];
      }),
  },
  {
    name: "cropper-empty-workbench",
    about:
      "with no picture the Image cropper keeps the three-column skeleton, shows its upload empty state in the centre, and leaves the side controls visible but disabled",
    falsification: { injection: true },
    per: "page",
    only: (ctx) =>
      ctx.page.mediaWorkbench?.kind === "cropper-empty" && ctx.shape.width >= TOOL_WIDE_FROM,
    read: (ctx) => workbenchReading(ctx),
    judge: (reading) =>
      judgeWorkbench(reading, "empty Image cropper workbench", (label, state) => {
        const problems = [];
        const empty = state.empty;
        if (empty === null) {
          problems.push("the centre shows no empty state");
        } else {
          if (!empty.visible) problems.push("the empty state is not visible");
          if (empty.in !== "centre") problems.push(`the empty state is in ${empty.in}`);
          if (!boxWithin(empty, state.centre)) problems.push("the empty state leaves the centre");
        }
        const pick = state.emptyPick;
        if (pick === null) {
          problems.push("the centre has no 选择图片 button");
        } else {
          if (!pick.visible) problems.push("the 选择图片 button is not visible");
          if (pick.disabled) problems.push("the 选择图片 button is disabled");
          if (!pick.label.includes("选择图片")) {
            problems.push(`the empty state button is named ${JSON.stringify(pick.label)}`);
          }
          if (!boxWithin(pick, state.centre))
            problems.push("the 选择图片 button leaves the centre");
        }
        if (
          state.slots["cropper-stage"] !== undefined ||
          state.slots["cropper-picture"] !== undefined
        ) {
          problems.push("a stage or picture is drawn in the empty state");
        }
        const counts = {};
        for (const side of ["left", "right"]) {
          const rail = state[side];
          const sideControls = state.controls.filter((control) => control.in === side);
          counts[side] = sideControls.length;
          if (sideControls.length === 0) problems.push(`the ${side} rail has no control`);
          if (rail.width <= 0 || rail.height <= 0) problems.push(`the ${side} rail has no box`);
          const enabled = sideControls
            .filter((control) => !control.disabled)
            .map((control) => control.label || control.id || "(unnamed)");
          if (enabled.length > 0) {
            problems.push(
              `${enabled.length} ${side} control(s) are enabled: ${enabled.slice(0, 8).join(", ")}`,
            );
          }
          const invisible = sideControls
            .filter((control) => !control.visible)
            .map((control) => control.label || control.id || "(unnamed)");
          if (invisible.length > 0) {
            problems.push(
              `${invisible.length} ${side} control(s) are not visible: ${invisible.slice(0, 8).join(", ")}`,
            );
          }
          const outside = sideControls
            .filter((control) => !boxWithin(control, rail))
            .map((control) => control.label || control.id || "(unnamed)");
          if (outside.length > 0) {
            problems.push(
              `${outside.length} ${side} control(s) leave their rail: ${outside.slice(0, 8).join(", ")}`,
            );
          }
        }
        return [
          {
            ok: problems.length === 0,
            line: `  ${problems.length === 0 ? "PASS" : "FAIL"}  ${label}: empty ${empty === null ? "missing" : `${empty.left}..${empty.right} in ${empty.in}`}, pick ${JSON.stringify(pick?.label ?? null)} ${pick === null ? "missing" : `${pick.width}×${pick.height}${pick.disabled ? " disabled" : " enabled"}`}, side controls left/right ${counts.left}/${counts.right}${problems.length === 0 ? "" : ` — ${problems.join("; ")}`}`,
          },
        ];
      }),
  },
  {
    name: "cropper-load-stable",
    about:
      "at 1280px and up, loading a picture into the empty Image cropper keeps the workbench skeleton, its rails and its controls at the same geometry",
    falsification: { injection: true },
    per: "page",
    only: (ctx) =>
      ctx.page.mediaWorkbench?.kind === "cropper-empty" && ctx.shape.width >= TOOL_WIDE_FROM,
    read: (ctx) => measureCropperSkeletonLoad(ctx.client),
    judge: (reading) => {
      if (reading.missing !== undefined) {
        return [
          {
            ok: false,
            line: `  FAIL  the empty-to-loaded skeleton reading has no ${reading.missing} to read — the page never reached both states`,
          },
        ];
      }
      const { after, before } = reading;
      const problems = [];
      if (before.empty === null) problems.push("the empty state is missing before the file");
      if (before.stage !== null) problems.push("a stage is drawn before the file");
      if (after.empty !== null) problems.push("the empty state is still drawn after the file");
      if (after.stage === null) problems.push("no stage is drawn after the file");
      const contentDependent = new Set(["cropper-export", "cropper-result"]);
      const shifts = [];
      for (const [name, earlier] of Object.entries(before.slots)) {
        const later = after.slots[name];
        if (earlier === null || later === null) {
          problems.push(`${name} is missing ${earlier === null ? "before" : "after"} the file`);
          continue;
        }
        const moved = ["left", "top", "width"].filter((key) => !near(later[key], earlier[key], 1));
        if (!contentDependent.has(name) && !near(later.height, earlier.height, 1)) {
          moved.push("height");
        }
        if (moved.length > 0) {
          problems.push(
            `${name} moves on ${moved.join(", ")}: ${moved.map((key) => `${earlier[key]}→${later[key]}`).join(", ")}`,
          );
        }
        shifts.push(`${name} ${Math.round(earlier.top)}→${Math.round(later.top)}`);
      }
      const ok = problems.length === 0;
      return [
        {
          ok,
          line: `  ${ok ? "PASS" : "FAIL"}  loading a picture keeps the empty skeleton fixed — ${shifts.join(", ")}${ok ? "" : ` — ${problems.join("; ")}`}`,
        },
      ];
    },
  },
  {
    name: "cover-icon-results",
    about:
      "the Cover generator's icon result list is the one internal scroller — a wheel still scrolls it while its scrollbar is hidden and the page stays at rest",
    falsification: { injection: true },
    per: "page",
    only: (ctx) => isCoverDesktop(ctx.page, ctx.shape),
    read: (ctx) => measureIconResults(ctx.client),
    judge: (reading) =>
      judgeWorkbench(reading, "Cover generator icon results", (label, state) => {
        const problems = [];
        if (state.scrollbarWidth !== "none") {
          problems.push(`scrollbar-width is ${state.scrollbarWidth}`);
        }
        if (state.overflowY !== "auto" && state.overflowY !== "scroll") {
          problems.push(`overflow-y is ${state.overflowY}`);
        }
        if (state.scrollHeight <= state.clientHeight) {
          problems.push(
            `the list is ${state.clientHeight}px tall with ${state.scrollHeight}px of content and cannot scroll`,
          );
        }
        if (!state.scrolled) problems.push("a wheel over the list did not scroll it");
        if (state.pageScrollY !== 0) {
          problems.push(`the page moved to scrollY ${state.pageScrollY}`);
        }
        return [
          {
            ok: problems.length === 0,
            line: `  ${problems.length === 0 ? "PASS" : "FAIL"}  ${label}: scrollbar-width ${state.scrollbarWidth}, overflow-y ${state.overflowY}, client ${state.clientWidth}×${state.clientHeight}, scroll ${state.scrollWidth}×${state.scrollHeight}, after wheel scrollTop ${state.scrollTop}, page scrollY ${state.pageScrollY}${problems.length === 0 ? "" : ` — ${problems.join("; ")}`}`,
          },
        ];
      }),
  },
  {
    name: "selection-toolbar-clearance",
    about:
      "the toolbar that follows a selection sits outside the selected words, below the pinned row, and inside the viewport",

    falsification: { injection: true },
    per: "page",
    only: (ctx) => ctx.page.selection !== undefined,
    prepare: async (ctx) => {
      ctx.reset();
      await selectTextOnce(ctx.client, ctx.page.selection);
      await waitForElement(ctx.client, ctx.page.selection.toolbar);
    },
    read: (ctx) => ctx.read("selection", SELECTION_CLEARANCE(ctx.page.selection)),
    judge: (reading) => {
      if (reading.missing !== undefined) {
        return [
          {
            ok: false,
            line: `  FAIL  the selection toolbar's claim has no ${reading.missing} to read — the page never put the toolbar in front of a selection`,
          },
        ];
      }
      const { bar, row, viewport, words } = reading;
      const above = bar.bottom <= words.top;
      const below = bar.top >= words.bottom;
      const inside = bar.left >= 0 && bar.right <= viewport.width && bar.height > 0;

      const belowRow = bar.top >= row.bottom;
      const ok = (above || below) && inside && belowRow;

      const barControls = reading.barControls ?? [];
      const edges = barControls.map((control) => `${control.label} ${control.right}`).join(", ");
      const past = barControls
        .filter((control) => control.right > bar.right)
        .map((control) => `${control.label} ${control.right}`);
      return [
        {
          ok,
          line: `  ${ok ? "PASS" : "FAIL"}  the row is ${
            above ? "above" : below ? "below" : "across"
          } the selected words, ${belowRow ? "below" : "inside"} the pinned row (row ends ${row.bottom}), and ${
            inside ? "inside" : "outside"
          } the viewport — bar ${bar.top}..${bar.bottom} x ${bar.left}..${bar.right}, words ${words.top}..${words.bottom}, viewport ${viewport.width}x${viewport.height}; bar controls ${edges || "none"}; past the bar's right edge ${bar.right}: ${past.length === 0 ? "none" : past.join(", ")}`,
        },
      ];
    },
  },
  {
    name: "convert-menu-box",
    about:
      "the 转换为 menu in the selection row is drawn with height, inside the viewport, never taller than its twelve rows, and shorter than them when the window has less room",

    falsification: { injection: true },
    per: "page",
    only: (ctx) => ctx.page.convertMenu !== undefined,
    read: (ctx) => measureConvertMenu(ctx.client, ctx.page.convertMenu),
    judge: (reading) => {
      if (reading.missing !== undefined) {
        return [
          {
            ok: false,
            line: `  FAIL  the 转换为 menu's box could not be read — ${reading.missing} did not arrive`,
          },
        ];
      }
      const { box, viewport } = reading;

      const drawn = box.height > 0;
      const inside =
        box.left >= 0 &&
        box.top >= 0 &&
        box.right <= viewport.width + 1 &&
        box.bottom <= viewport.height + 1;
      const noTallerThanItsRows = box.height <= CONVERT_MENU_NATURAL + 1;
      const roomBelow = viewport.height - box.top;
      const shrunkToTheRoom =
        roomBelow >= CONVERT_MENU_NATURAL || box.height < CONVERT_MENU_NATURAL;
      const problems = [
        drawn ? null : "the menu was drawn with no height",
        inside
          ? null
          : `its box ${box.left}..${box.right} x ${box.top}..${box.bottom} is outside the ${viewport.width}x${viewport.height} viewport`,
        noTallerThanItsRows
          ? null
          : `its ${box.height}px is taller than its own ${CONVERT_MENU_ROWS} rows (${CONVERT_MENU_NATURAL}px)`,
        shrunkToTheRoom
          ? null
          : `the window leaves ${roomBelow}px below its top, less than its ${CONVERT_MENU_NATURAL}px of rows, but its ${box.height}px is not shorter than them`,
      ].filter((problem) => problem !== null);
      const ok = problems.length === 0;

      return [
        {
          ok,
          line: `  ${ok ? "PASS" : "FAIL"}  the 转换为 menu is ${box.height}px tall from ${box.top} to ${box.bottom} in a ${viewport.height}px viewport (${roomBelow}px below its top), inside it horizontally (${box.left}..${box.right} of ${viewport.width}), against its ${CONVERT_MENU_NATURAL}px of ${CONVERT_MENU_ROWS} rows${
            ok ? "" : ` — ${problems.join("; ")}`
          }`,
        },
      ];
    },
  },
  {
    name: "image-panel-clearance",
    about:
      "the panel an image gets sits outside the picture it edits, below the pinned row, and inside the viewport",

    falsification: { injection: true },
    per: "page",
    only: (ctx) => ctx.page.image !== undefined,
    prepare: async (ctx) => {
      ctx.reset();
      await selectImageOnce(ctx.client, ctx.page.image);
    },
    read: (ctx) => ctx.read("imagePanel", IMAGE_PANEL(ctx.page.image)),
    judge: (reading) => {
      if (reading.missing !== undefined) {
        return [
          {
            ok: false,
            line: `  FAIL  the image panel's claim has no ${reading.missing} to read — the page never put the panel in front of a selected picture`,
          },
        ];
      }
      const { panel, picture, row, viewport } = reading;
      const above = panel.bottom <= picture.top;
      const below = panel.top >= picture.bottom;
      const inside =
        panel.left >= 0 &&
        panel.top >= 0 &&
        panel.right <= viewport.width &&
        panel.bottom <= viewport.height &&
        panel.height > 0;
      const belowRow = panel.top >= row.bottom;
      const ok = (above || below) && inside && belowRow;
      return [
        {
          ok,
          line: `  ${ok ? "PASS" : "FAIL"}  the panel is ${above ? "above" : below ? "below" : "across"} the picture, ${
            belowRow ? "below" : "inside"
          } the pinned row (row ends ${row.bottom}), and ${
            inside ? "inside" : "outside"
          } the viewport — panel ${panel.top}..${panel.bottom} x ${panel.left}..${panel.right}, picture ${picture.top}..${picture.bottom}, viewport ${viewport.width}x${viewport.height}`,
        },
      ];
    },
  },
  {
    name: "block-handle-clearance",
    about:
      "在上方插入 and 块手柄 sit beside the block they name, clear of that block's text, below the pinned row, and inside the viewport",

    falsification: { injection: true },
    per: "page",
    only: (ctx) => ctx.page.block !== undefined,
    prepare: async (ctx) => {
      ctx.reset();
      await waitForElement(ctx.client, ctx.page.block.handle);
      await waitForElement(ctx.client, ctx.page.block.plus);

      await caretInFirstBlock(ctx.client, ctx.page.block);

      await ctx.client.evaluate("window.scrollTo(0, 0)");
      await new Promise((resolve) => setTimeout(resolve, 300));
    },
    read: (ctx) => ctx.read("blockHandle", BLOCK_HANDLE(ctx.page.block)),
    judge: (reading) => {
      if (reading.missing !== undefined) {
        return [
          {
            ok: false,
            line: `  FAIL  the block rail's claim has no ${reading.missing} to read — the page never drew the rail beside a block`,
          },
        ];
      }
      const { block, handle, plus, row, viewport } = reading;
      const boxes = [
        { box: plus, name: "在上方插入" },
        { box: handle, name: "块手柄" },
      ];
      const clear = boxes.every(({ box }) => box.right <= block.left || box.left >= block.right);
      const inside = boxes.every(
        ({ box }) =>
          box.left >= 0 &&
          box.top >= 0 &&
          box.right <= viewport.width &&
          box.bottom <= viewport.height &&
          box.width > 0 &&
          box.height > 0,
      );

      const belowRow = boxes.every(({ box }) => box.top >= row.bottom);
      const ok = clear && inside && belowRow;
      return [
        {
          ok,
          line: `  ${ok ? "PASS" : "FAIL"}  the rail is ${clear ? "clear of" : "across"} the block it names, ${
            belowRow ? "below" : "partly inside"
          } the pinned row (row ends ${row.bottom}), and ${
            inside ? "inside" : "outside"
          } the viewport — 在上方插入 ${plus.top}..${plus.bottom} x ${plus.left}..${plus.right}, 块手柄 ${handle.top}..${handle.bottom} x ${handle.left}..${handle.right}, block ${block.top}..${block.bottom} x ${block.left}..${block.right}, viewport ${viewport.width}x${viewport.height}`,
        },
      ];
    },
  },
  {
    name: "block-submenus",
    about:
      "块操作's two submenus open into the card's own second column, and every row of both answers at the control floor",
    falsification: { injection: true },
    per: "page",

    only: (ctx) => ctx.page.block?.alignMenu !== undefined,
    read: (ctx) => measureBlockMenus(ctx.client, ctx.page.block),
    judge: (reading) => {
      if (reading.missing !== undefined) {
        return [
          {
            ok: false,
            line: `  FAIL  the block menu's submenus have no ${reading.missing} to read — the page never opened the menus this claim is about`,
          },
        ];
      }

      const surfaces = [
        { key: "align", name: "对齐" },
        { key: "convert", name: "转换为" },
      ];
      const floors = [];
      const boxes = [];
      const problems = [];
      const columnProblems = [];
      let shortest = null;

      for (const surface of surfaces) {
        const menu = reading.submenus?.[surface.key];
        if (menu === undefined || menu.missing !== undefined) {
          problems.push(`${surface.name} did not open`);
          continue;
        }
        if (menu.rows.length === 0) {
          problems.push(`${surface.name} drew no rows`);
          continue;
        }

        const short = menu.rows.filter((row) => row.x < SPAN_RESOLUTION || row.y < SPAN_RESOLUTION);
        if (short.length > 0) {
          problems.push(
            `${surface.name}'s ${short.map((row) => `${row.label} ${row.x}×${row.y}`).join(", ")} under the floor`,
          );
        }
        const floor = Math.min(...menu.rows.map((row) => Math.min(row.x, row.y)));
        shortest = shortest === null ? floor : Math.min(shortest, floor);
        floors.push(`${surface.name} ${menu.rows.length} row(s)`);
        boxes.push({ column: menu.column, name: surface.name, root: menu.root });
      }

      const convert = boxes.find((entry) => entry.name === "转换为");
      const align = boxes.find((entry) => entry.name === "对齐");
      const alignColumn = align?.column ?? null;
      const convertColumn = convert?.column ?? null;
      const alignRootRight = align?.root?.right ?? null;
      const convertRootRight = convert?.root?.right ?? null;
      let geometry = "";

      if (alignColumn === null || convertColumn === null || alignRootRight === null) {
        columnProblems.push("a submenu's column or its root menu was not read");
      } else {
        if (Math.abs(convertColumn.width - alignColumn.width) > 1) {
          columnProblems.push(
            `对齐's column is ${alignColumn.width}px and 转换为's is ${convertColumn.width}px`,
          );
        }
        if (alignColumn.left < alignRootRight - 1) {
          columnProblems.push(`对齐's column starts at ${alignColumn.left}, inside 块操作`);
        }
        if (convertRootRight === null) {
          columnProblems.push("转换为's column has no root menu to compare against");
        } else if (
          Math.abs(convertColumn.left - convertRootRight - (alignColumn.left - alignRootRight)) > 1
        ) {
          columnProblems.push("对齐's column is not at 转换为's offset from 块操作");
        }
        geometry = `对齐 ${alignColumn.width}px at ${alignColumn.left} and 转换为 ${convertColumn.width}px at ${convertColumn.left}, each ${alignColumn.left - alignRootRight}px past 块操作's ${alignRootRight}px right edge`;
      }

      const ok = problems.length === 0;
      const columnsOk = columnProblems.length === 0;

      return [
        {
          ok,
          line: `  ${ok ? "PASS" : "FAIL"}  every row of both submenus answers at ${SPAN_RESOLUTION}+ — ${floors.join("; ")}, the shortest ${shortest}×${shortest}${ok ? "" : ` — ${problems.join("; ")}`}`,
        },
        {
          ok: columnsOk,
          line: `  ${columnsOk ? "PASS" : "FAIL"}  the two submenus are one column — ${geometry}${columnsOk ? "" : ` — ${columnProblems.join("; ")}`}`,
        },
      ];
    },
  },
  {
    name: "pinned-toolbar-row",
    about:
      "the row above the canvas keeps the viewport's top while the page scrolls, does not narrow the words' measure, keeps the caret's line below it, holds its two wider states inside its own box, and is centred over the canvas without outgrowing the column",
    falsification: { injection: true },
    per: "page",
    only: (ctx) => ctx.page.row !== undefined && ctx.page.reading !== undefined,

    prepare: async (ctx) => {
      ctx.reset();
      await typeLongDocument(ctx.client);
    },
    read: async (ctx) => {
      const states = JSON.parse(await ctx.client.evaluate(PINNED_ROW(ctx.page)));
      if (states.missing !== undefined) return states;

      const box = JSON.parse(await ctx.client.evaluate(ROW_BOX(ctx.page)));

      await ctx.client.send("Input.insertText", { text: "X" });

      let previous = -1;
      for (let attempt = 0; attempt < 20; attempt++) {
        const scrollY = await ctx.client.evaluate("Math.round(window.scrollY)");
        if (scrollY === previous) break;
        previous = scrollY;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }

      const caret = JSON.parse(await ctx.client.evaluate(CARET_LINE(ctx.page)));
      const fit = await measureRowFit(ctx.client, ctx.page);
      const cleanup = await clearRichTextDocument(ctx.client);

      return { ...states, box, caret, cleanup, fit };
    },
    judge: (reading) => {
      if (reading.missing !== undefined) {
        return [
          {
            ok: false,
            line: `  FAIL  the pinned row's claim has no ${reading.missing} to read — the page never drew the row this claim is about`,
          },
        ];
      }
      if (reading.caret?.missing !== undefined) {
        return [
          {
            ok: false,
            line: `  FAIL  the pinned row's claim has no ${reading.caret.missing} to read — typing into the long document did not leave a caret the browser had scrolled to`,
          },
        ];
      }

      const { bottom, caret, middle, padding, scrollHeight, top, viewport } = reading;
      const middlePinned = middle.scrollY > 0 && Math.abs(middle.row.top) <= 1;
      const bottomPinned = bottom.scrollY > 0 && Math.abs(bottom.row.top) <= 1;
      const measured =
        Math.abs(top.editable.width - middle.editable.width) <= 1 &&
        Math.abs(top.editable.width - bottom.editable.width) <= 1;
      const caretPinned = Math.abs(caret.row.top) <= 1 && caret.scrollY > 0;
      const caretBelow = caret.caret.top >= caret.row.bottom - 1;
      const scrolls = scrollHeight > viewport.height + 100;

      const problems = [
        scrolls
          ? null
          : `the page does not scroll (${scrollHeight}px in a ${viewport.height}px viewport)`,
        bottom.scrollY > top.scrollY ? null : "the page did not move between the top and the end",
        middlePinned
          ? null
          : `the row is at ${middle.row.top} halfway down (scroll ${middle.scrollY})`,
        bottomPinned
          ? null
          : `the row is at ${bottom.row.top} at the end (scroll ${bottom.scrollY})`,
        measured
          ? null
          : `the words' measure changed with the scroll: ${top.editable.width} → ${middle.editable.width} → ${bottom.editable.width}`,
        caretPinned ? null : `the caret was read with the row at ${caret.row.top}`,
        caretBelow
          ? null
          : `the caret's line starts at ${caret.caret.top}, above the row's bottom ${caret.row.bottom}`,
      ].filter((problem) => problem !== null);

      const ok = problems.length === 0;
      const box = judgeRowBox(reading.box);
      const fit = judgeRowFit(reading.fit);

      return [
        {
          ok,
          line: `  ${ok ? "PASS" : "FAIL"}  the row keeps the viewport's top while the page scrolls, the words keep their ${top.editable.width}px measure, and the caret's line stays below it — row ${top.row.top} at scroll ${top.scrollY}, ${middle.row.top} at ${middle.scrollY}, ${bottom.row.top} at ${bottom.scrollY}; caret ${caret.caret.top}..${caret.caret.bottom} under row bottom ${caret.row.bottom} at scroll ${caret.scrollY}, scroll-padding ${padding}px${
            ok ? "" : ` — ${problems.join("; ")}`
          }`,
        },
        box,
        fit,
      ];
    },
  },
  {
    name: "slash-menu-box",
    about:
      "the slash menu's box sits below the pinned row and inside the viewport, within the cap the surface that places it passes",
    falsification: { injection: true },
    per: "page",

    only: (ctx) => ctx.page.slash !== undefined,
    read: async (ctx) => {
      const reading = await measureSlashMenu(ctx.client, ctx.page.slash, ctx.page.row);
      await clearRichTextDocument(ctx.client);
      await ctx.client.evaluate("window.scrollTo(0, 0)");
      return reading;
    },
    judge: (reading) => {
      if (reading.missing !== undefined) {
        return [
          {
            ok: false,
            line: `  FAIL  the slash menu's box could not be read — ${reading.missing} did not arrive`,
          },
        ];
      }
      if (reading.box === undefined || reading.band === null) {
        return [
          {
            ok: false,
            line: "  FAIL  the slash menu's box could not be read — the menu or the pinned row it is measured against never arrived",
          },
        ];
      }

      const { band, box, viewport } = reading;
      const cap = Math.min(SLASH_MENU_CAP, viewport - SLASH_MENU_VIEWPORT_GUARD);
      const drawn = box.height > 0;
      const belowBand = box.top >= band - 1;
      const insideViewport = box.bottom <= viewport + 1;
      const withinCap = box.height <= cap + 1;
      const problems = [
        drawn ? null : "the menu was drawn with no height",
        belowBand ? null : `its top at ${box.top} is above the pinned row's bottom at ${band}`,
        insideViewport ? null : `its bottom at ${box.bottom} is past the ${viewport}px viewport`,
        withinCap ? null : `its ${box.height}px is past the ${cap}px cap`,
      ].filter((problem) => problem !== null);
      const ok = problems.length === 0;

      return [
        {
          ok,
          line: `  ${ok ? "PASS" : "FAIL"}  the slash menu is ${box.height}px tall from ${box.top} to ${box.bottom} in a ${viewport}px viewport, under the pinned row's ${band}px bottom; the cap is min(${SLASH_MENU_CAP}, ${viewport} - ${SLASH_MENU_VIEWPORT_GUARD}) = ${cap}${
            ok ? "" : ` — ${problems.join("; ")}`
          }`,
        },
      ];
    },
  },
  {
    name: "format-row",
    about:
      "the Image Converter's five format cards sit in one row in their declared order, and the 转换 button stays inside the first 1024×900 screen",
    falsification: { injection: true },
    per: "page",

    only: (ctx) =>
      ctx.page.formatRow === true && ctx.shape.width === 1024 && ctx.shape.height === 900,
    read: (ctx) => ctx.read("formatRow", FORMAT_ROW),
    judge: (reading, ctx) => {
      if (reading.missing !== undefined) {
        return [
          {
            ok: false,
            line: `  FAIL  the format row's claim has no ${reading.missing} to read — the page never drew the row this claim is about`,
          },
        ];
      }

      const { button, cards, viewport } = reading;
      const top = cards[0].top;
      const tops = cards.map((card) => card.top);
      const spread = Math.max(...tops) - Math.min(...tops);
      const sharedTop = spread <= 1;
      const lefts = cards.map((card) => card.left);
      const increasing = lefts.every((left, index) => index === 0 || left > lefts[index - 1]);
      const declared = cards.map((card) => ctx.names.indexOf(card.label));
      const declaredOrder = declared.every(
        (position, index) => position >= 0 && (index === 0 || position > declared[index - 1]),
      );
      const inside = button.bottom <= viewport + 1;

      const problems = [
        cards.length === FORMAT_CARD_COUNT
          ? null
          : `the page drew ${cards.length} format cards instead of ${FORMAT_CARD_COUNT}`,
        sharedTop ? null : `their top edges span ${spread}px instead of sharing one`,
        increasing ? null : "their left edges are not strictly increasing",
        declaredOrder ? null : "their labels are not in the declared format order",
        inside
          ? null
          : `the 转换 button's bottom at ${button.bottom} is past the ${viewport}px viewport`,
      ].filter((problem) => problem !== null);
      const ok = problems.length === 0;
      const order = cards.map((card) => `${card.label} at ${card.left}`).join(", ");

      return [
        {
          ok,
          line: `  ${ok ? "PASS" : "FAIL"}  the format cards sit on one row at top ${top} (spread ${spread}px), left to right ${order}; 转换 ends at ${button.bottom} of the ${viewport}px viewport${
            ok ? "" : ` — ${problems.join("; ")}`
          }`,
        },
      ];
    },
  },
  {
    name: "publication-shell",
    about: "Masthead, Sections, editorial columns and usable Tool width",
    falsification: { injection: true },
    per: "page",
    read: (ctx) =>
      ctx.read(
        "publication",
        `(()=>{
const rect = el=>el?.getBoundingClientRect() ?? null;
const slot = name=>rect(document.querySelector('[data-slot="'+name+'"]'));
const all = selector=>Array.from(document.querySelectorAll(selector),rect);
const root=document.documentElement;
const active=document.querySelector('nav [aria-current]');
return JSON.stringify({
width:root.clientWidth,scroll:root.scrollWidth,header:slot('site-header'),nav:slot('site-nav'),brand:rect(document.querySelector('.nameplate')),language:slot('language-toggle'),theme:slot('theme-toggle'),main:slot('site-main'),tool:slot('tool-page'),links:all('[data-slot=site-nav-link]'),active:active && getComputedStyle(active).textDecorationLine,frontDisplay:document.querySelector('[data-slot=front-page]') && getComputedStyle(document.querySelector('[data-slot=front-page]')).display,cards:all('[data-slot=tool-card]'),lead:rect(document.querySelector('.lead')),covers:all('[data-slot=tool-card-cover]')
});
})()`,
      ),
    judge: (reading, ctx) => {
      const {
        width,
        scroll,
        header,
        nav,
        brand,
        language,
        theme,
        main,
        tool,
        links,
        active,
        cards,
        frontDisplay,
        lead,
        covers,
      } = reading;
      const fits = (box) =>
        box && box.width > 0 && box.height > 0 && box.left >= -1 && box.right <= width + 1;
      const checks = [
        [
          scroll <= width + 1 && fits(main) && near(main.width, width, 1),
          "no horizontal overflow (" + scroll + "/" + width + ")",
        ],
        [
          fits(header) &&
            fits(brand) &&
            fits(language) &&
            fits(theme) &&
            language.right <= theme.left + 1 &&
            fits(nav) &&
            brand.bottom <= nav.top + 1 &&
            language.bottom <= nav.top + 1 &&
            theme.bottom <= nav.top + 1 &&
            near(main.top, header.bottom, 1),
          "Masthead and language and theme controls above Sections",
        ],
        [
          links.length === 6 &&
            links.every((link) => fits(link) && link.width >= 44 && link.height >= 44) &&
            links.every(separate) &&
            new Set(links.map((link) => Math.round(link.top))).size === (ctx.narrow ? 2 : 1),
          "six distinct Section links in " + (ctx.narrow ? 2 : 1) + " row(s)",
        ],
        [
          ctx.page.name === "front" || ctx.page.name === "not-found"
            ? active === null
            : active === "underline",
          "active Section underline",
        ],
        [
          cards.every(fits) &&
            cards.every(separate) &&
            covers.every(fits) &&
            covers.length === cards.length,
          "illustrated entries within columns",
        ],
      ];
      if (ctx.page.name === "front") {
        checks.push([
          frontDisplay === "grid" &&
            cards.length === 5 &&
            fits(lead) &&
            (ctx.shape.width < 1024
              ? cards.slice(1).every((box) => box.top >= lead.bottom - 1)
              : cards.some((box) => box.left >= lead.right - 1)),
          "one lead and four supporting entries",
        ]);
      }
      if (ctx.page.path.startsWith("/tools/")) {
        checks.push([
          fits(tool) &&
            near(tool.width, toolWidth(ctx.shape.width, width), 1) &&
            header.height <= (ctx.narrow ? 190 : 110),
          "compact Masthead and Tool width",
        ]);
      }
      return checks.map(([ok, message]) => ({
        ok: Boolean(ok),
        line: "  " + (ok ? "PASS" : "FAIL") + "  " + message,
      }));
    },
  },
];

export const FALSIFY = [
  {
    case: { height: 667, width: 375 },
    claim: "preview-cap",
    note: "the cap, which only a short viewport makes bind",
    property: "--cover-preview-max-height",
    selector: ".cover-preview-pane",
    value: "100dvh",
  },
  {
    case: { height: 900, width: 360 },
    claim: "hit-areas",
    note: "a tab that stops being drawn at all — the floor is a reading off the page, and a control with no box has none",

    property: "display",
    selector: '[data-slot="cover-tab"]',
    value: "none",
  },
  {
    case: { height: 667, width: 375 },
    claim: "tab-row-pinned",
    note: "the row's stickiness",
    property: "position",
    selector: '[data-slot="cover-tab-row"]',
    value: "static",
  },
  {
    case: { height: 900, width: 390 },
    claim: "pinned-action-row",
    note: "the result row's stickiness: a static row scrolls with the page instead of staying at the bottom, so the halfway reading catches it below the viewport",
    page: "image-to-pdf",
    property: "position",
    selector: '[data-slot="pdf-result"]',
    value: "static",
  },
  {
    case: { height: 900, width: 390 },
    claim: "pinned-result-row",
    note: "the narrow Image cropper result row's stickiness: a static row scrolls with the page instead of staying at the bottom, so the top and halfway readings catch it below the viewport while the page itself is long enough to scroll",
    page: "image-cropper",
    property: "position",
    selector: '[data-slot="cropper-result"]',
    value: "static",
  },
  {
    case: { height: 900, width: 1024 },
    claim: "pinned-result-row",
    note: "the narrow non-scrolling empty page's result row: its auto top margin is what places it at the viewport's bottom, so removing that margin leaves it in flow after the message line and off the viewport's bottom edge",
    page: "image-cropper-empty",
    property: "margin-top",
    selector: '[data-slot="cropper-result"]',
    value: "0",
  },
  {
    case: { height: 900, width: 1440 },
    claim: "cropper-geometry",
    note: "the ratio group's two-column grid: collapsing the grid to one column stacks the eight ratio choices one per row, so the ratio geometry line goes red while the other four lines stay green",
    page: "image-cropper",
    property: "grid-template-columns",
    selector: '[data-slot="cropper-ratios"] [role="radiogroup"]',
    value: "1fr",
  },
  {
    case: { height: 900, width: 1280 },
    claim: "media-workbench",
    note: "the shared rails' declared width: narrowing the left rail to 200px leaves the right rail at its own width, so the equal-fixed-rails and remaining-centre lines go red while the page and scrollbar readings stay green",
    property: "width",
    selector: '[data-slot="media-workbench-left"]',
    value: "200px",
  },
  {
    case: { height: 900, width: 1280 },
    claim: "media-workbench",
    note: "the flexible centre: flex: 0 0 400px pins the centre instead of letting it take the space the two rails leave, so the centre-width line goes red",
    page: "image-cropper",
    property: "flex",
    selector: '[data-slot="media-workbench-centre"]',
    value: "0 0 400px",
  },
  {
    case: { height: 900, width: 1280 },
    claim: "media-workbench",
    note: "the left rail's vertical scrollbar: forcing its height to 200px makes its content overflow inside its own box, so the rail's scrollHeight line goes red",
    property: "height",
    selector: '[data-slot="media-workbench-left"]',
    value: "200px",
  },
  {
    case: { height: 900, width: 1280 },
    claim: "media-workbench",
    note: "the page's vertical scrollbar: a 1200px-tall workbench makes the document taller than the 900px viewport, so the page overflow line goes red",
    property: "min-height",
    selector: '[data-slot="media-workbench"]',
    value: "1200px",
  },
  {
    case: { height: 900, width: 1280 },
    claim: "media-workbench",
    note: "the Cover preview's fit: forcing the pane to 150% of its wrapper pushes it out of the fit box and the centre, so the fitted-media line goes red",
    property: "width",
    selector: '[data-slot="cover-preview-pane"]',
    value: "150%",
  },
  {
    case: { height: 900, width: 1440 },
    claim: "media-workbench",
    note: "the Cover preview's aspect: the pane's inline aspect is overridden to 1 / 1, so its height no longer follows the composition's 16:9 and the fitted-media line goes red",
    property: "aspect-ratio",
    selector: '[data-slot="cover-preview-pane"]',
    value: "1 / 1 !important",
  },
  {
    case: { height: 900, width: 1280 },
    claim: "media-workbench",
    note: "the Image cropper stage's fit: capping the stage view at 200px leaves it shorter than the fitted width its centre offers, so the fitted-media line goes red",
    page: "image-cropper",
    property: "max-width",
    selector: '[data-slot="cropper-stage-view"]',
    value: "200px !important",
  },
  {
    case: { height: 900, width: 1440 },
    claim: "media-workbench",
    note: "the Image cropper stage's aspect: its inline aspect is overridden to 1 / 1, so its height no longer matches the fitted picture aspect and the fitted-media line goes red",
    page: "image-cropper",
    property: "aspect-ratio",
    selector: '[data-slot="cropper-stage-view"]',
    value: "1 / 1 !important",
  },
  {
    case: { height: 900, width: 1280 },
    claim: "media-workbench",
    note: "a fixed width prevents the centre from filling available space",
    property: "flex",
    selector: '[data-slot="media-workbench-centre"]',
    value: "0 0 400px",
  },
  {
    case: { height: 900, width: 1440 },
    claim: "media-workbench",
    note: "a narrow cropper settings rail",
    page: "image-cropper",
    property: "width",
    selector: '[data-slot="media-workbench-right"]',
    value: "200px",
  },
  {
    case: { height: 900, width: 1280 },
    claim: "cover-workbench",
    note: "all three Cover groups visible: display: none on 导出 hides that panel and every control inside it, so the panel/routine-visibility line goes red",
    property: "display",
    selector: '[data-slot="cover-panel-export"]',
    value: "none",
  },
  {
    case: { height: 900, width: 1280 },
    claim: "cover-workbench",
    note: "the right toolbar allocation: a negative left margin moves 样式 out of the right rail and outside its box, so the allocation/containment line goes red",
    property: "margin-left",
    selector: '[data-slot="cover-panel-style"]',
    value: "-400px",
  },
  {
    case: { height: 900, width: 1440 },
    claim: "cover-workbench",
    note: "a routine Cover control: display: none on the 字体大小 slider leaves one declared routine control with no visible box, so the routine-visibility line goes red",
    property: "display",
    selector: "#cover-font-size",
    value: "none",
  },
  {
    case: { height: 900, width: 1280 },
    claim: "cover-workbench",
    note: "a missing declared routine control: display: none on 左侧文字 leaves the complete inventory with a control that is present but has no visible box inside the left rail, so the inventory line goes red",
    property: "display",
    selector: "#cover-left-text",
    value: "none",
  },
  {
    case: { height: 900, width: 1280 },
    claim: "cropper-workbench",
    note: "the Image cropper left allocation: a negative left margin moves 常用比例 out of the left toolbar and outside its box, so the group allocation line goes red",
    page: "image-cropper",
    property: "margin-left",
    selector: '[data-slot="cropper-ratios"]',
    value: "-400px",
  },
  {
    case: { height: 900, width: 1280 },
    claim: "cropper-workbench",
    note: "the centre crop readout: display: none removes the 裁切框 width × height sentence from the centre, so the readout line goes red",
    page: "image-cropper",
    property: "display",
    selector: '[data-slot="cropper-crop-readout"]',
    value: "none",
  },
  {
    case: { height: 900, width: 1440 },
    claim: "cropper-workbench",
    note: "the right-toolbar result feedback: a negative left margin moves the result block out of the right rail and outside the viewport, so the result line goes red",
    page: "image-cropper",
    property: "margin-left",
    selector: '[data-slot="cropper-result"]',
    value: "-400px",
  },
  {
    case: { height: 900, width: 1440 },
    claim: "cropper-workbench",
    note: "the right-toolbar 圆形头像 group: display: none removes that group's box from the right rail, so the five-group line goes red",
    page: "image-cropper",
    property: "display",
    selector: '[data-slot="cropper-circle"]',
    value: "none",
  },
  {
    case: { height: 900, width: 1280 },
    claim: "cropper-workbench",
    note: "a hidden result row",
    page: "image-cropper",
    property: "display",
    selector: '[data-slot="cropper-result"]',
    value: "none",
  },
  {
    case: { height: 900, width: 1280 },
    claim: "cropper-empty-workbench",
    note: "the empty state's disabled side controls: display: none on the left toolbar's controls leaves the left rail with controls that have no visible box, so the skeleton/visibility line goes red",
    page: "image-cropper-empty",
    property: "display",
    selector: '[data-slot="media-workbench-left"] .touch-target',
    value: "none",
  },
  {
    case: { height: 900, width: 1440 },
    claim: "cropper-empty-workbench",
    note: "the centre upload state: display: none on the 选择图片 button removes the empty state's only enabled action, so the pick line goes red",
    page: "image-cropper-empty",
    property: "display",
    selector: '[data-slot="cropper-empty"] button',
    value: "none",
  },
  {
    case: { height: 900, width: 1440 },
    claim: "cropper-empty-workbench",
    note: "the empty-state skeleton: display: none on the right toolbar removes the right side of the three-column skeleton, so the right-rail line goes red",
    page: "image-cropper-empty",
    property: "display",
    selector: '[data-slot="media-workbench-right"]',
    value: "none",
  },
  {
    case: { height: 900, width: 1280 },
    claim: "cropper-load-stable",
    note: "the empty skeleton's reserved file-row slot: removing its min-height collapses the empty slot while the loaded file row keeps its content height, so the message and controls move down when the picture arrives and the stable-geometry line goes red",
    page: "image-cropper-empty",
    property: "min-height",
    selector: '[data-slot="cropper-file-row"]',
    value: "0",
  },
  {
    case: { height: 900, width: 1280 },
    claim: "cover-icon-results",
    note: "the icon list's hidden scrollbar: an unlayered scrollbar-width: auto makes the computed value auto instead of none, so the scrollbar line goes red",
    property: "scrollbar-width",
    selector: '[data-slot="cover-icon-results"]',
    value: "auto",
  },
  {
    case: { height: 900, width: 1440 },
    claim: "cover-icon-results",
    note: "the icon list stays scrollable: overflow-y: hidden stops the wheel from moving the list, so the wheel/scroll line goes red while its computed scrollbar-width is still none",
    property: "overflow-y",
    selector: '[data-slot="cover-icon-results"]',
    value: "hidden",
  },
  {
    case: { height: 900, width: 1280 },
    claim: "cover-icon-results",
    note: "a visible scrollbar",
    property: "scrollbar-width",
    selector: '[data-slot="cover-icon-results"]',
    value: "auto",
  },
  {
    case: { height: 900, width: 1280 },
    claim: "hit-areas",
    note: "hidden icon controls",
    property: "display",
    selector: '[data-slot="cover-icon-results"] .touch-target',
    value: "none",
  },
  {
    case: { height: 900, width: 1440 },
    claim: "hit-areas",
    note: "a hidden circular crop control",
    page: "image-cropper",
    property: "display",
    selector: "#cropper-circle-avatar",
    value: "none",
  },
  {
    case: { height: 900, width: 390 },
    claim: "hit-areas",
    note: "the menu rows behind the page's own surfaces, which exist only while a surface is open — and this reading opens them, so an unlayered rule lands on the rows while they are there. Each row is 44px tall and its overlay is 44px, and the rows sit against each other with no hairline between them: at 40px the row above a neighbour loses its lower reach to that neighbour's overlay and measures 35 instead of 43, while the rows with room stay at 43 — the walk is what moved, not the box. The file menu's four rows are the entry's subject since #238 row 3, and the 表格 control's seven rows are the same injection's second subject since #250 (the `table` hook reaches the in-table state and opens the menu itself). Both of those menus are the registry's since #261 and #262, whose content carries its own slot, so the selector names both slots — an injection that only knew the popover's would land on nothing and report the rows as guarded when nothing was touching them",
    page: "rich-text-editor",
    property: "height",
    selector:
      '[data-slot="popover-content"] .touch-target, [data-slot="dropdown-menu-content"] .touch-target',
    value: "40px",
  },
  {
    case: { height: 900, width: 390 },
    claim: "hit-areas",
    note: "the slash menu's rows (#251): the hook types the trigger and opens the menu itself, so an unlayered rule lands on the rows while they are open. Taking a row's height from 44 to 40 leaves every row of the menu below the floor — a 40px box holds 39 interior sample points — so the slash menu's lines go red while the page's own controls stay green. Before #251 the rows behind `/` were the one moved surface no reading reached, which is why the claim gained this hook rather than a second one",
    page: "rich-text-editor",
    property: "height",
    selector: '[role="menu"][aria-label="插入内容"] [role="menuitem"]',
    value: "40px",
  },
  {
    case: { height: 900, width: 390 },
    claim: "hit-areas",
    note: "the upload block's control (#270 user story 31): the block exists only after a file is chosen, and the hook reaches the refused state with a text file, so an unlayered rule lands on the button while it is there. The button's box and its overlay are both taken to 30px — a rule on the box alone would prove nothing, because `.touch-target`'s overlay would keep answering at 44 — so the walk reads 31 and the block's line goes red while the page's own controls stay green",
    page: "rich-text-editor",
    property: "height",
    selector:
      '[data-slot="rich-text-canvas"] .touch-target, [data-slot="rich-text-canvas"] .touch-target::after',
    value: "30px",
  },
  {
    case: { height: 900, width: 1024 },
    claim: "image-measure",
    note: "the picture's own box against the 720px measure (#270): `min-width` is what makes it stick, because the node's `max-w-full` would clamp a plain `width: 900px` back into the editable. At 1024 the editable is 678px, so a 900px picture is past the declared measure and past the editable's right edge, and only this claim's line moves",
    page: "rich-text-editor",
    property: "min-width",
    selector: '[data-slot="rich-text-canvas"] img',
    value: "900px !important",
  },
  {
    case: { height: 667, width: 375 },
    claim: "slash-menu-box",
    note: "the menu's cap (#258): 375×667 is the case where a 726px menu cannot fit, so `max-height: none` leaves the menu its full height — its bottom lands past the 667px viewport and its height past the 352px cap. The injection cannot reach the rows' own boxes, so `hit-areas` stays green and only this claim moves, which is the half the cap-reading exists for",
    page: "rich-text-editor",
    property: "max-height",
    selector: '[role="menu"][aria-label="插入内容"]',
    value: "none",
  },
  {
    case: { height: 667, width: 375 },
    claim: "convert-menu-box",
    note: "the selection row's 转换为 menu cap (#286): 375×667 is the case where the twelve 44px rows cannot fit below the menu's own top, so `max-height: none` on the list's own element leaves it at its natural 528px. The predicate's second half is what that reddens: a window with less room than the rows ask for must show a menu shorter than them, and the uncapped list is not shorter — its bottom also lands past the 667px viewport. Both halves are the script's numbers (12 rows × 44px), not the page's `max-height`, so removing the cap cannot pass. The injection is the list's own role=menu element, so no other claim's subject is touched: the rows stay 44px, and only this reading moves",
    page: "rich-text-editor",
    property: "max-height",
    selector: '[role="menu"][aria-label="转换为"]',
    value: "none",
  },
  {
    case: { height: 900, width: 1280 },
    claim: "reading-measure",
    note: "the canvas card's 720px ceiling: at 1280 the column now fills the main area and its content box is wider than 900px, so a 900px card still fits and stays centred while the text measure grows to 858 — the declared number is the half this reads",
    page: "rich-text-editor",
    property: "max-width",
    selector: '[data-slot="rich-text-canvas"]',
    value: "900px",
  },
  {
    case: { height: 900, width: 1280 },
    claim: "reading-measure",
    note: "the column's fill of the main area: a 700px shell at 1280 still fits the shrunken 720px card and keeps it centred, so the only thing that moves is the column itself — the half a canvas-only injection cannot prove",
    page: "rich-text-editor",
    property: "max-width",
    selector: '[data-slot="tool-page"]',
    value: "700px",
  },
  {
    case: { height: 900, width: 1440 },
    claim: "reading-measure",
    note: "the column's fill at the widest case (#395): restoring the old 960px cap on the Tool page wrapper leaves the column 960px inside the wider main area while the 720px card still fits and stays centred, so only the column-width clause goes red",
    page: "rich-text-editor",
    property: "max-width",
    selector: '[data-slot="tool-page"]',
    value: "960px",
  },
  {
    case: { height: 900, width: 1280 },
    claim: "reading-measure",
    note: "the editable area's own width against the card's content box: 90% of the content box is still inside the card and still centred, so the only line that moves is `the editable area is not the card's content box` — the predicate that had never been seen red",
    page: "rich-text-editor",
    property: "width",
    selector: '[aria-label="文档内容"]',
    value: "90%",
  },
  {
    case: { height: 900, width: 1280 },
    claim: "reading-measure",
    note: "the card's centring: with its left margin set to 0 the card sits on the column's left edge, still inside the column and still 720px wide, so only `the card is not centred in the column` moves — the second predicate that had never been seen red",
    page: "rich-text-editor",
    property: "margin-left",
    selector: '[data-slot="rich-text-canvas"]',
    value: "0",
  },
  {
    case: { height: 900, width: 1280 },
    claim: "reading-measure",
    note: "the card's inside-ness: a 300px shift right keeps the card's width, its content box and its column untouched, but takes the card's right edge past the column's content box — `the card is outside the column's content box` moves, and so does the centre (a card that fits and is off its column cannot be centred), which is why this predicate is proved by the line rather than alone",
    page: "rich-text-editor",
    property: "transform",
    selector: '[data-slot="rich-text-canvas"]',
    value: "translateX(300px)",
  },
  {
    case: { height: 900, width: 1024 },
    claim: "block-submenus",
    note: "the second submenu's column (#249): 对齐's column is narrowed from 160px to 120px, so its rows follow and still answer at 44px, the column still starts where 转换为's does — only the line that says the two submenus are one column moves, which is the half that would catch a menu drawn in a column of its own",
    page: "rich-text-editor",
    property: "width",
    selector: 'div:has(> [role="menu"][aria-label="对齐"])',
    value: "120px",
  },
  {
    case: { height: 667, width: 375 },
    claim: "drop-zone-pointer",
    note: "the touch half of the rule, which only the phone pass can see: with a finger there is nothing to drag with, so a dashed box put back is exactly what must not be there — and the injected rule is unlayered, so it wins over the media query that removes it",
    property: "border",
    selector: ".cover-dropzone",
    touch: true,
    value: "2px dashed var(--site-hairline)",
  },
  {
    case: { height: 900, width: 360 },
    claim: "column-order",
    note: "the canvas column's place above the editor at a narrow width — forcing it last breaks the rule",
    property: "order",
    selector: ".cover-canvas-column",
    value: "2",
  },
  {
    case: { height: 900, width: 1024 },
    claim: "preview-default-ratio",
    note: "the pane's width on the wide branch, where the default ratio's cap has slack and a style can still break it",
    property: "max-width",
    selector: ".cover-preview-pane",
    value: "50%",
  },
  {
    case: { height: 900, width: 360 },
    claim: "hit-areas",
    note: "the 404's way home — the one control on the frame's own page, and the class on it is the whole of what makes this Instrument see it. `display` is the property that cannot be animated, so the control is simply not drawn when the claim is asked; a control with no box has no hit area, which is what the claim says out loud",
    page: "not-found",
    property: "display",
    selector: '[data-slot="not-found"] .touch-target',
    value: "none",
  },
  {
    case: { height: 900, width: 390 },
    claim: "selection-toolbar-clearance",
    note: "the bar's clearance below the pinned row (#252): the placement writes its top inline, so the injection has to win with `!important` — it lands the bar in the band the row occupies, and only the amended predicate notices",
    page: "rich-text-editor",
    property: "top",
    selector: '[aria-label="选中文本的格式"]',
    value: "20px !important",
  },
  {
    case: { height: 900, width: 390 },
    claim: "image-panel-clearance",
    note: "the panel's clearance below the pinned row (#252): the placement is inline, so the injection wins with `!important`; the panel is landed in the band and the amended predicate turns red while the picture's own half stays true",
    page: "rich-text-editor",
    property: "top",
    selector: '[aria-label="图片操作"]',
    value: "20px !important",
  },
  {
    case: { height: 900, width: 390 },
    claim: "block-handle-clearance",
    note: "the rail's pair below the pinned row (#252): the pair is one fixed row with an inline top, so the injection wins with `!important` and puts both controls in the band — the amended predicate is about the pair and fails even though each control is still clear of the block",
    page: "rich-text-editor",
    property: "top",
    selector: 'div:has(> [aria-label="在上方插入"])',
    value: "20px !important",
  },
  {
    case: { height: 900, width: 390 },
    claim: "pinned-toolbar-row",
    note: "the row's own pinning (#252): its wrapper is the sticky element, so a static wrapper scrolls away with the page and the middle/end readings find the row above the viewport; the caret and measure halves are not touched, which is why the injected row's position is the half that moves",
    page: "rich-text-editor",
    property: "position",
    selector: 'div:has(> [data-slot="rich-text-toolbar"])',
    value: "static",
  },
  {
    case: { height: 900, width: 390 },
    claim: "pinned-toolbar-row",
    note: "the row's fit in its wider states (#253's review of #251): the middle region is forced wider than the row's own content box, so it and the right end are drawn past the card's edge and 文件 leaves the row's right content edge. The pinning injection cannot prove this half — a static wrapper changes where the row is, not what is inside it — and at 390px the row's content box is narrower than the injected 400px, which is the width the two rare states overflow at",
    page: "rich-text-editor",
    property: "min-width",
    selector: '[data-slot="rich-text-toolbar"] > div:first-child',
    value: "400px",
  },
  {
    case: { height: 900, width: 1024 },
    claim: "pinned-toolbar-row",
    note: "the row's own box (#255): it is forced to the viewport's full width, which is wider than the column's content box and so off the canvas's centre line too. `min-width` is what makes it stick, because the row's own `max-w-full` cap would clamp a plain `width: 100vw` back to the column; the other two lines of this claim stay green under it — the row still pins, still leaves the words' measure alone, and its (now wider) content box still holds both of its regions",
    page: "rich-text-editor",
    property: "min-width",
    selector: '[data-slot="rich-text-toolbar"]',
    value: "100vw",
  },
  {
    case: { height: 900, width: 1024 },
    claim: "format-row",
    note: "the five-card row: at 1024 the container is a five-column grid, and taking it back to one column stacks the cards vertically — their top edges no longer agree, their left edges stop increasing, and the 转换 button falls below the 900px viewport, while the five labels keep their 44px hit areas and no other claim's subject moves",
    page: "tool",
    property: "grid-template-columns",
    selector: '[data-slot="converter-formats"] > div',
    value: "1fr",
  },
  {
    case: { height: 900, width: 1440 },
    page: "front",
    claim: "publication-shell",
    selector: '[data-slot=page-shell] [data-slot="site-nav"]',
    property: "display",
    value: "none",
    note: "site-nav with display set to none",
  },
  {
    case: { height: 667, width: 375 },
    page: "front",
    claim: "publication-shell",
    selector: '[data-slot=page-shell] .masthead nav [data-slot="site-nav-link"]',
    property: "min-height",
    value: "22px",
    note: "site-nav-link with minimum height set to 22px",
  },
  {
    case: { height: 900, width: 1280 },
    page: "tool",
    claim: "publication-shell",
    selector: '[data-slot=page-shell] [data-slot="tool-page"]',
    property: "max-width",
    value: "900px",
    note: "tool-page with max-width set to 900px",
  },
  {
    case: { height: 900, width: 390 },
    page: "category-media",
    claim: "publication-shell",
    selector: '[data-slot=page-shell] [data-slot="tool-card"]',
    property: "width",
    value: "500px",
    note: "tool-card with width set to 500px",
  },
  {
    case: { height: 900, width: 1440 },
    page: "front",
    claim: "publication-shell",
    selector: '[data-slot=page-shell] [data-slot="front-page"]',
    property: "display",
    value: "block",
    note: "front-page with display set to block",
  },
];

export const FALSIFY_PAGE = "cover";

const near = (actual, expected, tolerance) => Math.abs(actual - expected) <= tolerance;

const separate = (box, i, boxes) =>
  boxes
    .slice(0, i)
    .every(
      (other) =>
        box.left >= other.right - 1 ||
        box.right <= other.left + 1 ||
        box.top >= other.bottom - 1 ||
        box.bottom <= other.top + 1,
    );

export const routeOf = (claim) => {
  const route = claim.falsification;
  if (route === undefined) return { kind: "none" };
  if (route.injection === true) return { kind: "injection" };
  if (typeof route.source !== "string" || route.source === "") return { kind: "none" };
  return { kind: "source", source: route.source };
};

export const falsificationRoster = (names) =>
  CLAIMS.filter((claim) => names === undefined || names.has(claim.name))
    .map((claim) => {
      const route = routeOf(claim);
      const how =
        route.kind === "none"
          ? "NOTHING DECLARED"
          : route.kind === "injection"
            ? "injection"
            : `source — ${route.source}`;
      return `  ${claim.name}: ${how}`;
    })
    .join("\n");

export function coverageProblems() {
  const problems = [];
  for (const claim of CLAIMS) {
    const route = routeOf(claim);
    const entries = FALSIFY.filter((entry) => entry.claim === claim.name);
    if (route.kind === "none") {
      problems.push(
        `${claim.name}: no route is declared, so nothing says how it could ever go red`,
      );
      continue;
    }
    if (route.kind === "injection") {
      if (entries.length === 0) {
        problems.push(
          `${claim.name}: declared provable by injection, and the list has no entry for it`,
        );
      }
      continue;
    }
    if (entries.length > 0) {
      problems.push(`${claim.name}: declares a source route, yet the list injects for it too`);
    }
  }

  for (const entry of FALSIFY) {
    if (!CLAIMS.some((claim) => claim.name === entry.claim)) {
      problems.push(
        `${entry.claim}: the falsification list names a claim that is not in the registry, so the entry proves nothing`,
      );
    }
  }
  return problems;
}
