import type { Readable } from "node:stream";

import {
  expect,
  test,
  type BrowserContext,
  type CDPSession,
  type Locator,
  type Page,
} from "@playwright/test";

import { readPngHeader } from "./png-header";
import { open } from "./tool-page";

/** The Tool these specs drive. */
const COVER_PATH = "/tools/cover-generator";

/**
 * The full cover flow at the gate's seam: both texts, a library icon, a dropped
 * background, and the downloaded PNG's own bytes — with the no-outbound and
 * zero-console assertions the other Tool pages carry.
 *
 * This spec has been seen red once: the filename assertion expected
 * `16-9-示例文本.png` and the flow returned `16-9-新品发布此刻.png`, the rule
 * doing its job (`apps/web/docs/design/log.md`).
 */
test.describe("the cover generator", () => {
  test("composes a cover and downloads a valid PNG, touching nothing off this origin", async ({
    page,
    baseURL,
  }) => {
    if (baseURL === undefined) throw new Error("the config sets no baseURL to compare against");
    const origin = new URL(baseURL).origin;

    const offSite: string[] = [];
    const noise: string[] = [];
    page.on("request", (request) => {
      const url = new URL(request.url());
      // `blob:` is this page's own exports and uploads; `data:` is the icons
      // compiled in at build time.
      if (url.origin === origin || url.protocol === "blob:" || url.protocol === "data:") return;
      offSite.push(request.url());
    });
    page.on("console", (message) => {
      if (message.type() === "error" || message.type() === "warning") {
        noise.push(`${message.type()}: ${message.text()}`);
      }
    });

    await open(page, COVER_PATH);

    await page.getByLabel("左侧文字").fill("新品发布");
    await page.getByLabel("右侧文字").fill("此刻");

    await page.getByLabel("搜索图标").fill("image");
    await page.getByRole("button", { name: "image", exact: true }).click();

    const background = await solidPng(page.context(), "#00aa88");
    await page.locator(".cover-background-input").setInputFiles(background);

    // The background post-processing controls arrive with the background image:
    // blur and grayscale sliders, enabled now that a background exists. Drive
    // each a few steps so a non-zero value reaches the export. They live in
    // another section of the editor, so the tab has to be picked first.
    await showSection(page, "样式");
    const blur = page.getByRole("slider", { name: "背景模糊" });
    const grayscale = page.getByRole("slider", { name: "背景灰度" });
    await expect(blur).toBeEnabled();
    await expect(grayscale).toBeEnabled();
    await blur.focus();
    await blur.press("ArrowRight");
    await blur.press("ArrowRight");
    await grayscale.focus();
    await grayscale.press("ArrowRight");
    await grayscale.press("ArrowRight");
    await grayscale.press("ArrowRight");

    await showSection(page, "导出");
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "下载 16:9" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("16-9-新品发布此刻.png");

    const header = readPngHeader(await readBytes(await download.createReadStream()));
    expect([header.width, header.height]).toEqual([1280, 720]);

    expect(offSite, "requests off this origin").toEqual([]);
    expect(noise, "console errors and warnings").toEqual([]);
  });

  /*
   * #75: the scale is an export-only decision. What a visitor can check without
   * a pixel diff is the name the file lands under and the size in its IHDR, plus
   * the preview's own caption — which shows the base ratio and must not follow
   * the scale.
   */
  test("exports at the chosen scale, naming and sizing the file for it", async ({ page }) => {
    await open(page, COVER_PATH);

    await page.getByLabel("左侧文字").fill("新品发布");
    await page.getByLabel("右侧文字").fill("此刻");
    await expect(page.getByText("16:9 · 1280×720")).toBeVisible();

    // The scale control lives in the 导出 section, which the editor shows one at
    // a time (#91).
    await showSection(page, "导出");

    // Mantine's SegmentedControl is a visually hidden radio under a label whose
    // inner span carries the text; `getByText` resolves to that span, so the click
    // lands inside the label a visitor sees — the same click, and no strict-mode
    // clash between the input and the label.
    await page.getByText("2x", { exact: true }).click();

    // Still the base ratio's pixels: the scale only reaches the exported file.
    await expect(page.getByText("16:9 · 1280×720")).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "下载 16:9 @2x" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("16-9-新品发布此刻@2x.png");

    const header = readPngHeader(await readBytes(await download.createReadStream()));
    expect([header.width, header.height]).toEqual([2560, 1440]);
  });

  /* #73: 清除 takes the background and the post-processing that came with it. */
  test("clears the background and resets the post-processing it enabled", async ({ page }) => {
    await open(page, COVER_PATH);

    const background = await solidPng(page.context(), "#00aa88");
    await page.locator(".cover-background-input").setInputFiles(background);

    await showSection(page, "样式");
    const blur = page.getByRole("slider", { name: "背景模糊" });
    await expect(blur).toBeEnabled();
    await blur.focus();
    await blur.press("ArrowRight");
    await blur.press("ArrowRight");
    // A native range carries its own value rather than an ARIA mirror of it, so
    // this reads the value since #128.
    await expect(blur).toHaveValue("2");

    // 清除 is 内容's, so the tab goes back before it can be pressed.
    await showSection(page, "内容");
    const clear = page.getByRole("button", { name: "清除" });
    await expect(clear).toBeVisible();
    await clear.click();

    await expect(clear).toBeHidden();

    // The slider 清除 reset lives in 样式, and an unpicked section is not in the DOM
    // (#91), so the tab comes first. What it reads is the composition's own value,
    // which switching tabs does not touch.
    await showSection(page, "样式");

    // Since #128 the slider is the platform's range input, and it behaves the
    // opposite way to the outgoing layer at exactly this point: a disabled range
    // keeps its place in the accessibility tree, so the role query still names it
    // and the element stays visible — greyed, not gone. The `sliderNode` helper the
    // old assertions needed (a direct selector, because a hidden thumb took the
    // `slider` role out of the tree with it) is gone with the mechanism.
    const disabledBlur = page.getByRole("slider", { name: "背景模糊" });
    await expect(disabledBlur).toBeVisible();
    await expect(disabledBlur).toBeDisabled();
    await expect(disabledBlur).toHaveValue("0");
  });

  /*
   * Each upload row is a visible button over the hidden input its label names.
   */
  test("each upload button opens the file chooser, and a pick is named until 清除", async ({
    page,
  }) => {
    await open(page, COVER_PATH);

    const iconButton = page.getByRole("button", { name: "选择图标", exact: true });
    await expect(iconButton).toBeVisible();
    await expect(page.getByRole("button", { name: "选择图片", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "选择字体", exact: true })).toBeVisible();
    await expect(page.getByLabel("上传图标", { exact: true })).toHaveAttribute("type", "file");
    await expect(page.getByLabel("背景图", { exact: true })).toHaveAttribute("type", "file");
    await expect(page.getByLabel("上传字体", { exact: true })).toHaveAttribute("type", "file");

    await iconButton.focus();
    await expect(iconButton).toBeFocused();
    const icon = { ...(await solidPng(page.context(), "#00aa88")), name: "icon.png" };
    const [iconChooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      iconButton.press("Enter"),
    ]);
    await iconChooser.setFiles(icon);
    await expect(page.getByText("icon.png", { exact: true })).toBeVisible();

    const background = { ...(await solidPng(page.context(), "#00aa88")), name: "background.png" };
    const [backgroundChooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      page.getByRole("button", { name: "选择图片", exact: true }).click(),
    ]);
    await backgroundChooser.setFiles(background);
    await expect(page.getByText("background.png", { exact: true })).toBeVisible();

    const [fontChooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      page.getByRole("button", { name: "选择字体", exact: true }).click(),
    ]);
    await fontChooser.setFiles({
      buffer: Buffer.from("not a font", "utf8"),
      mimeType: "font/ttf",
      name: "font.ttf",
    });
    await expect(page.getByText("这个字体文件无法载入。", { exact: true })).toBeVisible();
    await expect(page.getByText("font.ttf", { exact: true })).toHaveCount(0);

    await page.getByRole("button", { name: "清除" }).click();
    await expect(page.getByText("background.png", { exact: true })).toHaveCount(0);
    await expect(page.getByText("icon.png", { exact: true })).toBeVisible();
  });

  /*
   * #128: a switch's pointer behaviour, proved at coordinates rather than with the
   * keyboard.
   *
   * The press is aimed *inside the overlay and outside the switch's own box*:
   * only an overlay generated on the element that owns the click answers there
   * (`AGENTS.md` → Gotchas). The point is measured after scrolling the control
   * into view and asserted to be inside the viewport, because `page.mouse.click`
   * drops a coordinate outside it without a word.
   */
  test("the 样式 section's switches answer a pointer, not only a key", async ({ page }) => {
    await open(page, COVER_PATH);
    await showSection(page, "样式");

    const sync = page.getByRole("switch", { name: "颜色同步" });
    const iconColor = page.getByLabel("图标颜色");
    await expect(sync).toBeChecked();
    await expect(iconColor).toBeDisabled();

    await sync.scrollIntoViewIfNeeded();
    const box = await sync.boundingBox();
    if (box === null) throw new Error("the 颜色同步 switch has no geometry to press");

    // Twelve pixels above the centre: the switch is 18px tall, the overlay is 46.
    const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 - 12 };
    const viewport = page.viewportSize();
    if (
      viewport !== null &&
      (point.x < 0 || point.y < 0 || point.x >= viewport.width || point.y >= viewport.height)
    ) {
      throw new Error(
        `the switch is at ${Math.round(point.x)},${Math.round(point.y)}, outside the ${viewport.width}×${viewport.height} viewport — a press there would be dropped, not failed`,
      );
    }

    await page.mouse.click(point.x, point.y);

    await expect(sync).not.toBeChecked();
    await expect(iconColor).toBeEnabled();
  });

  /*
   * #172: a slider answers a touch drag, not only the keyboard.
   *
   * The overlay had to leave hit testing, and `touch-action` had to stay unset —
   * setting it cost the page its own scroll over the track while restoring
   * nothing this spec needs (`apps/web/docs/design/components.md`).
   *
   * The drag is driven at coordinates through real touch events: Playwright's
   * `touchscreen` only exposes `tap`, so the move between the press and the
   * release is sent through the CDP `Input.dispatchTouchEvent` channel the tap
   * uses — the same browser input pipeline a finger reaches, which is what moves
   * a *native* thumb where a synthetic DOM event would not. The release point is
   * asserted to stay inside the viewport for the same reason the switch's point
   * is: a touch that lands nowhere is dropped, not failed.
   */
  test.describe("on a touch screen", () => {
    test.use({ hasTouch: true, viewport: { width: 375, height: 667 } });

    test("a slider follows a touch drag without scrolling the page", async ({ page }) => {
      test.skip(
        page.context().browser()?.browserType().name() !== "chromium",
        "the touch drag is sent through the Chromium CDP input channel",
      );

      await open(page, COVER_PATH);
      await showSection(page, "样式");

      // 字体大小: 16–256, starting at 64 — the value the drag must move off.
      const slider = page.getByRole("slider", { name: "字体大小" });
      await expect(slider).toHaveValue("64");

      await slider.scrollIntoViewIfNeeded();
      const box = await slider.boundingBox();
      if (box === null) throw new Error("the 字体大小 slider has no geometry to drag");

      // The press has to land on the thumb, and the thumb is not at the value's share
      // of the box: the browser keeps the whole thumb on the track, so its centre is
      // inset by half the thumb's own width at each end — 12px of the 24 this site
      // draws (`globals.css`) — and then takes the value's share of what is left. 64
      // of 16–256 is 20%. Pressing at 20% of the box misses the thumb by 7px at this
      // width, which is why the inset is derived rather than assumed.
      const THUMB = 24;
      const start = {
        x: box.x + THUMB / 2 + 0.2 * (box.width - THUMB),
        y: box.y + box.height / 2,
      };
      // Diagonal on purpose: a finger is never exactly horizontal, and the vertical
      // component is what let a scroll steal the gesture in the report.
      const end = { x: start.x + 80, y: start.y - 60 };
      const viewport = page.viewportSize();
      if (
        viewport !== null &&
        (end.x < 0 || end.y < 0 || end.x >= viewport.width || end.y >= viewport.height)
      ) {
        throw new Error(
          `the drag ends at ${Math.round(end.x)},${Math.round(end.y)}, outside the ${viewport.width}×${viewport.height} viewport — a touch there would be dropped, not failed`,
        );
      }

      // The scroll position the drag must not move: the slider was scrolled into
      // view above, and `scrollIntoViewIfNeeded` may itself scroll the page, so
      // "no scroll" means "unchanged by the drag", not "at the very top".
      const scrollYBefore = await page.evaluate(() => window.scrollY);

      const session = await page.context().newCDPSession(page);
      await touchDrag(session, start, end);

      await expect(slider).not.toHaveValue("64");
      await expect.poll(async () => page.evaluate(() => window.scrollY)).toBe(scrollYBefore);
    });

    /*
     * The other half of the rule: a touch that starts on the track — not the thumb,
     * and not a drag handle — is the page's to use, so it scrolls
     * (`apps/web/docs/design/components.md`).
     */
    test("a touch on the track still scrolls the page", async ({ page }) => {
      test.skip(
        page.context().browser()?.browserType().name() !== "chromium",
        "the touch drag is sent through the Chromium CDP input channel",
      );

      await open(page, COVER_PATH);
      await showSection(page, "样式");

      const slider = page.getByRole("slider", { name: "字体大小" });
      await slider.scrollIntoViewIfNeeded();
      const box = await slider.boundingBox();
      if (box === null) throw new Error("the 字体大小 slider has no geometry to scroll from");

      // The far end of the track: 64 of 16–256 puts the thumb at 20%, so the last
      // 12px before the input's edge is track and nothing else.
      const start = { x: box.x + box.width - 12, y: box.y + box.height / 2 };
      const end = { x: start.x - 20, y: start.y - 120 };
      const viewport = page.viewportSize();
      if (
        viewport !== null &&
        (end.x < 0 || end.y < 0 || end.x >= viewport.width || end.y >= viewport.height)
      ) {
        throw new Error(
          `the drag ends at ${Math.round(end.x)},${Math.round(end.y)}, outside the ${viewport.width}×${viewport.height} viewport — a touch there would be dropped, not failed`,
        );
      }

      const scrollYBefore = await page.evaluate(() => window.scrollY);

      const session = await page.context().newCDPSession(page);
      await touchDrag(session, start, end);

      // A finger dragged up moves the page down, and at this width the page has
      // content below the settings panel. The track answers the press itself — the
      // platform moves the thumb to where it was touched, the same as a mouse press —
      // but the *gesture* is still the page's, which is what `touch-action: none` took
      // away and what this asserts.
      await expect
        .poll(async () => page.evaluate(() => window.scrollY))
        .toBeGreaterThan(scrollYBefore);
    });
  });

  /*
   * #78: the picker is disabled until 获取系统字体 is pressed, and reading the
   * machine's fonts needs a permission this browser has to be granted — the one
   * thing the gate can arrange and a visitor cannot. Without the grant the
   * promise never settles in headless Chrome (no prompt to answer), so the
   * refusal sentence is held by its unit test in `core/hints.ts` and the gate
   * drives the path that ends in a list.
   */
  test("lists the machine's fonts once asked, and filters and applies them", async ({
    page,
    context,
  }) => {
    /*
     * The grant comes before the page, and it is read back from the page before the
     * button is pressed (#171).
     *
     * With the permission withheld — or not yet in effect — `queryLocalFonts()` never
     * settles in headless Chrome, because there is no prompt to answer: measured on
     * 2026-10-07, the withheld path left the control disabled for 30s with none of the
     * three sentences on the page, while the granted path landed the list in 104–130ms.
     * So a run whose grant missed the page fails as "the picker never enabled", which
     * says nothing about why — the shape this test failed with five times in about
     * fifteen runs on 2026-10-06. Reading the page's own permission state separates the
     * two, and it is a check that can see its own subject.
     */
    await openWithLocalFonts(page, context);

    // Since #130 the picker is the registry's own searchable list: a read-only input
    // that opens a `Command` of filtered families. Its name is the `<label for>` the
    // panel draws, so the role query names the control itself and not a listbox —
    // the same shape the outgoing layer's `Select` had, reached differently.
    const picker = page.getByRole("combobox", { name: "系统字体" });
    await expect(picker).toBeDisabled();
    await expect(picker).toHaveAttribute("placeholder", "先获取系统字体");
    // A disabled control says which step is missing (`apps/web/docs/design/components.md`),
    // in the panel's own words rather than in a tooltip — one line at the editor
    // column's 320px, which the wording was shortened to fit.
    await expect(page.getByText("先按「获取系统字体」。")).toBeVisible();

    const search = await openSystemFontPicker(page);

    // The dropdown opens with the whole list; the query is what decides what
    // survives it.
    const options = page.getByRole("option");
    await expect(options.first()).toBeVisible();
    const all = await options.allInnerTexts();

    // A query that matches nothing is what makes the filter decisive: with the
    // filtering deleted, the whole list would still be rendered and the Tool's own
    // 「换个关键词。」 would never appear.
    await search.fill("zzzz");
    await expect(page.getByText("换个关键词。")).toBeVisible();

    // A query that matches something leaves only names carrying it — and fewer of
    // them than the full list. The query is the first family's own prefix, so it
    // cannot be one this machine has no font for.
    const query = (all[0] ?? "").trim().slice(0, 3);
    await search.fill(query);
    await expect(options.first()).toBeVisible();
    const names = await options.allInnerTexts();
    for (const name of names) expect(name.toLowerCase()).toContain(query.toLowerCase());
    expect(names.length, "filtering left the whole list in place").toBeLessThan(all.length);

    const chosen = names[0]?.trim() ?? "";
    await options.first().click();
    await expect(picker).toHaveValue(chosen);
    await expect(page.getByRole("listbox")).toBeHidden();
  });

  /*
   * #346: the uploaded face's export equals the same local family chosen from the
   * picker, proving the face reached the capture through `localFonts`
   * (`apps/web/src/tools/cover-generator/rules.md`).
   */
  test("exports an uploaded font byte-identically to the same family chosen from the machine", async ({
    page,
    context,
  }) => {
    await openWithLocalFonts(page, context);

    const probe = "Cover 2026";
    const face = await readDistinctLocalFace(page, probe);

    await page.getByLabel("左侧文字").fill(probe);
    await page.getByLabel("右侧文字").fill("");

    const [fontChooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      page.getByRole("button", { name: "选择字体", exact: true }).click(),
    ]);
    await fontChooser.setFiles({
      name: "cover-font-upload.ttf",
      mimeType: "font/ttf",
      buffer: Buffer.from(face.base64, "base64"),
    });
    await expect(page.getByText("cover-font-upload.ttf", { exact: true })).toBeVisible();
    const uploaded = await downloadCover(page);

    await showSection(page, "内容");
    const picker = page.getByRole("combobox", { name: "系统字体" });
    const search = await openSystemFontPicker(page);
    await search.fill(face.family);
    const option = page.getByRole("option", { name: face.family, exact: true });
    await expect(option).toBeVisible();
    await option.click();
    await expect(picker).toHaveValue(face.family);
    const fromMachine = await downloadCover(page);

    expect(
      uploaded.equals(fromMachine),
      "the uploaded font's export differs from the machine's",
    ).toBe(true);
  });

  /*
   * #130: the icon search, and the waiting discipline it needs.
   *
   * The icon set is a lazily imported chunk, so before it lands the result list is
   * empty for *every* query — which makes "no matches" the state the page is in on
   * load. So the transition comes first: a query that matches something has to
   * produce rows, and only then does the empty state mean the filter ran
   * (`AGENTS.md` → Gotchas).
   */
  test("the icon search settles before its result is asserted", async ({ page }) => {
    await open(page, COVER_PATH);
    const search = page.getByLabel("搜索图标");

    await search.fill("image");
    await expect(page.getByRole("button", { name: "image", exact: true })).toBeVisible();

    await search.fill("zzzzzz");
    await expect(page.getByText("换个关键词。")).toBeVisible();
    await expect(page.getByRole("button", { name: "image", exact: true })).toHaveCount(0);
  });

  /*
   * #91: below the desktop breakpoint the three sections are a tab row, and only
   * the picked one is on the page. This is the claim the gate owns; how the row is
   * drawn, and how big its targets are, is the instrument's
   * (`docs/adr/0012-playwright-for-the-browser-gate.md`).
   */
  test("below 1280px the three sections stay a tab row with only the picked one mounted", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1279, height: 900 });
    await open(page, COVER_PATH);

    await expect(page.getByRole("tab")).toHaveCount(3);
    await expect(page.getByRole("tab", { name: "内容" })).toHaveAttribute("aria-selected", "true");

    // 内容 first, with the other two not merely hidden but absent: a section left in
    // the DOM would let the row look switched while the old panel is still what a
    // pointer reaches.
    await expect(page.getByLabel("左侧文字")).toBeVisible();
    await expect(page.getByRole("button", { name: "获取系统字体" })).toBeVisible();
    await expect(page.getByRole("slider", { name: "字体大小" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "下载 16:9" })).toHaveCount(0);

    await showSection(page, "样式");
    await expect(page.getByRole("tab", { name: "样式" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("slider", { name: "字体大小" })).toBeVisible();
    await expect(page.getByLabel("左侧文字")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "下载 16:9" })).toHaveCount(0);

    await showSection(page, "导出");
    await expect(page.getByRole("button", { name: "下载 16:9" })).toBeVisible();
    await expect(page.getByRole("slider", { name: "字体大小" })).toHaveCount(0);
    await expect(page.getByLabel("左侧文字")).toHaveCount(0);

    // The keyboard model the row inherits from the library: an arrow key moves
    // along the row instead of walking into the panel.
    await page.getByRole("tab", { name: "导出" }).focus();
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByRole("tab", { name: "样式" })).toBeFocused();
  });

  /*
   * #400: from 1280px up the editor is the shared three-column workbench — 内容 on
   * the left, the live preview in the centre, 样式 and 导出 on the right — and
   * the whole Tool fits the viewport at both acceptance widths with the site
   * sidebar expanded or collapsed.
   */
  test.describe("on the desktop workbench", () => {
    for (const width of [1280, 1440] as const) {
      for (const sidebar of ["expanded", "collapsed"] as const) {
        test(`the whole Tool fits ${width}×900 with the sidebar ${sidebar}, with all three groups on the two toolbars`, async ({
          page,
        }) => {
          await page.setViewportSize({ width, height: 900 });
          await page.addInitScript((state) => {
            window.localStorage.setItem("toolbox-sidebar", state);
          }, sidebar);
          await open(page, COVER_PATH);
          await expect(page.locator("html")).toHaveAttribute("data-sidebar", sidebar);
          await expect(page.locator('[data-slot="site-sidebar-trigger"]')).toHaveAttribute(
            "aria-expanded",
            sidebar === "expanded" ? "true" : "false",
          );
          await expect(page.getByRole("tab")).toHaveCount(0);

          const left = page.getByRole("complementary", { name: "左侧工具栏", exact: true });
          const centre = page.getByRole("region", { name: "工作区", exact: true });
          const right = page.getByRole("complementary", { name: "右侧工具栏", exact: true });
          await expect(left).toBeVisible();
          await expect(centre).toBeVisible();
          await expect(right).toBeVisible();

          await expect(left.getByRole("heading", { name: "内容", exact: true })).toBeVisible();
          await expect(right.getByRole("heading", { name: "样式", exact: true })).toBeVisible();
          await expect(right.getByRole("heading", { name: "导出", exact: true })).toBeVisible();

          const routine = [
            left.getByLabel("左侧文字", { exact: true }),
            left.getByLabel("右侧文字", { exact: true }),
            left.getByRole("slider", { name: "字重", exact: true }),
            left.getByRole("switch", { name: "显示图标", exact: true }),
            left.getByRole("switch", { name: "图标背景", exact: true }),
            left.getByRole("button", { name: "选择图标", exact: true }),
            left.getByLabel("搜索图标", { exact: true }),
            left.getByRole("button", { name: "选择图片", exact: true }),
            left.getByRole("button", { name: "选择字体", exact: true }),
            left.getByRole("button", { name: "获取系统字体", exact: true }),
            left.getByRole("combobox", { name: "系统字体", exact: true }),
            right.getByRole("slider", { name: "字体大小", exact: true }),
            right.getByRole("slider", { name: "图标大小", exact: true }),
            right.getByRole("slider", { name: "图标圆角", exact: true }),
            right.getByRole("slider", { name: "间距", exact: true }),
            right.getByRole("switch", { name: "等比缩放", exact: true }),
            right.getByRole("slider", { name: "背景不透明度", exact: true }),
            right.getByRole("slider", { name: "背景模糊", exact: true }),
            right.getByRole("slider", { name: "背景灰度", exact: true }),
            right.getByRole("switch", { name: "颜色同步", exact: true }),
            right.getByLabel("文字颜色", { exact: true }),
            right.getByLabel("图标颜色", { exact: true }),
            right.getByLabel("背景颜色", { exact: true }),
            right.getByRole("radiogroup", { name: "阴影范围", exact: true }),
            right.getByLabel("阴影颜色", { exact: true }),
            right.getByLabel("文件名", { exact: true }),
            right.getByRole("switch", { name: "背景透明（仅 PNG）", exact: true }),
            right.getByRole("radiogroup", { name: "比例", exact: true }),
            right.getByRole("radiogroup", { name: "导出缩放", exact: true }),
            right.getByRole("button", { name: "下载 16:9", exact: true }),
          ];
          for (const control of routine) {
            await expect(control).toBeVisible();
            await expect(control).toBeInViewport({ ratio: 1 });
          }

          await expect(right.getByLabel("左侧文字", { exact: true })).toHaveCount(0);
          await expect(left.getByRole("slider", { name: "字体大小", exact: true })).toHaveCount(0);
          await expect(centre.getByRole("textbox")).toHaveCount(0);
          await expect(centre.locator('[data-slot="cover-preview-pane"]')).toBeVisible();

          for (const id of [
            "cover-left-text",
            "cover-right-text",
            "cover-weight",
            "cover-icon-visible",
            "cover-icon-background",
            "cover-icon-upload",
            "cover-icon-search",
            "cover-background-image",
            "cover-font-upload",
            "cover-font",
            "cover-font-size",
            "cover-icon-size",
            "cover-icon-radius",
            "cover-spacing",
            "cover-proportional",
            "cover-background-opacity",
            "cover-background-blur",
            "cover-background-grayscale",
            "cover-color-sync",
            "cover-text-color",
            "cover-icon-color",
            "cover-background-color",
            "cover-shadow-color",
            "cover-filename",
            "cover-transparent",
          ]) {
            await expect(page.locator(`#${id}`), `#${id} exists once`).toHaveCount(1);
          }

          await expect(page.getByText("16:9 · 1280×720", { exact: true })).toBeInViewport();

          await expectPageStaysPut(page);
          const fit = await expectWorkbenchFits(page);
          expect(fit.preview.width, "the centre keeps a visible preview").toBeGreaterThan(120);
          expect(
            Math.abs(fit.preview.width / fit.preview.height - 16 / 9),
            "the preview keeps the composition's aspect ratio",
          ).toBeLessThan(0.02);

          if (width === 1440 && sidebar === "collapsed") {
            await right.getByRole("radio", { name: "1:1", exact: true }).click();
            await expect(page.getByText("1:1 · 1080×1080", { exact: true })).toBeVisible();
            await expectPageStaysPut(page);
            const tall = await expectWorkbenchFits(page);
            expect(Math.abs(tall.preview.width / tall.preview.height - 1)).toBeLessThan(0.02);
          }
        });
      }
    }

    test("the icon result list scrolls internally with no visible scrollbar while the page and rails stay still", async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.addInitScript(() => {
        window.localStorage.setItem("toolbox-sidebar", "expanded");
      });
      await open(page, COVER_PATH);

      await page.getByLabel("搜索图标", { exact: true }).fill("image");
      const list = page.locator('[data-slot="cover-icon-results"]');
      await expect(list).toBeVisible();
      await expect(list.getByRole("button", { name: "image", exact: true })).toBeVisible();

      expect(
        await list.evaluate((element) => getComputedStyle(element).scrollbarWidth),
        "the result list hides its scrollbar",
      ).toBe("none");
      await expectWorkbenchFits(page);
      await expectPageStaysPut(page);

      await list.evaluate((element) => {
        element.scrollTop = 0;
      });
      await list.hover();
      await page.mouse.wheel(0, 240);
      await expect.poll(() => list.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
      expect(await page.evaluate(() => window.scrollY), "the page stays still").toBe(0);

      await list.evaluate((element) => {
        element.scrollTop = 0;
      });
      await list.getByRole("button").first().focus();
      await page.keyboard.press("PageDown");
      await expect.poll(() => list.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
      expect(await page.evaluate(() => window.scrollY), "the page stays still").toBe(0);
    });

    test("a desktop viewport shorter than 900px keeps the workbench and scrolls the page instead", async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.addInitScript(() => {
        window.localStorage.setItem("toolbox-sidebar", "expanded");
      });
      await open(page, COVER_PATH);

      await expect(page.getByRole("tab")).toHaveCount(0);
      await expect(page.locator('[data-slot="media-workbench"]')).toBeVisible();
      await page.mouse.move(640, 400);
      await page.mouse.wheel(0, 600);
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    });
  });
});

/** A solid-colour PNG built by the browser, named like the visitor's file would be. */
async function solidPng(context: BrowserContext, fill: string) {
  const builder = await context.newPage();
  try {
    const dataUrl = await builder.evaluate((color) => {
      const canvas = document.createElement("canvas");
      canvas.width = 200;
      canvas.height = 200;
      const ctx = canvas.getContext("2d");
      if (ctx === null) throw new Error("no 2d context");
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 200, 200);
      return canvas.toDataURL("image/png");
    }, fill);
    return {
      name: "background.png",
      mimeType: "image/png",
      buffer: Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64"),
    };
  } finally {
    await builder.close();
  }
}

async function readBytes(stream: Readable): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    const parts: Buffer[] = [];
    stream.on("data", (chunk: Buffer) => parts.push(chunk));
    stream.on("end", () => resolve(Buffer.concat(parts)));
    stream.on("error", reject);
  });
}

async function downloadCover(page: Page): Promise<Buffer> {
  await showSection(page, "导出");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "下载 16:9" }).click();
  const download = await downloadPromise;
  return readBytes(await download.createReadStream());
}

/**
 * Pick a regular local face whose quoted rendering of `probe` differs from the
 * unknown-family fallback and whose unquoted family renders it identically, then
 * return its family and base64 bytes.
 */
async function readDistinctLocalFace(page: Page, probe: string) {
  return page.evaluate(async (text) => {
    type FaceData = {
      family: string;
      style: string;
      blob: () => Promise<Blob>;
    };
    const query = (window as Window & { queryLocalFonts?: () => Promise<FaceData[]> })
      .queryLocalFonts;
    if (query === undefined) throw new Error("This browser has no Local Font Access.");
    const faces = await query();
    const canvas = document.createElement("canvas");
    canvas.width = 700;
    canvas.height = 140;
    const context = canvas.getContext("2d");
    if (context === null) throw new Error("No 2D context to compare fonts.");
    const unknown = "__toolbox_probe_unknown_family__";
    const ink = (font: string) => {
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.font = `64px "${unknown}"`;
      context.font = font;
      context.fillStyle = "#000";
      context.fillText(text, 10, 100);
      return context.getImageData(0, 0, canvas.width, canvas.height).data;
    };
    const quoted = (family: string) =>
      ink(`64px "${family.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`);
    const fallback = quoted(unknown);
    for (const face of faces) {
      if (face.style !== "Regular") continue;
      const drawn = quoted(face.family);
      if (!drawn.some((value, index) => value !== fallback[index])) continue;
      const bare = ink(`64px ${face.family}`);
      if (bare.some((value, index) => value !== drawn[index])) continue;
      const blob = await face.blob();
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.addEventListener(
          "load",
          () => {
            const result = reader.result;
            if (typeof result !== "string") {
              reject(new Error("expected a data: URL"));
              return;
            }
            resolve(result.slice(result.indexOf(",") + 1));
          },
          { once: true },
        );
        reader.addEventListener("error", () => reject(reader.error), { once: true });
        reader.readAsDataURL(blob);
      });
      return { family: face.family, base64 };
    }
    throw new Error(
      "No regular local font renders the probe differently with both its quoted and unquoted family.",
    );
  }, probe);
}

async function openWithLocalFonts(page: Page, context: BrowserContext) {
  await context.grantPermissions(["local-fonts"]);
  await open(page, COVER_PATH);
  await expect
    .poll(() =>
      page.evaluate(() =>
        navigator.permissions
          // The DOM lib's `PermissionName` union does not carry `local-fonts` yet —
          // the browser does, and this reads it back — so the cast is the assertion
          // the types force. Rule off for this line, with the reason, rather than a
          // reading that no longer says what it read.
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the union lags the browser
          .query({ name: "local-fonts" as PermissionName })
          .then((status) => status.state),
      ),
    )
    .toBe("granted");
}

async function openSystemFontPicker(page: Page) {
  await page.getByRole("button", { name: "获取系统字体" }).click();
  const picker = page.getByRole("combobox", { name: "系统字体" });
  await expect(picker).toBeEnabled();
  await picker.click();
  const search = page.getByPlaceholder("搜索字体");
  await expect(search).toBeFocused();
  return search;
}

/**
 * Bring one of the editor's sections into view.
 *
 * Below 1280px the configuration column is a tab row whose unpicked panels are not
 * mounted (#91), so a control from another section is not on the page at all
 * until its tab is picked. At 1280px and above all three sections are already on
 * the workbench and no tab exists.
 */
async function showSection(page: Page, name: "内容" | "样式" | "导出") {
  if ((page.viewportSize()?.width ?? 1280) >= 1280) {
    await expect(page.getByRole("tab")).toHaveCount(0);
    return;
  }
  await page.getByRole("tab", { name }).click();
}

type Box = { x: number; y: number; width: number; height: number };

async function readBox(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox();
  if (box === null) throw new Error("expected a visible box");
  return box;
}

async function expectWorkbenchFits(page: Page): Promise<{ preview: Box; centre: Box }> {
  const viewport = page.viewportSize();
  if (viewport === null) throw new Error("the test sets a viewport");
  const workbench = await readBox(page.locator('[data-slot="media-workbench"]'));
  const left = await readBox(page.locator('[data-slot="media-workbench-left"]'));
  const centre = await readBox(page.locator('[data-slot="media-workbench-centre"]'));
  const right = await readBox(page.locator('[data-slot="media-workbench-right"]'));
  const preview = await readBox(page.locator('[data-slot="cover-preview-pane"]'));
  for (const [name, box] of [
    ["workbench", workbench],
    ["left rail", left],
    ["centre", centre],
    ["right rail", right],
  ] as const) {
    expect(box.x, `the ${name} starts inside the viewport`).toBeGreaterThanOrEqual(-1);
    expect(box.y, `the ${name} starts inside the viewport`).toBeGreaterThanOrEqual(-1);
    expect(box.x + box.width, `the ${name} ends inside the viewport`).toBeLessThanOrEqual(
      viewport.width + 1,
    );
    expect(box.y + box.height, `the ${name} ends inside the viewport`).toBeLessThanOrEqual(
      viewport.height + 1,
    );
  }
  expect(left.x + left.width, "the centre sits right of the left rail").toBeLessThanOrEqual(
    centre.x + 1,
  );
  expect(centre.x + centre.width, "the right rail sits right of the centre").toBeLessThanOrEqual(
    right.x + 1,
  );
  expectWithin(preview, centre);
  return { preview, centre };
}

async function expectPageStaysPut(page: Page): Promise<void> {
  await page.evaluate(() => window.scrollTo(0, 0));
  const viewport = page.viewportSize();
  if (viewport === null) throw new Error("the test sets a viewport");
  await page.mouse.move(viewport.width / 2, 80);
  await page.mouse.wheel(0, 500);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await page.evaluate(() => window.scrollTo(10000, 0));
  expect(await page.evaluate(() => window.scrollX), "the page does not scroll sideways").toBe(0);
  await page.evaluate(() => window.scrollTo(0, 0));
}

function expectWithin(inner: Box, outer: Box): void {
  expect(inner.x).toBeGreaterThanOrEqual(outer.x - 1);
  expect(inner.y).toBeGreaterThanOrEqual(outer.y - 1);
  expect(inner.x + inner.width).toBeLessThanOrEqual(outer.x + outer.width + 1);
  expect(inner.y + inner.height).toBeLessThanOrEqual(outer.y + outer.height + 1);
}

/**
 * Drag a finger from `start` to `end` through the browser's touch input channel.
 *
 * Playwright's public touchscreen exposes only `tap`, so the move a drag needs is
 * sent over the same CDP `Input.dispatchTouchEvent` channel the tap uses — a
 * `touchStart` at the press point, a few interpolated `touchMove`s along the way,
 * and a `touchEnd` at the release. That channel is what reaches a native
 * `input[type=range]` thumb, where a synthetic DOM event dispatched on the element
 * would fire its listeners but never move the browser-drawn control.
 *
 * The few moves rather than one matter: the native slider samples the drag as it
 * goes, and a single jump reads as a tap at the release point, not a drag.
 */
async function touchDrag(
  session: CDPSession,
  start: { x: number; y: number },
  end: { x: number; y: number },
): Promise<void> {
  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: start.x, y: start.y }],
  });
  for (const step of [1, 2, 3, 4]) {
    const fraction = step / 4;
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [
        {
          x: start.x + (end.x - start.x) * fraction,
          y: start.y + (end.y - start.y) * fraction,
        },
      ],
    });
  }
  await session.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
}
