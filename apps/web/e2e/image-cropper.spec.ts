import { readFile } from "node:fs/promises";

import { expect, test, type CDPSession, type Page } from "@playwright/test";

import {
  animatedWebp,
  apng,
  chooseWithButton,
  contains,
  cropperBoxes,
  decodeImage,
  decodePng,
  dropFiles,
  dragBy,
  dragPointBy,
  jpeg,
  noisyPng,
  open,
  pasteFiles,
  png,
  pngHeader,
  readCropSize,
  readAlphaCounts,
  readImageHeader,
  readPixelsAt,
  readPreviewQuadrants,
  readRenderedPixelsAt,
  readRenderedQuadrants,
  TOOL_PATH,
  type CropperBox,
  transparentImage,
  webp,
  withExifOrientation,
} from "./image-cropper-page";
import { readPngHeader } from "./png-header";

/**
 * The Tool's promise at the highest point a machine can reach: a real JPEG
 * chosen through the page's own 选择图片 button, the page's export button, and
 * the PNG that lands on disk read back without the page's code — the signature
 * and IHDR in Node, the pixels in a blank page's canvas.
 */

const TITLE = "图片裁切";
const SITE_NAME = "白日梦邮报";
const DESCRIPTION = "裁切图片，调整比例与方向，导出 PNG、JPEG 或 WebP。";
const PHOTO_WIDTH = 320;
const PHOTO_HEIGHT = 200;

function watchOffOrigin(page: Page, origin: string): string[] {
  const offSite: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.origin === origin || url.protocol === "blob:" || url.protocol === "data:") return;
    offSite.push(request.url());
  });

  return offSite;
}

function expectQuadrant(actual: number[], expected: "red" | "green" | "blue" | "yellow"): void {
  const [red, green, blue, alpha] = actual;
  expect(alpha, `the ${expected} quadrant is not opaque`).toBe(255);

  if (expected === "red") {
    expect(red, "red quadrant").toBeGreaterThan(150);
    expect(green, "red quadrant").toBeLessThan(110);
    expect(blue, "red quadrant").toBeLessThan(110);
  } else if (expected === "green") {
    expect(green, "green quadrant").toBeGreaterThan(150);
    expect(red, "green quadrant").toBeLessThan(110);
    expect(blue, "green quadrant").toBeLessThan(110);
  } else if (expected === "blue") {
    expect(blue, "blue quadrant").toBeGreaterThan(150);
    expect(red, "blue quadrant").toBeLessThan(110);
    expect(green, "blue quadrant").toBeLessThan(110);
  } else {
    expect(red, "yellow quadrant").toBeGreaterThan(150);
    expect(green, "yellow quadrant").toBeGreaterThan(150);
    expect(blue, "yellow quadrant").toBeLessThan(110);
  }
}

function expectQuadrants(quadrants: number[][]): void {
  const [red, green, blue, yellow] = quadrants;
  if (red === undefined || green === undefined || blue === undefined || yellow === undefined) {
    throw new Error("the decoded image had no quadrants to read");
  }
  expectQuadrant(red, "red");
  expectQuadrant(green, "green");
  expectQuadrant(blue, "blue");
  expectQuadrant(yellow, "yellow");
}

type QuadrantColour = "red" | "green" | "blue" | "yellow";

function expectOrientations(quadrants: number[][], expected: readonly QuadrantColour[]): void {
  for (const [index, colour] of expected.entries()) {
    const actual = quadrants[index];
    if (actual === undefined) throw new Error(`the image had no quadrant ${index} to read`);
    expectQuadrant(actual, colour);
  }
}

/** Press the export button, wait for the download it starts, and read its bytes. */
async function downloadExport(page: Page): Promise<{ bytes: Buffer; name: string }> {
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出裁切图片", exact: true }).click();
  const download = await downloading;
  const path = await download.path();
  if (path === null) throw new Error("the export produced no file to read");

  return { bytes: await readFile(path), name: download.suggestedFilename() };
}

test("the media Category, the page title and the sitemap name the Tool", async ({ page }) => {
  await page.goto(TOOL_PATH);

  await expect(page).toHaveTitle(`${TITLE} | ${SITE_NAME}`);
  await expect(page.getByRole("heading", { level: 1, name: TITLE, exact: true })).toBeVisible();
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", DESCRIPTION);

  await page.goto("/categories/media");
  const links = page.locator('[data-slot="site-main"] a[href^="/tools/"]');
  await expect(links).toHaveCount(2);
  await expect(links.nth(0)).toHaveAttribute("href", "/tools/cover-generator");
  await expect(links.nth(1)).toHaveAttribute("href", TOOL_PATH);
  await expect(links.nth(1)).toContainText("图片裁切");
  await expect(links.nth(1)).toContainText(
    "马库斯在整理现场照片时，将画面范围与图像方向列为首轮校订重点。裁切保留与记录有关的主体，旋转与翻转调整构图，确认比例后导出 PNG、JPEG 或 WebP，供后续编排使用。",
  );

  const sitemap = await page.request.get("/sitemap.xml");
  expect(sitemap.ok()).toBe(true);
  const xml = await sitemap.text();
  const locations = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => {
    const location = match[1];
    if (location === undefined) throw new Error(`the sitemap has an empty <loc>: ${match[0]}`);
    return new URL(location).pathname;
  });
  expect(locations).toContain(TOOL_PATH);
});

test("one JPEG goes in through 选择图片, and 导出裁切图片 downloads a PNG at its original pixels", async ({
  page,
  baseURL,
}) => {
  if (baseURL === undefined) throw new Error("the config sets no baseURL to compare against");
  const offSite = watchOffOrigin(page, new URL(baseURL).origin);
  const crashes: string[] = [];
  page.on("pageerror", (error) => crashes.push(error.message));

  await open(page);
  await expect(page.getByRole("heading", { level: 1, name: TITLE, exact: true })).toBeVisible();

  const pick = page.getByRole("button", { name: "选择图片", exact: true });
  await expect(pick).toBeVisible();

  const exportButton = page.getByRole("button", { name: "导出裁切图片", exact: true });
  await expect(exportButton).toBeDisabled();
  await expect(page.getByText("先选择图片。", { exact: true })).toBeVisible();

  // One input, with no `accept` filter and no `multiple`: the format is decided
  // by the bytes, and this Tool takes one picture at a time.
  const input = page.locator('input[type="file"]');
  await expect(input).toHaveCount(1);
  await expect(input).not.toHaveAttribute("accept");
  await expect(input).not.toHaveAttribute("multiple");

  const photo = await jpeg(page.context());
  await chooseWithButton(page, photo);

  await expect(page.getByText(photo.name, { exact: true })).toBeVisible();
  await expect(page.getByText("原图 320 × 200", { exact: true })).toBeVisible();
  await expect(exportButton).toBeEnabled();

  const frame = page.locator('[data-slot="cropper-frame"]');
  const picture = page.locator('[data-slot="cropper-picture"]');
  await expect(frame).toBeVisible();
  await expect(picture).toBeVisible();
  await expect(picture).toHaveJSProperty("naturalWidth", PHOTO_WIDTH);
  await expect(page.locator('[data-slot="cropper-crop-readout"]')).toHaveText(
    "裁切框 320 × 200 像素",
  );
  await expect(page.locator('[data-slot="cropper-zoom-readout"]')).toHaveCount(0);
  await expect(page.getByRole("button", { name: "缩小", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "放大", exact: true })).toHaveCount(0);

  const frameBox = await frame.boundingBox();
  const pictureBox = await picture.boundingBox();
  if (frameBox === null || pictureBox === null) {
    throw new Error("the crop frame or its picture has no box to measure");
  }
  expect(
    Math.abs(frameBox.width / frameBox.height - PHOTO_WIDTH / PHOTO_HEIGHT),
    "the crop frame has the picture's shape",
  ).toBeLessThan(0.01);
  expect(
    Math.abs(pictureBox.width - frameBox.width),
    "the picture fills its frame's width",
  ).toBeLessThanOrEqual(1);
  expect(
    Math.abs(pictureBox.height - frameBox.height),
    "the picture fills its frame's height",
  ).toBeLessThanOrEqual(1);

  const downloading = page.waitForEvent("download");
  await exportButton.click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("photo-裁切.png");

  const path = await download.path();
  if (path === null) throw new Error("the download produced no file to read");
  const bytes = await readFile(path);

  expect(readPngHeader(bytes)).toEqual({ width: PHOTO_WIDTH, height: PHOTO_HEIGHT });

  // The decoded pixels: the same shape, and the quadrants that prove the picture
  // really came from the chosen JPEG rather than from an empty canvas.
  const decoded = await decodePng(page.context(), bytes);
  expect({ width: decoded.width, height: decoded.height }).toEqual({
    width: PHOTO_WIDTH,
    height: PHOTO_HEIGHT,
  });
  const [red, green, blue, yellow] = decoded.quadrants;
  if (red === undefined || green === undefined || blue === undefined || yellow === undefined) {
    throw new Error("the decoded PNG had no quadrants to read");
  }
  expectQuadrant(red, "red");
  expectQuadrant(green, "green");
  expectQuadrant(blue, "blue");
  expectQuadrant(yellow, "yellow");

  const result = page.locator('[data-slot="cropper-result"]');
  await expect(result).toContainText("已生成 photo-裁切.png，320 × 200 像素，");
  const link = result.getByRole("link", { name: "下载", exact: true });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("download", "photo-裁切.png");
  expect(await link.getAttribute("href")).toMatch(/^blob:/);

  const downloadingAgain = page.waitForEvent("download");
  await link.click();
  const again = await downloadingAgain;
  expect(again.suggestedFilename()).toBe("photo-裁切.png");
  const againPath = await again.path();
  if (againPath === null) throw new Error("the download link produced no file to read");
  expect((await readFile(againPath)).equals(bytes), "下载 offers the same bytes again").toBe(true);

  expect(offSite, "requests off this origin").toEqual([]);
  expect(crashes, "uncaught errors and unhandled rejections").toEqual([]);
});

test("the workbench skeleton disables its side controls, then keeps the picture, controls and result in their toolbars", async ({
  page,
}) => {
  await open(page);
  const left = page.getByRole("complementary", { name: "左侧工具栏", exact: true });
  const centre = page.getByRole("region", { name: "工作区", exact: true });
  const right = page.getByRole("complementary", { name: "右侧工具栏", exact: true });

  await expect(left).toBeVisible();
  await expect(centre).toBeVisible();
  await expect(right).toBeVisible();

  const pick = centre.getByRole("button", { name: "选择图片", exact: true });
  await expect(pick).toBeVisible();
  await expect(left.getByRole("button", { name: "换一张", exact: true })).toHaveCount(0);

  const ratios = left.getByRole("radiogroup", { name: "常用比例", exact: true });
  await expect(ratios).toBeVisible();
  for (const name of [
    "自由",
    "1:1 头像",
    "3:4 小红书",
    "4:3 横图",
    "16:9 封面",
    "9:16 竖屏",
    "2:3 海报",
    "5:7 证件",
  ] as const) {
    await expect(ratios.getByRole("radio", { name, exact: true })).toBeDisabled();
  }
  for (const name of ["向左旋转 90°", "向右旋转 90°", "水平翻转", "垂直翻转"] as const) {
    await expect(left.getByRole("button", { name, exact: true })).toBeDisabled();
  }
  await expect(left.getByRole("switch", { name: "三分线", exact: true })).toBeDisabled();

  await expect(right.getByRole("switch", { name: "圆形头像", exact: true })).toBeDisabled();
  const width = right.getByLabel("导出宽度（像素）", { exact: true });
  await expect(width).toBeVisible();
  await expect(width).toBeDisabled();
  const formats = right.getByRole("radiogroup", { name: "导出格式", exact: true });
  for (const name of ["PNG", "JPEG", "WebP"] as const) {
    await expect(formats.getByRole("radio", { name, exact: true })).toBeDisabled();
  }
  await expect(right.getByRole("button", { name: "重置裁切", exact: true })).toBeDisabled();
  const exportButton = right.getByRole("button", { name: "导出裁切图片", exact: true });
  await expect(exportButton).toBeDisabled();
  const result = right.locator('[data-slot="cropper-result"]');
  await expect(result).toContainText("先选择图片。");

  const photo = await jpeg(page.context());
  await chooseWithButton(page, photo);

  await expect(centre.getByRole("application", { name: "裁切框", exact: true })).toBeVisible();
  await expect(centre.locator('[data-slot="cropper-crop-readout"]')).toBeVisible();
  await expect(left.getByText(photo.name, { exact: true })).toBeVisible();
  await expect(left.getByRole("button", { name: "换一张", exact: true })).toBeEnabled();
  await expect(left.getByRole("button", { name: "移除", exact: true })).toBeEnabled();
  await expect(ratios.getByRole("radio", { name: "自由", exact: true })).toBeEnabled();
  await expect(left.getByRole("button", { name: "向右旋转 90°", exact: true })).toBeEnabled();
  await expect(left.getByRole("switch", { name: "三分线", exact: true })).toBeEnabled();
  await expect(right.getByRole("heading", { name: "导出", exact: true })).toBeVisible();
  await expect(right.getByRole("switch", { name: "圆形头像", exact: true })).toBeEnabled();
  await expect(width).toBeEnabled();
  await expect(formats.getByRole("radio", { name: "PNG", exact: true })).toBeEnabled();
  await expect(right.getByRole("button", { name: "重置裁切", exact: true })).toBeEnabled();
  await expect(exportButton).toBeEnabled();

  const downloading = page.waitForEvent("download");
  await exportButton.click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("photo-裁切.png");
  await expect(result).toContainText("已生成 photo-裁切.png");
  await expect(result.getByRole("link", { name: "下载", exact: true })).toBeVisible();
  await expect(result.getByRole("link", { name: "下载", exact: true })).toBeInViewport();
});

async function readNarrowDomOrder(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const names = [
      "cropper-file-row",
      "cropper-message",
      "cropper-stage",
      "cropper-settings",
      "cropper-result",
    ];
    const nodes = names.map((name) => document.querySelector(`[data-slot="${name}"]`));
    return nodes.every((current, index) => {
      if (index === 0) return current !== null;
      const previous = nodes[index - 1];
      return (
        previous !== null &&
        previous !== undefined &&
        current !== null &&
        (previous.compareDocumentPosition(current) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
      );
    });
  });
}

test.describe("below 1280px the Image cropper keeps its stage-first column and pinned result row", () => {
  test.use({ viewport: { width: 1024, height: 900 } });

  test("the empty state has no workbench, loading orders file row, message, stage then settings, and the sticky result row stays in the viewport", async ({
    page,
  }) => {
    await open(page);
    await expect(page.locator('[data-slot="media-workbench"]')).toHaveCount(0);
    await expect(page.getByRole("complementary", { name: "左侧工具栏", exact: true })).toHaveCount(
      0,
    );
    await expect(page.locator('[data-slot="cropper-empty"]')).toBeVisible();
    await expect(page.getByRole("radiogroup", { name: "常用比例", exact: true })).toHaveCount(0);
    await expect(page.locator('[data-slot="cropper-file-row"]')).toHaveCount(0);

    const photo = await jpeg(page.context());
    await chooseWithButton(page, photo);
    await expect(page.locator('[data-slot="cropper-stage"]')).toBeVisible();
    await expect(page.locator('[data-slot="cropper-settings"]')).toBeVisible();

    expect(
      await readNarrowDomOrder(page),
      "the narrow DOM order is file row, message, stage, settings, result",
    ).toBe(true);

    const result = page.locator('[data-slot="cropper-result"]');
    await expect(result).toHaveCSS("position", "sticky");
    await expect(result).toBeInViewport();
    const exportButton = result.getByRole("button", { name: "导出裁切图片", exact: true });
    await expect(exportButton).toBeInViewport();

    await page.evaluate(() => window.scrollTo(0, 100000));
    expect(await page.evaluate(() => window.scrollY), "the narrow page scrolls").toBeGreaterThan(0);
    await expect(result).toBeInViewport();
    await expect(exportButton).toBeInViewport();

    const downloading = page.waitForEvent("download");
    await exportButton.click();
    const download = await downloading;
    expect(download.suggestedFilename()).toBe("photo-裁切.png");
    await expect(result).toContainText("已生成 photo-裁切.png");
    await expect(result.getByRole("link", { name: "下载", exact: true })).toBeInViewport();
  });

  test("at 900×600 the stage still precedes the settings and the sticky result row stays pinned", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 900, height: 600 });
    await open(page);
    await expect(page.locator('[data-slot="media-workbench"]')).toHaveCount(0);

    const photo = await jpeg(page.context());
    await chooseWithButton(page, photo);
    await expect(page.locator('[data-slot="cropper-stage"]')).toBeVisible();
    await expect(page.locator('[data-slot="cropper-settings"]')).toBeVisible();

    expect(
      await readNarrowDomOrder(page),
      "the stage still precedes the settings column and the sticky row follows it",
    ).toBe(true);

    const result = page.locator('[data-slot="cropper-result"]');
    await expect(result).toHaveCSS("position", "sticky");
    await expect(result).toBeInViewport();
    await page.evaluate(() => window.scrollTo(0, 100000));
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await expect(result).toBeInViewport();
  });
});

test("导出格式 is one single-select choice of three, PNG first, and 质量 belongs to JPEG and WebP", async ({
  page,
}) => {
  await open(page);
  const photo = await jpeg(page.context());
  await chooseWithButton(page, photo);

  const group = page.getByRole("radiogroup", { name: "导出格式" });
  await expect(group).toBeVisible();

  const pngChoice = group.getByRole("radio", { name: "PNG", exact: true });
  const jpegChoice = group.getByRole("radio", { name: "JPEG", exact: true });
  const webpChoice = group.getByRole("radio", { name: "WebP", exact: true });
  await expect(group.getByRole("radio")).toHaveCount(3);
  await expect(pngChoice).toHaveAttribute("aria-checked", "true");
  await expect(jpegChoice).toHaveAttribute("aria-checked", "false");
  await expect(webpChoice).toHaveAttribute("aria-checked", "false");

  // PNG has no quality to offer, so the row is not rendered at all.
  await expect(page.getByLabel("质量", { exact: true })).toHaveCount(0);

  // Tab reaches the checked item; the arrow keys move the focus and the choice.
  await page.getByRole("button", { name: "导出裁切图片", exact: true }).focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(pngChoice).toBeFocused();

  await page.keyboard.press("ArrowRight");
  await expect(jpegChoice).toHaveAttribute("aria-checked", "true");
  await expect(jpegChoice).toBeFocused();
  await expect(pngChoice).toHaveAttribute("aria-checked", "false");

  const quality = page.getByLabel("质量", { exact: true });
  await expect(quality).toBeVisible();
  await expect(quality).toHaveAttribute("type", "range");
  await expect(quality).toHaveAttribute("min", "0");
  await expect(quality).toHaveAttribute("max", "100");
  await expect(quality).toHaveValue("90");

  await page.keyboard.press("ArrowRight");
  await expect(webpChoice).toHaveAttribute("aria-checked", "true");
  await expect(quality).toBeVisible();

  await page.keyboard.press("ArrowLeft");
  await expect(jpegChoice).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("ArrowLeft");
  await expect(pngChoice).toHaveAttribute("aria-checked", "true");
  await expect(page.getByLabel("质量", { exact: true })).toHaveCount(0);
});

test("PNG, JPEG and WebP each download a valid file of that format at the crop's own pixels", async ({
  page,
}) => {
  await open(page);
  const photo = await jpeg(page.context());
  await chooseWithButton(page, photo);

  const group = page.getByRole("radiogroup", { name: "导出格式" });
  const outputs = [
    { label: "PNG", format: "png", extension: "png", mime: "image/png" },
    { label: "JPEG", format: "jpeg", extension: "jpeg", mime: "image/jpeg" },
    { label: "WebP", format: "webp", extension: "webp", mime: "image/webp" },
  ] as const;

  for (const output of outputs) {
    const choice = group.getByRole("radio", { name: output.label, exact: true });
    await choice.click();
    await expect(choice, output.label).toHaveAttribute("aria-checked", "true");

    const { bytes, name } = await downloadExport(page);

    expect(name, output.label).toBe(`photo-裁切.${output.extension}`);
    expect(readImageHeader(bytes), output.label).toEqual({
      format: output.format,
      width: PHOTO_WIDTH,
      height: PHOTO_HEIGHT,
    });

    const decoded = await decodeImage(page.context(), bytes, output.mime);
    expect({ width: decoded.width, height: decoded.height }, output.label).toEqual({
      width: PHOTO_WIDTH,
      height: PHOTO_HEIGHT,
    });
    expectQuadrants(decoded.quadrants);
  }
});

test("the quality slider starts at 90, only JPEG and WebP expose it, and a lower quality gives a smaller file at the same pixels", async ({
  page,
}) => {
  await open(page);
  const noise = await noisyPng(page.context());
  await chooseWithButton(page, noise);

  const group = page.getByRole("radiogroup", { name: "导出格式" });
  await group.getByRole("radio", { name: "JPEG", exact: true }).click();

  const quality = page.getByLabel("质量", { exact: true });
  await expect(quality).toHaveValue("90");

  const setQuality = async (value: number): Promise<void> => {
    await quality.fill(String(value));
  };

  const highJpeg = await downloadExport(page);
  await setQuality(20);
  await expect(quality).toHaveValue("20");
  const lowJpeg = await downloadExport(page);

  expect(
    lowJpeg.bytes.byteLength,
    "JPEG at quality 20 is not smaller than at the default 90",
  ).toBeLessThan(highJpeg.bytes.byteLength);

  const highJpegPixels = await decodeImage(page.context(), highJpeg.bytes, "image/jpeg");
  const lowJpegPixels = await decodeImage(page.context(), lowJpeg.bytes, "image/jpeg");
  expect({ width: highJpegPixels.width, height: highJpegPixels.height }).toEqual({
    width: 320,
    height: 200,
  });
  expect({ width: lowJpegPixels.width, height: lowJpegPixels.height }).toEqual({
    width: highJpegPixels.width,
    height: highJpegPixels.height,
  });

  // The slider's value survives a format switch, and WebP takes it too.
  await group.getByRole("radio", { name: "WebP", exact: true }).click();
  await expect(quality).toHaveValue("20");
  const lowWebp = await downloadExport(page);
  await setQuality(90);
  await expect(quality).toHaveValue("90");
  const highWebp = await downloadExport(page);

  expect(lowWebp.bytes.byteLength, "WebP at quality 20 is not smaller than at 90").toBeLessThan(
    highWebp.bytes.byteLength,
  );

  const highWebpPixels = await decodeImage(page.context(), highWebp.bytes, "image/webp");
  const lowWebpPixels = await decodeImage(page.context(), lowWebp.bytes, "image/webp");
  expect({ width: highWebpPixels.width, height: highWebpPixels.height }).toEqual({
    width: 320,
    height: 200,
  });
  expect({ width: lowWebpPixels.width, height: lowWebpPixels.height }).toEqual({
    width: highWebpPixels.width,
    height: highWebpPixels.height,
  });
});

for (const source of [
  { format: "png", label: "PNG" },
  { format: "webp", label: "WebP" },
] as const) {
  test(`a transparent ${source.label} keeps its alpha in PNG and WebP, and turns pure white in JPEG`, async ({
    page,
  }) => {
    await open(page);
    const fixture = await transparentImage(page.context(), source.format);
    await chooseWithButton(page, fixture);

    const group = page.getByRole("radiogroup", { name: "导出格式" });
    const outputs = [
      { label: "PNG", extension: "png", mime: "image/png", alpha: true },
      { label: "WebP", extension: "webp", mime: "image/webp", alpha: true },
      { label: "JPEG", extension: "jpeg", mime: "image/jpeg", alpha: false },
    ] as const;

    for (const output of outputs) {
      const choice = group.getByRole("radio", { name: output.label, exact: true });
      await choice.click();
      await expect(choice, output.label).toHaveAttribute("aria-checked", "true");

      const { bytes, name } = await downloadExport(page);
      expect(name, output.label).toBe(`half-transparent-裁切.${output.extension}`);

      const decoded = await decodeImage(page.context(), bytes, output.mime);
      expect({ width: decoded.width, height: decoded.height }, output.label).toEqual({
        width: 64,
        height: 48,
      });

      const [topLeft, topRight, bottomLeft] = decoded.quadrants;
      if (topLeft === undefined || topRight === undefined || bottomLeft === undefined) {
        throw new Error("the decoded image had no quadrants to read");
      }

      if (output.alpha) {
        expect(topLeft[3], `${output.label} lost the transparent left half`).toBe(0);
        expect(bottomLeft[3], `${output.label} lost the transparent left half`).toBe(0);
        expect(topRight[3], `${output.label} lost the opaque red half`).toBe(255);
      } else {
        expect(topLeft, "JPEG did not flatten transparency to pure white").toEqual([
          255, 255, 255, 255,
        ]);
        expect(bottomLeft, "JPEG did not flatten transparency to pure white").toEqual([
          255, 255, 255, 255,
        ]);
        expect(topRight[3]).toBe(255);
      }
      expect(topRight[0], `${output.label} lost the red half`).toBeGreaterThan(200);
    }
  });
}

test("drag, 换一张, 移除 and paste load and clear the picture by the same path", async ({
  page,
}) => {
  await open(page);
  await expect(page.getByText("拖入图片，或粘贴剪贴板里的图片。", { exact: true })).toBeVisible();

  const dropped = await jpeg(page.context(), { name: "dropped.jpg" });
  await dropFiles(page, [dropped]);
  await expect(page.getByText("dropped.jpg", { exact: true })).toBeVisible();
  await expect(page.getByText("原图 320 × 200", { exact: true })).toBeVisible();

  const replacement = await jpeg(page.context(), {
    width: 240,
    height: 180,
    name: "replacement.jpg",
  });
  await chooseWithButton(page, replacement, "换一张");
  await expect(page.getByText("replacement.jpg", { exact: true })).toBeVisible();
  await expect(page.getByText("原图 240 × 180", { exact: true })).toBeVisible();
  await expect(page.getByText("dropped.jpg", { exact: true })).toHaveCount(0);

  await page.getByRole("button", { name: "移除", exact: true }).click();
  await expect(page.getByRole("button", { name: "选择图片", exact: true })).toBeVisible();
  await expect(page.getByText("先选择图片。", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "导出裁切图片", exact: true })).toBeDisabled();
  await expect(page.getByText("replacement.jpg", { exact: true })).toHaveCount(0);

  // A JPEG renamed to .png and declared as image/png is still a JPEG: the bytes decide.
  const renamed = {
    ...(await jpeg(page.context(), { width: 180, height: 180, name: "renamed.png" })),
    mimeType: "image/png",
  };
  await pasteFiles(page, [renamed]);
  await expect(page.getByText("renamed.png", { exact: true })).toBeVisible();
  await expect(page.getByText("原图 180 × 180", { exact: true })).toBeVisible();
  await expect(page.locator('[data-slot="cropper-picture"]')).toBeVisible();
});

type EditorSnapshot = {
  crop: { width: number; height: number };
  ratio: string;
  circle: string | null;
  format: string;
  width: string;
  quality: string;
  frame: CropperBox;
  picture: CropperBox;
  result: string;
};

async function readEditorSnapshot(page: Page): Promise<EditorSnapshot> {
  const boxes = await cropperBoxes(page);
  const relative = (box: CropperBox): CropperBox => ({
    x: box.x - boxes.stage.x,
    y: box.y - boxes.stage.y,
    width: box.width,
    height: box.height,
  });

  return {
    crop: await readCropSize(page),
    ratio: await page
      .getByRole("radiogroup", { name: "常用比例" })
      .getByRole("radio", { checked: true })
      .innerText(),
    circle: await page
      .getByRole("switch", { name: "圆形头像", exact: true })
      .getAttribute("aria-checked"),
    format: await page
      .getByRole("radiogroup", { name: "导出格式" })
      .getByRole("radio", { checked: true })
      .innerText(),
    width: await page.getByLabel("导出宽度（像素）", { exact: true }).inputValue(),
    quality: await page.getByLabel("质量", { exact: true }).inputValue(),
    frame: relative(boxes.frame),
    picture: relative(boxes.picture),
    result: await page.locator('[data-slot="cropper-result"]').innerText(),
  };
}

async function expectFreshPicture(
  page: Page,
  picture: { name: string; width: number; height: number },
): Promise<void> {
  await expect(page.getByText(picture.name, { exact: true })).toBeVisible();
  await expect(
    page.getByText(`原图 ${picture.width} × ${picture.height}`, { exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("radiogroup", { name: "常用比例" })
      .getByRole("radio", { name: "自由", exact: true }),
  ).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("switch", { name: "圆形头像", exact: true })).toHaveAttribute(
    "aria-checked",
    "false",
  );
  await expect(
    page
      .getByRole("radiogroup", { name: "导出格式" })
      .getByRole("radio", { name: "PNG", exact: true }),
  ).toHaveAttribute("aria-checked", "true");
  await expect(page.getByLabel("质量", { exact: true })).toHaveCount(0);

  const width = page.getByLabel("导出宽度（像素）", { exact: true });
  await expect(width).toHaveValue("");
  await expect(width).toHaveAttribute("placeholder", String(picture.width));

  expect(await readCropSize(page)).toEqual({ width: picture.width, height: picture.height });
  await expect(page.locator('[data-slot="cropper-zoom-readout"]')).toHaveCount(0);
  expectOrientations(await readRenderedQuadrants(page), ["red", "green", "blue", "yellow"]);

  const boxes = await cropperBoxes(page);
  expectNear(boxes.picture.x, boxes.stage.x, "a fresh picture starts at the stage's left");
  expectNear(boxes.picture.y, boxes.stage.y, "a fresh picture starts at the stage's top");
  expectNear(boxes.picture.width, boxes.stage.width, "a fresh picture fills the stage's width");
  expectNear(boxes.picture.height, boxes.stage.height, "a fresh picture fills the stage's height");
  expectNear(boxes.frame.x, boxes.stage.x, "a fresh frame starts at the picture's left");
  expectNear(boxes.frame.y, boxes.stage.y, "a fresh frame starts at the picture's top");
  expectNear(boxes.frame.width, boxes.stage.width, "a fresh frame is the whole picture's width");
  expectNear(boxes.frame.height, boxes.stage.height, "a fresh frame is the whole picture's height");

  await expect(
    page.locator('[data-slot="cropper-result"]').getByRole("link", { name: "下载", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator('[data-slot="cropper-result"]')).not.toContainText("已生成");
}

test("an accepted replacement starts clean: every edit returns to its default", async ({
  page,
}) => {
  test.setTimeout(240_000);
  await open(page);
  const photo = await jpeg(page.context());
  await chooseWithButton(page, photo);

  const ratios = page.getByRole("radiogroup", { name: "常用比例" });
  const formats = page.getByRole("radiogroup", { name: "导出格式" });
  const width = page.getByLabel("导出宽度（像素）", { exact: true });
  const quality = page.getByLabel("质量", { exact: true });
  const circle = page.getByRole("switch", { name: "圆形头像", exact: true });

  await ratios.getByRole("radio", { name: "3:4 小红书", exact: true }).click();
  await dragBy(page, page.getByRole("button", { name: "右下角手柄", exact: true }), -48, -28);
  await page.getByRole("button", { name: "向右旋转 90°", exact: true }).click();
  await page.getByRole("button", { name: "水平翻转", exact: true }).click();
  await dragBy(page, page.locator('[data-slot="cropper-frame"]'), 18, 10);
  await circle.click();
  await formats.getByRole("radio", { name: "JPEG", exact: true }).click();
  await width.fill("640");
  await quality.fill("40");

  await expect(circle).toHaveAttribute("aria-checked", "true");
  await expect(ratios.getByRole("radio", { name: "1:1 头像", exact: true })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await expect(formats.getByRole("radio", { name: "JPEG", exact: true })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await expect(width).toHaveValue("640");
  await expect(quality).toHaveValue("40");

  await downloadExport(page);
  const resultLink = page
    .locator('[data-slot="cropper-result"]')
    .getByRole("link", { name: "下载", exact: true });
  await expect(resultLink).toBeVisible();

  const replacement = await jpeg(page.context(), {
    width: 240,
    height: 180,
    name: "clean.jpg",
  });
  await chooseWithButton(page, replacement, "换一张");
  await expectFreshPicture(page, { name: "clean.jpg", width: 240, height: 180 });

  // PNG hides the quality row; switching to JPEG shows the default 90.
  await formats.getByRole("radio", { name: "JPEG", exact: true }).click();
  await expect(page.getByLabel("质量", { exact: true })).toHaveValue("90");

  // A dropped and a pasted replacement are accepted imports too, and also start clean.
  await width.fill("500");
  const dropped = await jpeg(page.context(), { width: 96, height: 72, name: "dropped-again.jpg" });
  await dropFiles(page, [dropped]);
  await expectFreshPicture(page, { name: "dropped-again.jpg", width: 96, height: 72 });

  await page.getByLabel("导出宽度（像素）", { exact: true }).fill("500");
  const pasted = await jpeg(page.context(), { width: 120, height: 90, name: "pasted-again.jpg" });
  await pasteFiles(page, [pasted]);
  await expectFreshPicture(page, { name: "pasted-again.jpg", width: 120, height: 90 });
});

test("a refused replacement leaves every edit and its result untouched, and 移除 starts the next picture clean", async ({
  page,
}) => {
  test.setTimeout(240_000);
  await open(page);
  const photo = await jpeg(page.context(), { name: "kept.jpg" });
  await chooseWithButton(page, photo);

  const ratios = page.getByRole("radiogroup", { name: "常用比例" });
  const formats = page.getByRole("radiogroup", { name: "导出格式" });
  const width = page.getByLabel("导出宽度（像素）", { exact: true });
  const circle = page.getByRole("switch", { name: "圆形头像", exact: true });

  await ratios.getByRole("radio", { name: "3:4 小红书", exact: true }).click();
  await dragBy(page, page.getByRole("button", { name: "右下角手柄", exact: true }), -40, -24);
  await page.getByRole("button", { name: "向右旋转 90°", exact: true }).click();
  await page.getByRole("button", { name: "垂直翻转", exact: true }).click();
  await dragBy(page, page.locator('[data-slot="cropper-frame"]'), 18, 10);
  await circle.click();
  await formats.getByRole("radio", { name: "WebP", exact: true }).click();
  await width.fill("640");
  await page.getByLabel("质量", { exact: true }).fill("35");

  await downloadExport(page);
  const resultLink = page
    .locator('[data-slot="cropper-result"]')
    .getByRole("link", { name: "下载", exact: true });
  await expect(resultLink).toBeVisible();

  const before = await readEditorSnapshot(page);
  const beforeQuadrants = await readRenderedQuadrants(page);
  const message = page.locator('[data-slot="cropper-message"]');

  const kept = async (sentence: string): Promise<void> => {
    await expect(message).toHaveText(sentence);
    expect(await readEditorSnapshot(page)).toEqual(before);
  };

  await dropFiles(page, [
    { name: "notes.png", mimeType: "image/png", buffer: Buffer.from("not an image", "utf8") },
  ]);
  await kept("这个文件不是图片，换一个再试。");

  await dropFiles(page, [
    { name: "loop.gif", mimeType: "image/gif", buffer: Buffer.from("GIF89a\0\0\0\0", "latin1") },
  ]);
  await kept("这个格式的图片暂时不支持，请换成 JPEG、PNG 或 WebP 的图片。");

  await dropFiles(page, [{ name: "broken.png", mimeType: "image/png", buffer: pngHeader(10, 10) }]);
  await kept("这张图片已经损坏，读不出来，换一张再试。");

  await dropFiles(page, [
    { name: "panorama.png", mimeType: "image/png", buffer: pngHeader(10_000, 5000) },
  ]);
  await kept("这张图有 10000 × 5000 像素，上限是 4000 万。");

  await dropFiles(page, [{ name: "loop.png", mimeType: "image/png", buffer: apng() }]);
  await kept("这张图是动图，只能裁静态图。");

  await dropFiles(page, [{ name: "loop.webp", mimeType: "image/webp", buffer: animatedWebp() }]);
  await kept("这张图是动图，只能裁静态图。");

  const huge = Buffer.concat([photo.buffer, Buffer.alloc(21 * 1024 * 1024 - photo.buffer.length)]);
  await page
    .locator('input[type="file"]')
    .setInputFiles({ name: "huge.jpg", mimeType: "image/jpeg", buffer: huge });
  await kept("这个文件有 21 MB，上限是 20 MB。");

  expect(
    await readRenderedQuadrants(page),
    "the refusals left the preview's orientation as it was",
  ).toEqual(beforeQuadrants);

  await page.getByRole("button", { name: "移除", exact: true }).click();
  await expect(page.getByRole("button", { name: "选择图片", exact: true })).toBeVisible();
  await expect(page.getByText("先选择图片。", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "导出裁切图片", exact: true })).toBeDisabled();
  await expect(
    page.locator('[data-slot="cropper-result"]').getByRole("link", { name: "下载", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator('[data-slot="cropper-result"]')).not.toContainText("已生成");
  await expect(page.getByText("kept.jpg", { exact: true })).toHaveCount(0);
  await expect(page.locator('[data-slot="cropper-stage"]')).toHaveCount(0);

  const afterRemove = await png(page.context(), {
    width: 120,
    height: 80,
    name: "after-remove.png",
  });
  await pasteFiles(page, [afterRemove]);
  await expectFreshPicture(page, { name: "after-remove.png", width: 120, height: 80 });
  await formats.getByRole("radio", { name: "JPEG", exact: true }).click();
  await expect(page.getByLabel("质量", { exact: true })).toHaveValue("90");
});

test("several dropped or pasted files take the first and say so; a refused first hides the rest", async ({
  page,
}) => {
  await open(page);
  const first = await jpeg(page.context(), { name: "first.jpg" });
  const second = await jpeg(page.context(), { width: 120, height: 90, name: "second.jpg" });
  const message = page.locator('[data-slot="cropper-message"]');

  await pasteFiles(page, [first, second]);
  await expect(page.getByText("first.jpg", { exact: true })).toBeVisible();
  await expect(message).toHaveText("一次只能裁一张，已取第一张。");
  await expect(page.getByText("second.jpg", { exact: true })).toHaveCount(0);

  await page.getByRole("button", { name: "移除", exact: true }).click();
  const notes = {
    name: "notes.png",
    mimeType: "image/png",
    buffer: Buffer.from("not an image", "utf8"),
  };
  await dropFiles(page, [notes, second]);
  await expect(message).toHaveText("这个文件不是图片，换一个再试。");
  await expect(page.getByText("一次只能裁一张，已取第一张。", { exact: true })).toHaveCount(0);
  await expect(page.getByText("second.jpg", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "选择图片", exact: true })).toBeVisible();

  await dropFiles(page, [first, second]);
  await expect(page.getByText("first.jpg", { exact: true })).toBeVisible();
  await expect(message).toHaveText("一次只能裁一张，已取第一张。");
});

test("real PNG and WebP pictures load by their bytes and draw their pixels", async ({ page }) => {
  await open(page);

  const stillPng = await png(page.context(), { name: "still.png", width: 120, height: 80 });
  await chooseWithButton(page, stillPng);
  await expect(page.getByText("still.png", { exact: true })).toBeVisible();
  await expect(page.getByText("原图 120 × 80", { exact: true })).toBeVisible();
  const pngPreview = await readPreviewQuadrants(page, { width: 120, height: 80 });
  const [pngRed, pngGreen, pngBlue, pngYellow] = pngPreview;
  if (!pngRed || !pngGreen || !pngBlue || !pngYellow) {
    throw new Error("the PNG preview had no quadrants to read");
  }
  expectQuadrant(pngRed, "red");
  expectQuadrant(pngGreen, "green");
  expectQuadrant(pngBlue, "blue");
  expectQuadrant(pngYellow, "yellow");

  const stillWebp = await webp(page.context(), { name: "still.webp", width: 90, height: 60 });
  await dropFiles(page, [stillWebp]);
  await expect(page.getByText("still.webp", { exact: true })).toBeVisible();
  await expect(page.getByText("原图 90 × 60", { exact: true })).toBeVisible();
  const webpPreview = await readPreviewQuadrants(page, { width: 90, height: 60 });
  const [webpRed, webpGreen, webpBlue, webpYellow] = webpPreview;
  if (!webpRed || !webpGreen || !webpBlue || !webpYellow) {
    throw new Error("the WebP preview had no quadrants to read");
  }
  expectQuadrant(webpRed, "red");
  expectQuadrant(webpGreen, "green");
  expectQuadrant(webpBlue, "blue");
  expectQuadrant(webpYellow, "yellow");
});

test("every refusal has its own sentence and a refused replacement leaves the picture and export alone", async ({
  page,
}) => {
  await open(page);
  const photo = await jpeg(page.context(), { name: "kept.jpg" });
  await chooseWithButton(page, photo);
  await expect(page.getByText("kept.jpg", { exact: true })).toBeVisible();

  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出裁切图片", exact: true }).click();
  await downloading;
  const link = page
    .locator('[data-slot="cropper-result"]')
    .getByRole("link", { name: "下载", exact: true });
  await expect(link).toBeVisible();

  const message = page.locator('[data-slot="cropper-message"]');
  const kept = async (sentence: string) => {
    await expect(message).toHaveText(sentence);
    await expect(page.getByText("kept.jpg", { exact: true })).toBeVisible();
    await expect(page.getByText("原图 320 × 200", { exact: true })).toBeVisible();
    await expect(link).toBeVisible();
  };

  await dropFiles(page, [
    { name: "notes.png", mimeType: "image/png", buffer: Buffer.from("not an image", "utf8") },
  ]);
  await kept("这个文件不是图片，换一个再试。");

  await dropFiles(page, [
    { name: "loop.gif", mimeType: "image/gif", buffer: Buffer.from("GIF89a\0\0\0\0", "latin1") },
  ]);
  await kept("这个格式的图片暂时不支持，请换成 JPEG、PNG 或 WebP 的图片。");

  await dropFiles(page, [{ name: "broken.png", mimeType: "image/png", buffer: pngHeader(10, 10) }]);
  await kept("这张图片已经损坏，读不出来，换一张再试。");

  await dropFiles(page, [
    { name: "panorama.png", mimeType: "image/png", buffer: pngHeader(10_000, 5000) },
  ]);
  await kept("这张图有 10000 × 5000 像素，上限是 4000 万。");

  await dropFiles(page, [{ name: "loop.png", mimeType: "image/png", buffer: apng() }]);
  await kept("这张图是动图，只能裁静态图。");

  await dropFiles(page, [{ name: "loop.webp", mimeType: "image/webp", buffer: animatedWebp() }]);
  await kept("这张图是动图，只能裁静态图。");

  const huge = Buffer.concat([photo.buffer, Buffer.alloc(21 * 1024 * 1024 - photo.buffer.length)]);
  await page
    .locator('input[type="file"]')
    .setInputFiles({ name: "huge.jpg", mimeType: "image/jpeg", buffer: huge });
  await kept("这个文件有 21 MB，上限是 20 MB。");

  const replacement = await jpeg(page.context(), {
    width: 120,
    height: 90,
    name: "replacement.jpg",
  });
  await dropFiles(page, [replacement]);
  await expect(page.getByText("replacement.jpg", { exact: true })).toBeVisible();
  await expect(link).toHaveCount(0);
});

test("while a file is read the page shows 正在读取… and then the picture", async ({ page }) => {
  await open(page);

  const photo = await jpeg(page.context(), { name: "slow.jpg" });
  await dropFiles(page, [photo], 200);
  await expect(page.getByText("正在读取…", { exact: true })).toBeVisible();
  await expect(page.getByText("slow.jpg", { exact: true })).toBeVisible();
  await expect(page.getByText("正在读取…", { exact: true })).toHaveCount(0);
});

test("移除 cancels a replacement read still in flight", async ({ page }) => {
  test.setTimeout(60_000);
  await open(page);
  const photo = await jpeg(page.context(), { name: "kept.jpg" });
  await chooseWithButton(page, photo);
  await expect(page.getByText("kept.jpg", { exact: true })).toBeVisible();

  const late = await jpeg(page.context(), { width: 240, height: 180, name: "late.jpg" });
  await dropFiles(page, [late], 500);
  await expect(page.getByText("正在读取…", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "移除", exact: true }).click();
  await expect(page.getByRole("button", { name: "选择图片", exact: true })).toBeVisible();
  await expect(page.getByText("正在读取…", { exact: true })).toHaveCount(0);

  await page.waitForTimeout(800);
  await expect(page.getByRole("button", { name: "选择图片", exact: true })).toBeVisible();
  await expect(page.getByText("late.jpg", { exact: true })).toHaveCount(0);
  await expect(page.locator('[data-slot="cropper-stage"]')).toHaveCount(0);
  await expect(page.getByText("正在读取…", { exact: true })).toHaveCount(0);
});

test("an EXIF-oriented JPEG is shown upright at its upright size and exports upright", async ({
  page,
}) => {
  await open(page);
  const base = await jpeg(page.context(), { width: 320, height: 200, name: "portrait.jpg" });
  const oriented = { ...base, buffer: withExifOrientation(base.buffer, 6) };
  await chooseWithButton(page, oriented);

  await expect(page.getByText("portrait.jpg", { exact: true })).toBeVisible();
  await expect(page.getByText("原图 200 × 320", { exact: true })).toBeVisible();

  const frameBox = await page.locator('[data-slot="cropper-frame"]').boundingBox();
  if (frameBox === null) throw new Error("the crop frame has no box to measure");
  expect(
    Math.abs(frameBox.width / frameBox.height - 200 / 320),
    "the crop frame has the upright picture's shape",
  ).toBeLessThan(0.01);

  const preview = await readPreviewQuadrants(page, { width: 200, height: 320 });
  const [topLeft, topRight, bottomLeft, bottomRight] = preview;
  if (!topLeft || !topRight || !bottomLeft || !bottomRight) {
    throw new Error("the preview had no quadrants to read");
  }
  expectQuadrant(topLeft, "blue");
  expectQuadrant(topRight, "red");
  expectQuadrant(bottomLeft, "yellow");
  expectQuadrant(bottomRight, "green");

  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出裁切图片", exact: true }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("portrait-裁切.png");
  const path = await download.path();
  if (path === null) throw new Error("the download produced no file to read");
  const bytes = await readFile(path);
  expect(readPngHeader(bytes)).toEqual({ width: 200, height: 320 });

  const decoded = await decodePng(page.context(), bytes);
  const [exportedTopLeft, exportedTopRight, exportedBottomLeft, exportedBottomRight] =
    decoded.quadrants;
  if (!exportedTopLeft || !exportedTopRight || !exportedBottomLeft || !exportedBottomRight) {
    throw new Error("the decoded PNG had no quadrants to read");
  }
  expectQuadrant(exportedTopLeft, "blue");
  expectQuadrant(exportedTopRight, "red");
  expectQuadrant(exportedBottomLeft, "yellow");
  expectQuadrant(exportedBottomRight, "green");
});

test("导出宽度 scales the PNG to the entered width and explains every refused size", async ({
  page,
  baseURL,
}) => {
  if (baseURL === undefined) throw new Error("the config sets no baseURL to compare against");
  const offSite = watchOffOrigin(page, new URL(baseURL).origin);
  const crashes: string[] = [];
  page.on("pageerror", (error) => crashes.push(error.message));

  await open(page);
  const width = page.getByLabel("导出宽度（像素）", { exact: true });
  const hint = page.getByText("留空用裁切框的原尺寸。", { exact: true });
  const exportButton = page.getByRole("button", { name: "导出裁切图片", exact: true });

  const photo = await jpeg(page.context());
  await chooseWithButton(page, photo);

  await expect(width).toBeVisible();
  await expect(width).toHaveAttribute("inputmode", "numeric");
  await expect(width).toHaveAttribute("placeholder", "320");
  await expect(width).toHaveValue("");
  await expect(hint).toBeVisible();
  await expect(exportButton).toBeEnabled();

  // A width larger than the crop upscales without a warning.
  await width.fill("640");
  await expect(exportButton).toBeEnabled();
  const downloading = page.waitForEvent("download");
  await exportButton.click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("photo-裁切.png");
  const path = await download.path();
  if (path === null) throw new Error("the download produced no file to read");
  const bytes = await readFile(path);
  expect(readPngHeader(bytes)).toEqual({ width: 640, height: 400 });

  const decoded = await decodePng(page.context(), bytes);
  expect({ width: decoded.width, height: decoded.height }).toEqual({ width: 640, height: 400 });
  const [red, green, blue, yellow] = decoded.quadrants;
  if (red === undefined || green === undefined || blue === undefined || yellow === undefined) {
    throw new Error("the decoded PNG had no quadrants to read");
  }
  expectQuadrant(red, "red");
  expectQuadrant(green, "green");
  expectQuadrant(blue, "blue");
  expectQuadrant(yellow, "yellow");
  await expect(page.locator('[data-slot="cropper-result"]')).toContainText(
    "已生成 photo-裁切.png，640 × 400 像素，",
  );

  // 123 × 200 ÷ 320 = 76.875, so the height follows the crop's shape and rounds to 77.
  await width.fill("123");
  const downloadingRounded = page.waitForEvent("download");
  await exportButton.click();
  const rounded = await downloadingRounded;
  const roundedPath = await rounded.path();
  if (roundedPath === null) throw new Error("the scaled download produced no file to read");
  expect(readPngHeader(await readFile(roundedPath))).toEqual({ width: 123, height: 77 });

  for (const invalid of ["12.5", "0", "-4", "8193", "wide"]) {
    await width.fill(invalid);
    await expect(exportButton, invalid).toBeDisabled();
    await expect(page.getByText("宽度要在 1 到 8192 之间。", { exact: true })).toBeVisible();
    await expect(width).toHaveAttribute("aria-invalid", "true");
  }

  await width.fill("8192");
  await expect(exportButton).toBeDisabled();
  await expect(page.getByText("导出图不能超过 4000 万像素。", { exact: true })).toBeVisible();
  await expect(page.getByText("宽度要在 1 到 8192 之间。", { exact: true })).toHaveCount(0);

  await width.fill("");
  await expect(exportButton).toBeEnabled();
  await expect(page.getByText("导出图不能超过 4000 万像素。", { exact: true })).toHaveCount(0);

  expect(offSite, "requests off this origin").toEqual([]);
  expect(crashes, "uncaught errors and unhandled rejections").toEqual([]);
});

test("导出宽度 refuses an output whose side would pass 8192 pixels", async ({ page }) => {
  await open(page);
  const photo = await jpeg(page.context(), { width: 200, height: 320 });
  await chooseWithButton(page, photo);

  const width = page.getByLabel("导出宽度（像素）", { exact: true });
  const exportButton = page.getByRole("button", { name: "导出裁切图片", exact: true });
  await expect(width).toHaveAttribute("placeholder", "200");

  // 8192 × 320 ÷ 200 = 13107.2 pixels high, past the side limit.
  await width.fill("8192");
  await expect(exportButton).toBeDisabled();
  await expect(page.getByText("导出图的边长不能超过 8192 像素。", { exact: true })).toBeVisible();
  await expect(page.getByText("导出图不能超过 4000 万像素。", { exact: true })).toHaveCount(0);

  await width.fill("300");
  await expect(exportButton).toBeEnabled();
  await expect(page.getByText("导出图的边长不能超过 8192 像素。", { exact: true })).toHaveCount(0);
});

const RATIO_LABELS = [
  "自由",
  "1:1 头像",
  "3:4 小红书",
  "4:3 横图",
  "16:9 封面",
  "9:16 竖屏",
  "2:3 海报",
  "5:7 证件",
] as const;

test("常用比例 is one single-select ToggleGroup with the seven fixed ratios beside 自由", async ({
  page,
}) => {
  await open(page);
  const photo = await jpeg(page.context());
  await chooseWithButton(page, photo);

  const group = page.getByRole("radiogroup", { name: "常用比例" });
  await expect(group).toBeVisible();
  const radios = group.getByRole("radio");
  await expect(radios).toHaveCount(RATIO_LABELS.length);

  for (const [index, label] of RATIO_LABELS.entries()) {
    const radio = group.getByRole("radio", { name: label, exact: true });
    await expect(radio, label).toBeVisible();
    await expect(radio, label).toHaveAttribute("aria-checked", index === 0 ? "true" : "false");
  }

  // The checked item is the group's one Tab stop, and the arrows move the choice and wrap.
  await group.getByRole("radio", { name: "自由", exact: true }).focus();
  await page.keyboard.press("ArrowLeft");
  const last = group.getByRole("radio", { name: "5:7 证件", exact: true });
  await expect(last).toHaveAttribute("aria-checked", "true");
  await expect(last).toBeFocused();
  await page.keyboard.press("ArrowRight");
  const free = group.getByRole("radio", { name: "自由", exact: true });
  await expect(free).toHaveAttribute("aria-checked", "true");
  await expect(free).toBeFocused();
});

test("a ratio choice reshapes the frame and its export around the same centre and area, and 自由 keeps that size", async ({
  page,
}) => {
  await open(page);
  const photo = await jpeg(page.context());
  await chooseWithButton(page, photo);

  const group = page.getByRole("radiogroup", { name: "常用比例" });
  const free = group.getByRole("radio", { name: "自由", exact: true });
  const portrait = group.getByRole("radio", { name: "3:4 小红书", exact: true });
  const landscape = group.getByRole("radio", { name: "4:3 横图", exact: true });

  expect(await readCropSize(page)).toEqual({ width: PHOTO_WIDTH, height: PHOTO_HEIGHT });

  await portrait.click();
  await expect(portrait).toHaveAttribute("aria-checked", "true");
  await expect(free).toHaveAttribute("aria-checked", "false");
  expect(await readCropSize(page)).toEqual({ width: 150, height: 200 });

  const portraitFrame = await page.locator('[data-slot="cropper-frame"]').boundingBox();
  const stage = await page.locator('[data-slot="cropper-stage-view"]').boundingBox();
  if (portraitFrame === null || stage === null) throw new Error("the stage or frame has no box");
  expect(
    Math.abs(portraitFrame.width / portraitFrame.height - 3 / 4),
    "the stage draws the 3:4 frame",
  ).toBeLessThan(0.01);
  expect(
    Math.abs(
      (portraitFrame.x + portraitFrame.width / 2 - (stage.x + stage.width / 2)) /
        (stage.width / PHOTO_WIDTH),
    ),
    "the ratio switch keeps the frame's centre",
  ).toBeLessThan(1);

  const portraitExport = await downloadExport(page);
  expect(portraitExport.name).toBe("photo-裁切.png");
  expect(readPngHeader(portraitExport.bytes)).toEqual({ width: 150, height: 200 });
  const portraitDecoded = await decodePng(page.context(), portraitExport.bytes);
  expectQuadrants(portraitDecoded.quadrants);

  await landscape.click();
  await expect(landscape).toHaveAttribute("aria-checked", "true");
  expect(await readCropSize(page)).toEqual({ width: 200, height: 150 });

  const landscapeFrame = await page.locator('[data-slot="cropper-frame"]').boundingBox();
  if (landscapeFrame === null) throw new Error("the landscape frame has no box");
  expect(
    Math.abs(landscapeFrame.width / landscapeFrame.height - 4 / 3),
    "the stage draws the 4:3 frame",
  ).toBeLessThan(0.01);
  expect(
    Math.abs(
      (landscapeFrame.x + landscapeFrame.width / 2 - (stage.x + stage.width / 2)) /
        (stage.width / PHOTO_WIDTH),
    ),
    "the 4:3 switch keeps the centre and its area",
  ).toBeLessThan(1);

  const landscapeExport = await downloadExport(page);
  expect(readPngHeader(landscapeExport.bytes)).toEqual({ width: 200, height: 150 });
  const landscapeDecoded = await decodePng(page.context(), landscapeExport.bytes);
  expectQuadrants(landscapeDecoded.quadrants);

  await free.click();
  await expect(free).toHaveAttribute("aria-checked", "true");
  expect(await readCropSize(page)).toEqual({ width: 200, height: 150 });
  const freedFrame = await page.locator('[data-slot="cropper-frame"]').boundingBox();
  if (freedFrame === null) throw new Error("the freed frame has no box");
  expect(
    Math.abs(freedFrame.width - landscapeFrame.width) <= 1 &&
      Math.abs(freedFrame.height - landscapeFrame.height) <= 1 &&
      Math.abs(freedFrame.x - landscapeFrame.x) <= 1 &&
      Math.abs(freedFrame.y - landscapeFrame.y) <= 1,
    "自由 releases the link without resizing the frame",
  ).toBe(true);

  const freeExport = await downloadExport(page);
  expect(readPngHeader(freeExport.bytes)).toEqual({ width: 200, height: 150 });
});

test("圆形头像 locks the ratio to 1:1, restores the prior ratio and format, and resets for a new picture", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await open(page);
  const photo = await jpeg(page.context());
  await chooseWithButton(page, photo);

  const ratios = page.getByRole("radiogroup", { name: "常用比例" });
  const portrait = ratios.getByRole("radio", { name: "3:4 小红书", exact: true });
  await portrait.click();
  await expect(portrait).toHaveAttribute("aria-checked", "true");
  expect(await readCropSize(page)).toEqual({ width: 150, height: 200 });

  const formats = page.getByRole("radiogroup", { name: "导出格式" });
  const jpegChoice = formats.getByRole("radio", { name: "JPEG", exact: true });
  await jpegChoice.click();
  await expect(jpegChoice).toHaveAttribute("aria-checked", "true");

  const circle = page.getByRole("switch", { name: "圆形头像", exact: true });
  await expect(circle).toBeVisible();
  await expect(circle).toHaveAttribute("aria-checked", "false");

  await circle.focus();
  await expect(circle).toBeFocused();
  await page.keyboard.press("Space");
  await expect(circle).toHaveAttribute("aria-checked", "true");
  await expect(circle).toBeFocused();

  const square = ratios.getByRole("radio", { name: "1:1 头像", exact: true });
  await expect(square).toHaveAttribute("aria-checked", "true");
  for (const label of RATIO_LABELS) {
    await expect(
      ratios.getByRole("radio", { name: label, exact: true }),
      `${label} is locked while the circle is on`,
    ).toBeDisabled();
  }
  await portrait.evaluate((element) => {
    if (!(element instanceof HTMLButtonElement)) throw new Error("a ratio choice is not a button");
    element.click();
  });
  await expect(square).toHaveAttribute("aria-checked", "true");
  await expect(portrait).toHaveAttribute("aria-checked", "false");
  expect(await readCropSize(page)).toEqual({ width: 173, height: 173 });
  await expect(jpegChoice).toHaveAttribute("aria-checked", "true");

  const beforeResize = await cropperBoxes(page);
  await dragBy(page, page.getByRole("button", { name: "右下角手柄", exact: true }), -60, -40);
  const resized = await cropperBoxes(page);
  expect(resized.frame.width).toBeLessThan(beforeResize.frame.width - 10);
  expectNear(resized.frame.width, resized.frame.height, "a locked handle keeps the square");
  const resizedCrop = await readCropSize(page);
  expect(resizedCrop.width).toBe(resizedCrop.height);
  expect(resizedCrop.width).toBeLessThan(173);
  await expect(square).toHaveAttribute("aria-checked", "true");
  await expect(square).toBeDisabled();

  await page.getByRole("button", { name: "重置裁切", exact: true }).click();
  expect(await readCropSize(page)).toEqual({ width: 200, height: 200 });
  await expect(circle).toHaveAttribute("aria-checked", "true");

  await circle.focus();
  await page.keyboard.press("Space");
  await expect(circle).toHaveAttribute("aria-checked", "false");
  await expect(portrait).toHaveAttribute("aria-checked", "true");
  await expect(portrait).toBeEnabled();
  await expect(square).toHaveAttribute("aria-checked", "false");
  expect(await readCropSize(page)).toEqual({ width: 150, height: 200 });
  await expect(jpegChoice).toHaveAttribute("aria-checked", "true");
  const restored = await downloadExport(page);
  expect(restored.name).toBe("photo-裁切.jpeg");
  expect(readImageHeader(restored.bytes)).toEqual({ format: "jpeg", width: 150, height: 200 });

  await circle.click();
  await expect(circle).toHaveAttribute("aria-checked", "true");
  const replacement = await jpeg(page.context(), {
    width: 240,
    height: 180,
    name: "replacement.jpg",
  });
  await chooseWithButton(page, replacement, "换一张");
  await expect(page.getByText("replacement.jpg", { exact: true })).toBeVisible();
  await expect(page.getByRole("switch", { name: "圆形头像", exact: true })).toHaveAttribute(
    "aria-checked",
    "false",
  );
  await expect(ratios.getByRole("radio", { name: "自由", exact: true })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await expect(formats.getByRole("radio", { name: "PNG", exact: true })).toHaveAttribute(
    "aria-checked",
    "true",
  );
});

test("圆形头像 exports PNG and WebP transparent outside the circle and JPEG pure white, with opaque pixels inside and an anti-aliased edge", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await open(page);
  const photo = await jpeg(page.context(), { name: "avatar.jpg" });
  await chooseWithButton(page, photo);

  const circle = page.getByRole("switch", { name: "圆形头像", exact: true });
  await circle.click();
  await expect(circle).toHaveAttribute("aria-checked", "true");
  expect(await readCropSize(page)).toEqual({ width: 200, height: 200 });

  const group = page.getByRole("radiogroup", { name: "导出格式" });
  const outputs = [
    { label: "PNG", format: "png", extension: "png", mime: "image/png", alpha: true },
    { label: "JPEG", format: "jpeg", extension: "jpeg", mime: "image/jpeg", alpha: false },
    { label: "WebP", format: "webp", extension: "webp", mime: "image/webp", alpha: true },
  ] as const;

  for (const output of outputs) {
    const choice = group.getByRole("radio", { name: output.label, exact: true });
    await choice.click();
    await expect(choice).toHaveAttribute("aria-checked", "true");

    const { bytes, name } = await downloadExport(page);
    expect(name, output.label).toBe(`avatar-裁切.${output.extension}`);
    expect(readImageHeader(bytes), output.label).toEqual({
      format: output.format,
      width: 200,
      height: 200,
    });

    const decoded = await decodeImage(page.context(), bytes, output.mime);
    expect({ width: decoded.width, height: decoded.height }, output.label).toEqual({
      width: 200,
      height: 200,
    });
    for (const [index, corner] of decoded.corners.entries()) {
      if (corner === undefined) throw new Error(`${output.label} corner ${index} is missing`);
      if (output.alpha) {
        expect(corner[3], `${output.label} corner ${index} outside the circle`).toBe(0);
      } else {
        expect(corner, `${output.label} corner ${index} outside the circle`).toEqual([
          255, 255, 255, 255,
        ]);
      }
    }

    const [red, green, blue, yellow] = decoded.quadrants;
    if (red === undefined || green === undefined || blue === undefined || yellow === undefined) {
      throw new Error(`${output.label} had no quadrants to read`);
    }
    expectQuadrant(red, "red");
    expectQuadrant(green, "green");
    expectQuadrant(blue, "blue");
    expectQuadrant(yellow, "yellow");

    const [centre] = await readPixelsAt(page.context(), bytes, output.mime, [{ x: 100, y: 100 }]);
    expect(centre?.[3], `${output.label} centre is opaque`).toBe(255);

    if (output.alpha) {
      const counts = await readAlphaCounts(page.context(), bytes, output.mime);
      expect(
        counts.transparent,
        `${output.label} keeps transparent pixels outside`,
      ).toBeGreaterThan(0);
      expect(counts.opaque, `${output.label} keeps opaque pixels inside`).toBeGreaterThan(0);
      expect(counts.partial, `${output.label} anti-aliases the circle boundary`).toBeGreaterThan(0);
    }
  }
});

type HandleMove = {
  name: string;
  dx: number;
  dy: number;
  x?: "left" | "right";
  y?: "top" | "bottom";
};

const HANDLE_MOVES: HandleMove[] = [
  { name: "左上角手柄", dx: 40, dy: 30, x: "left", y: "top" },
  { name: "上边手柄", dx: 0, dy: 30, y: "top" },
  { name: "右上角手柄", dx: -40, dy: 30, x: "right", y: "top" },
  { name: "右边手柄", dx: -40, dy: 0, x: "right" },
  { name: "右下角手柄", dx: -40, dy: -30, x: "right", y: "bottom" },
  { name: "下边手柄", dx: 0, dy: -30, y: "bottom" },
  { name: "左下角手柄", dx: 40, dy: -30, x: "left", y: "bottom" },
  { name: "左边手柄", dx: 40, dy: 0, x: "left" },
];

function frameInStage(boxes: { stage: CropperBox; frame: CropperBox }): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  return {
    x: boxes.frame.x - boxes.stage.x,
    y: boxes.frame.y - boxes.stage.y,
    width: boxes.frame.width,
    height: boxes.frame.height,
  };
}

function expectNear(actual: number, expected: number, message: string): void {
  expect(Math.abs(actual - expected), message).toBeLessThanOrEqual(2);
}

test("each of the eight handles resizes the frame from the side it owns", async ({ page }) => {
  test.setTimeout(120_000);
  const photo = await jpeg(page.context());

  for (const move of HANDLE_MOVES) {
    await open(page);
    await chooseWithButton(page, photo);

    const before = await cropperBoxes(page);
    const start = frameInStage(before);
    expectNear(start.x, 0, "a fresh frame starts at the stage's left edge");
    expectNear(start.y, 0, "a fresh frame starts at the stage's top edge");
    expectNear(start.width, before.stage.width, "a fresh frame is the whole picture");
    expectNear(start.height, before.stage.height, "a fresh frame is the whole picture");

    const handle = page.getByRole("button", { name: move.name, exact: true });
    await expect(handle).toBeVisible();
    await dragBy(page, handle, move.dx, move.dy);

    const after = await cropperBoxes(page);
    const end = frameInStage(after);
    const expectedLeft = start.x + (move.x === "left" ? move.dx : 0);
    const expectedRight = start.x + start.width + (move.x === "right" ? move.dx : 0);
    const expectedTop = start.y + (move.y === "top" ? move.dy : 0);
    const expectedBottom = start.y + start.height + (move.y === "bottom" ? move.dy : 0);

    expectNear(end.x, expectedLeft, `${move.name} moves only its left edge when it owns one`);
    expectNear(end.y, expectedTop, `${move.name} moves only its top edge when it owns one`);
    expectNear(end.width, expectedRight - expectedLeft, `${move.name} resizes its own edge`);
    expectNear(end.height, expectedBottom - expectedTop, `${move.name} resizes its own edge`);
    expect(
      contains(after.picture, after.frame),
      `${move.name} leaves the picture covering the frame`,
    ).toBe(true);

    const shown = await readCropSize(page);
    expect(shown).toEqual({
      width: Math.max(1, Math.round((end.width / after.stage.width) * PHOTO_WIDTH)),
      height: Math.max(1, Math.round((end.height / after.stage.height) * PHOTO_HEIGHT)),
    });
  }
});

test("a handle resize is clamped and dragging inside the frame moves it over the fixed picture", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const photo = await jpeg(page.context());
  await open(page);
  await chooseWithButton(page, photo);

  const initial = await cropperBoxes(page);
  const whole = frameInStage(initial);
  expect(await readCropSize(page)).toEqual({ width: PHOTO_WIDTH, height: PHOTO_HEIGHT });
  expect(contains(initial.picture, initial.frame)).toBe(true);

  const southEast = page.getByRole("button", { name: "右下角手柄", exact: true });
  await dragBy(page, southEast, -100, -60);

  const shrunk = await cropperBoxes(page);
  const smaller = frameInStage(shrunk);
  expect(smaller.width).toBeLessThan(whole.width - 20);
  expect(smaller.height).toBeLessThan(whole.height - 10);
  expect(contains(shrunk.picture, shrunk.frame), "the picture covers the smaller frame").toBe(true);

  const crop = await readCropSize(page);
  expect(crop).toEqual({
    width: Math.max(1, Math.round((smaller.width / shrunk.stage.width) * PHOTO_WIDTH)),
    height: Math.max(1, Math.round((smaller.height / shrunk.stage.height) * PHOTO_HEIGHT)),
  });

  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出裁切图片", exact: true }).click();
  const download = await downloading;
  const path = await download.path();
  if (path === null) throw new Error("the cropped export produced no file to read");
  const bytes = await readFile(path);
  expect(readPngHeader(bytes)).toEqual(crop);
  const decoded = await decodePng(page.context(), bytes);
  for (const pixel of decoded.corners) {
    expect(pixel[3], "a crop corner is not transparent").toBe(255);
  }

  await dragBy(page, southEast, 420, 300);
  const regrown = await cropperBoxes(page);
  const back = frameInStage(regrown);
  expectNear(back.x, whole.x, "a clamped resize stops at the left picture edge");
  expectNear(back.y, whole.y, "a clamped resize stops at the top picture edge");
  expectNear(back.width, whole.width, "a clamped resize stops at the right picture edge");
  expectNear(back.height, whole.height, "a clamped resize stops at the bottom picture edge");
  expect(await readCropSize(page)).toEqual({ width: PHOTO_WIDTH, height: PHOTO_HEIGHT });

  // Shrink from two corners so the frame has room to move on every side.
  await dragBy(page, southEast, -160, -100);
  await dragBy(page, page.getByRole("button", { name: "左上角手柄", exact: true }), 50, 30);
  const frame = page.locator('[data-slot="cropper-frame"]');
  const beforeDrag = await cropperBoxes(page);
  await dragBy(page, frame, 30, 20);
  const moved = await cropperBoxes(page);
  expectScreenPixels(
    moved.frame.x - beforeDrag.frame.x,
    30,
    "dragging inside the frame moves it horizontally",
  );
  expectScreenPixels(
    moved.frame.y - beforeDrag.frame.y,
    20,
    "dragging inside the frame moves it vertically",
  );
  expectScreenPixels(
    moved.frame.width,
    beforeDrag.frame.width,
    "dragging inside the frame keeps its width",
  );
  expectScreenPixels(
    moved.frame.height,
    beforeDrag.frame.height,
    "dragging inside the frame keeps its height",
  );
  expectPictureFixed(beforeDrag, moved, "the picture stays fixed during a frame drag");
  expect(contains(moved.picture, moved.frame), "the moved frame stays inside the picture").toBe(
    true,
  );
  const movedCrop = await readCropSize(page);
  expect(movedCrop).toEqual({
    width: Math.max(1, Math.round((moved.frame.width / moved.stage.width) * PHOTO_WIDTH)),
    height: Math.max(1, Math.round((moved.frame.height / moved.stage.height) * PHOTO_HEIGHT)),
  });

  await dragBy(page, frame, 420, 300);
  const clamped = await cropperBoxes(page);
  expectScreenPixels(
    clamped.frame.x + clamped.frame.width,
    clamped.picture.x + clamped.picture.width,
    "a clamped drag stops at the picture's right edge",
  );
  expectScreenPixels(
    clamped.frame.y + clamped.frame.height,
    clamped.picture.y + clamped.picture.height,
    "a clamped drag stops at the picture's bottom edge",
  );
  expect(
    contains(clamped.picture, clamped.frame),
    "the clamped frame stays inside the picture",
  ).toBe(true);
  await dragBy(page, frame, -30, -20);
  const pulledBack = await cropperBoxes(page);
  expectScreenPixels(
    pulledBack.frame.x - clamped.frame.x,
    -30,
    "dragging back follows the pointer without a jump",
  );
  expectScreenPixels(
    pulledBack.frame.y - clamped.frame.y,
    -20,
    "dragging back follows the pointer without a jump",
  );
  expectPictureFixed(clamped, pulledBack, "the picture stays fixed while dragging back");
  expect(contains(pulledBack.picture, pulledBack.frame)).toBe(true);

  await page.locator('[data-slot="cropper-stage-view"]').scrollIntoViewIfNeeded();
  const beforeOutside = await cropperBoxes(page);
  const beforeOutsideCrop = await readCropSize(page);
  const outside = { x: beforeOutside.stage.x + 20, y: beforeOutside.stage.y + 20 };
  expect(
    outside.x < beforeOutside.frame.x && outside.y < beforeOutside.frame.y,
    "the outside drag starts on the picture but outside the frame",
  ).toBe(true);
  await dragPointBy(page, outside, 35, 25);
  const afterOutside = await cropperBoxes(page);
  expectScreenPixels(
    afterOutside.frame.x,
    beforeOutside.frame.x,
    "an outside drag leaves the frame's left alone",
  );
  expectScreenPixels(
    afterOutside.frame.y,
    beforeOutside.frame.y,
    "an outside drag leaves the frame's top alone",
  );
  expectScreenPixels(
    afterOutside.frame.width,
    beforeOutside.frame.width,
    "an outside drag leaves the frame's width alone",
  );
  expectScreenPixels(
    afterOutside.frame.height,
    beforeOutside.frame.height,
    "an outside drag leaves the frame's height alone",
  );
  expectPictureFixed(beforeOutside, afterOutside, "an outside drag leaves the picture alone");
  expect(await readCropSize(page)).toEqual(beforeOutsideCrop);
});

test.describe("wheel over the stage", () => {
  test.use({ viewport: { width: 900, height: 600 } });

  test("a plain wheel scrolls the page and wheel or zoom shortcuts leave the picture and frame alone", async ({
    page,
  }) => {
    const photo = await jpeg(page.context());
    await open(page);
    await chooseWithButton(page, photo);
    await page.evaluate(() => window.scrollTo(0, 0));

    const stage = page.locator('[data-slot="cropper-stage-view"]');
    const box = await stage.boundingBox();
    if (box === null) throw new Error("the stage has no box to wheel over");
    const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const viewport = page.viewportSize();
    if (viewport === null || point.y >= viewport.height) {
      throw new Error("the wheel point is below the viewport");
    }

    await page.mouse.move(point.x, point.y);
    await page.mouse.wheel(0, 240);
    await expect.poll(async () => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await page.evaluate(() => window.scrollTo(0, 0));
    expect(await readCropSize(page), "a plain wheel does not zoom or move the crop").toEqual({
      width: PHOTO_WIDTH,
      height: PHOTO_HEIGHT,
    });

    await page.evaluate(() => window.scrollTo(0, 0));
    const canceled = await page.evaluate(() => {
      const target = document.querySelector('[data-slot="cropper-stage-view"]');
      if (!(target instanceof HTMLElement)) throw new Error("the stage is not on the page");
      const ctrl = target.dispatchEvent(
        new WheelEvent("wheel", { bubbles: true, cancelable: true, ctrlKey: true, deltaY: -120 }),
      );
      const meta = target.dispatchEvent(
        new WheelEvent("wheel", { bubbles: true, cancelable: true, metaKey: true, deltaY: -120 }),
      );
      return !ctrl && !meta;
    });
    expect(canceled, "no wheel listener cancels Ctrl or Meta wheel over the stage").toBe(false);

    const frame = page.getByRole("application", { name: "裁切框", exact: true });
    await frame.focus();
    for (const key of [
      "Equal",
      "Minus",
      "Shift+Equal",
      "Shift+Minus",
      "NumpadAdd",
      "NumpadSubtract",
    ]) {
      await page.keyboard.press(key);
    }
    expect(await readCropSize(page)).toEqual({ width: PHOTO_WIDTH, height: PHOTO_HEIGHT });
    const after = await cropperBoxes(page);
    expectScreenPixels(after.picture.width, after.stage.width, "the picture still fills the stage");
    expectScreenPixels(
      after.picture.height,
      after.stage.height,
      "the picture still fills the stage",
    );
    expectScreenPixels(after.frame.x, after.stage.x, "the whole-picture frame has not moved");
    expectScreenPixels(after.frame.y, after.stage.y, "the whole-picture frame has not moved");
    expectScreenPixels(
      after.frame.width,
      after.stage.width,
      "the whole-picture frame has not shrunk",
    );
    expectScreenPixels(
      after.frame.height,
      after.stage.height,
      "the whole-picture frame has not shrunk",
    );

    await expect(page.getByRole("button", { name: "缩小", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "放大", exact: true })).toHaveCount(0);
    await expect(page.locator('[data-slot="cropper-zoom-readout"]')).toHaveCount(0);
    await expect(page.getByText("缩放比例", { exact: true })).toHaveCount(0);
    const readout = page.locator('[data-slot="cropper-crop-readout"]');
    await expect(readout).toHaveText("裁切框 320 × 200 像素");
    const stageBox = await page.locator('[data-slot="cropper-stage-view"]').boundingBox();
    const readoutBox = await readout.boundingBox();
    if (stageBox === null || readoutBox === null)
      throw new Error("the stage or its readout has no box");
    expect(readoutBox.y, "the crop readout stays under the stage").toBeGreaterThanOrEqual(
      stageBox.y + stageBox.height,
    );
  });
});

async function pinch(
  session: CDPSession,
  centre: { x: number; y: number },
  from: number,
  to: number,
): Promise<void> {
  const points = (half: number) => [
    { id: 1, x: centre.x - half, y: centre.y },
    { id: 2, x: centre.x + half, y: centre.y },
  ];

  await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points(from) });
  for (let step = 1; step <= 6; step += 1) {
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: points(from + ((to - from) * step) / 6),
    });
  }
  await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test("a pinch inside the stage does not zoom, move the frame or change the crop or picture", async ({
    page,
  }) => {
    const photo = await jpeg(page.context());
    await open(page);
    await chooseWithButton(page, photo);

    await page
      .getByRole("radiogroup", { name: "常用比例" })
      .getByRole("radio", { name: "3:4 小红书", exact: true })
      .click();
    const stage = page.locator('[data-slot="cropper-stage-view"]');
    await stage.scrollIntoViewIfNeeded();
    const before = await cropperBoxes(page);
    const centre = {
      x: before.stage.x + before.stage.width / 2,
      y: before.stage.y + before.stage.height / 2,
    };
    expect(await readCropSize(page)).toEqual({ width: 150, height: 200 });
    expect(contains(before.picture, before.frame)).toBe(true);

    const session = await page.context().newCDPSession(page);
    await pinch(session, centre, 30, 90);
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        }),
    );

    const after = await cropperBoxes(page);
    expect(await readCropSize(page), "a pinch does not zoom the crop").toEqual({
      width: 150,
      height: 200,
    });
    expectScreenPixels(after.frame.x, before.frame.x, "a pinch does not move the frame");
    expectScreenPixels(after.frame.y, before.frame.y, "a pinch does not move the frame");
    expectScreenPixels(after.frame.width, before.frame.width, "a pinch does not resize the frame");
    expectScreenPixels(
      after.frame.height,
      before.frame.height,
      "a pinch does not resize the frame",
    );
    expectPictureFixed(before, after, "a pinch does not pan or scale the picture");
    await expect(page.locator('[data-slot="cropper-zoom-readout"]')).toHaveCount(0);
    await expect(page.getByRole("button", { name: "缩小", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "放大", exact: true })).toHaveCount(0);

    const downloading = page.waitForEvent("download");
    await page.getByRole("button", { name: "导出裁切图片", exact: true }).click();
    const download = await downloading;
    const path = await download.path();
    if (path === null) throw new Error("the pinched export produced no file to read");
    expect(readPngHeader(await readFile(path))).toEqual({ width: 150, height: 200 });
  });
});

test("向右旋转 90° and 向左旋转 90° reflow the stage, turn the preview and the exported pixels, and four turns restore the direction", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await open(page);
  const photo = await jpeg(page.context());
  await chooseWithButton(page, photo);

  const right = page.getByRole("button", { name: "向右旋转 90°", exact: true });
  const left = page.getByRole("button", { name: "向左旋转 90°", exact: true });
  await expect(right).toBeVisible();
  await expect(left).toBeVisible();

  const initial = await cropperBoxes(page);
  expect(
    initial.stage.width / initial.stage.height,
    "the upright stage has the upright picture's shape",
  ).toBeCloseTo(PHOTO_WIDTH / PHOTO_HEIGHT, 2);
  expectOrientations(await readRenderedQuadrants(page), ["red", "green", "blue", "yellow"]);

  await right.click();
  expectOrientations(await readRenderedQuadrants(page), ["blue", "red", "yellow", "green"]);
  const afterRight = await cropperBoxes(page);
  expect(
    afterRight.stage.width / afterRight.stage.height,
    "the stage reflows to the turned picture's swapped sides",
  ).toBeCloseTo(PHOTO_HEIGHT / PHOTO_WIDTH, 2);
  expectNear(afterRight.picture.x, afterRight.stage.x, "the turned picture fills the stage");
  expectNear(afterRight.picture.y, afterRight.stage.y, "the turned picture fills the stage");
  expectNear(
    afterRight.picture.width,
    afterRight.stage.width,
    "the turned picture fills the stage",
  );
  expectNear(
    afterRight.picture.height,
    afterRight.stage.height,
    "the turned picture fills the stage",
  );
  expectNear(afterRight.frame.x, afterRight.stage.x, "the whole-picture frame fills the stage");
  expectNear(afterRight.frame.y, afterRight.stage.y, "the whole-picture frame fills the stage");
  expectNear(
    afterRight.frame.width,
    afterRight.stage.width,
    "the whole-picture frame fills the stage",
  );
  expectNear(
    afterRight.frame.height,
    afterRight.stage.height,
    "the whole-picture frame fills the stage",
  );
  expect(await readCropSize(page)).toEqual({ width: PHOTO_HEIGHT, height: PHOTO_WIDTH });
  const rightExport = await downloadExport(page);
  expect(readPngHeader(rightExport.bytes)).toEqual({ width: PHOTO_HEIGHT, height: PHOTO_WIDTH });
  expectOrientations((await decodePng(page.context(), rightExport.bytes)).quadrants, [
    "blue",
    "red",
    "yellow",
    "green",
  ]);

  for (let press = 0; press < 3; press += 1) await right.click();
  expectOrientations(await readRenderedQuadrants(page), ["red", "green", "blue", "yellow"]);
  const uprightAgain = await cropperBoxes(page);
  expect(
    uprightAgain.stage.width / uprightAgain.stage.height,
    "four turns restore the upright stage's shape",
  ).toBeCloseTo(PHOTO_WIDTH / PHOTO_HEIGHT, 2);
  expect(await readCropSize(page)).toEqual({ width: PHOTO_WIDTH, height: PHOTO_HEIGHT });
  const fourTurns = await downloadExport(page);
  expect(readPngHeader(fourTurns.bytes)).toEqual({ width: PHOTO_WIDTH, height: PHOTO_HEIGHT });
  expectOrientations((await decodePng(page.context(), fourTurns.bytes)).quadrants, [
    "red",
    "green",
    "blue",
    "yellow",
  ]);

  await page.getByRole("button", { name: "重置裁切", exact: true }).click();
  await expect
    .poll(async () => readCropSize(page))
    .toEqual({
      width: PHOTO_WIDTH,
      height: PHOTO_HEIGHT,
    });

  await left.click();
  expectOrientations(await readRenderedQuadrants(page), ["green", "yellow", "red", "blue"]);
  const afterLeft = await cropperBoxes(page);
  expect(
    afterLeft.stage.width / afterLeft.stage.height,
    "a left turn reflows the stage to the turned picture's shape",
  ).toBeCloseTo(PHOTO_HEIGHT / PHOTO_WIDTH, 2);
  expect(await readCropSize(page)).toEqual({ width: PHOTO_HEIGHT, height: PHOTO_WIDTH });
  const leftExport = await downloadExport(page);
  expect(readPngHeader(leftExport.bytes)).toEqual({ width: PHOTO_HEIGHT, height: PHOTO_WIDTH });
  expectOrientations((await decodePng(page.context(), leftExport.bytes)).quadrants, [
    "green",
    "yellow",
    "red",
    "blue",
  ]);
});

test("水平翻转 and 垂直翻转 mirror the preview and the exported pixels, and two flips restore", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await open(page);
  const photo = await jpeg(page.context());
  await chooseWithButton(page, photo);

  const horizontal = page.getByRole("button", { name: "水平翻转", exact: true });
  const vertical = page.getByRole("button", { name: "垂直翻转", exact: true });
  await expect(horizontal).toBeVisible();
  await expect(vertical).toBeVisible();

  const initial = await cropperBoxes(page);
  await horizontal.click();
  expectOrientations(await readRenderedQuadrants(page), ["green", "red", "yellow", "blue"]);
  const afterHorizontal = await cropperBoxes(page);
  const initialFrame = frameInStage(initial);
  const flippedFrame = frameInStage(afterHorizontal);
  expectNear(flippedFrame.x, initialFrame.x, "a flip keeps the frame's left");
  expectNear(flippedFrame.y, initialFrame.y, "a flip keeps the frame's top");
  expectNear(flippedFrame.width, initialFrame.width, "a flip keeps the frame's width");
  expectNear(flippedFrame.height, initialFrame.height, "a flip keeps the frame's height");
  expect(
    contains(afterHorizontal.picture, afterHorizontal.frame),
    "the flipped picture covers the frame",
  ).toBe(true);
  expectNear(
    afterHorizontal.picture.width,
    initial.picture.width,
    "a flip of a covered whole picture does not zoom it",
  );
  expectNear(
    afterHorizontal.picture.height,
    initial.picture.height,
    "a flip of a covered whole picture does not zoom it",
  );

  const horizontalExport = await downloadExport(page);
  expect(readPngHeader(horizontalExport.bytes)).toEqual({ width: 320, height: 200 });
  expectOrientations((await decodePng(page.context(), horizontalExport.bytes)).quadrants, [
    "green",
    "red",
    "yellow",
    "blue",
  ]);

  await horizontal.click();
  expectOrientations(await readRenderedQuadrants(page), ["red", "green", "blue", "yellow"]);
  const restoredHorizontal = await downloadExport(page);
  expectOrientations((await decodePng(page.context(), restoredHorizontal.bytes)).quadrants, [
    "red",
    "green",
    "blue",
    "yellow",
  ]);

  await vertical.click();
  expectOrientations(await readRenderedQuadrants(page), ["blue", "yellow", "red", "green"]);
  const verticalExport = await downloadExport(page);
  expect(readPngHeader(verticalExport.bytes)).toEqual({ width: 320, height: 200 });
  expectOrientations((await decodePng(page.context(), verticalExport.bytes)).quadrants, [
    "blue",
    "yellow",
    "red",
    "green",
  ]);

  await vertical.click();
  expectOrientations(await readRenderedQuadrants(page), ["red", "green", "blue", "yellow"]);
  const restoredVertical = await downloadExport(page);
  expectOrientations((await decodePng(page.context(), restoredVertical.bytes)).quadrants, [
    "red",
    "green",
    "blue",
    "yellow",
  ]);
});

test("a free-ratio frame turns with the picture, the stage reflows, and the same selected pixels are exported", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await open(page);
  const photo = await jpeg(page.context());
  await chooseWithButton(page, photo);

  await dragBy(page, page.getByRole("button", { name: "右下角手柄", exact: true }), -100, -60);
  const before = await readCropSize(page);
  expect(before.width).toBeLessThan(PHOTO_WIDTH);
  expect(before.height).toBeLessThan(PHOTO_HEIGHT);
  expect(before.width).toBeGreaterThan(before.height);

  const beforeBoxes = await cropperBoxes(page);
  const beforeFrame = frameInStage(beforeBoxes);
  expectNear(beforeFrame.x, 0, "the shrunk free frame starts at the picture's left");
  expectNear(beforeFrame.y, 0, "the shrunk free frame starts at the picture's top");
  const beforeExport = await downloadExport(page);
  expect(readPngHeader(beforeExport.bytes)).toEqual(before);
  expectOrientations((await decodePng(page.context(), beforeExport.bytes)).quadrants, [
    "red",
    "green",
    "blue",
    "yellow",
  ]);

  await page.getByRole("button", { name: "向右旋转 90°", exact: true }).click();
  const after = await readCropSize(page);
  expect(after, "the frame turns with the picture and swaps its sides").toEqual({
    width: before.height,
    height: before.width,
  });

  const stage = page.locator('[data-slot="cropper-stage-view"]');
  await stage.scrollIntoViewIfNeeded();
  const afterBoxes = await cropperBoxes(page, { scroll: false });
  expect(
    afterBoxes.stage.width / afterBoxes.stage.height,
    "the stage reflows to the turned picture's shape",
  ).toBeCloseTo(PHOTO_HEIGHT / PHOTO_WIDTH, 2);
  expectNear(afterBoxes.picture.x, afterBoxes.stage.x, "the turned picture fills the stage");
  expectNear(afterBoxes.picture.y, afterBoxes.stage.y, "the turned picture fills the stage");
  expectNear(
    afterBoxes.picture.width,
    afterBoxes.stage.width,
    "the turned picture fills the stage",
  );
  expectNear(
    afterBoxes.picture.height,
    afterBoxes.stage.height,
    "the turned picture fills the stage",
  );
  const afterFrame = frameInStage(afterBoxes);
  expectNear(
    afterFrame.x + afterFrame.width,
    afterBoxes.stage.width,
    "the turned frame sits at the picture's right edge",
  );
  expectNear(afterFrame.y, 0, "the turned frame sits at the picture's top edge");
  expect(
    contains(afterBoxes.picture, afterBoxes.frame),
    "the turned frame stays inside the turned picture",
  ).toBe(true);

  const afterExport = await downloadExport(page);
  expect(readPngHeader(afterExport.bytes)).toEqual(after);
  expectOrientations((await decodePng(page.context(), afterExport.bytes)).quadrants, [
    "blue",
    "red",
    "yellow",
    "green",
  ]);

  const frameLocator = page.locator('[data-slot="cropper-frame"]');
  await frameLocator.focus();
  await frameLocator.scrollIntoViewIfNeeded();
  const beforeStep = await cropperBoxes(page, { scroll: false });
  await page.keyboard.press("ArrowLeft");
  const afterStep = await cropperBoxes(page, { scroll: false });
  expectScreenPixels(
    afterStep.frame.x - beforeStep.frame.x,
    -1,
    "an arrow key moves the turned frame one screen pixel",
  );
  expectScreenPixels(afterStep.frame.y, beforeStep.frame.y, "the arrow key keeps the frame's top");
  expectScreenPixels(
    afterStep.frame.width,
    beforeStep.frame.width,
    "the arrow key keeps the frame",
  );
  expectScreenPixels(
    afterStep.frame.height,
    beforeStep.frame.height,
    "the arrow key keeps the frame",
  );
  expectPictureFixed(beforeStep, afterStep);

  const frameBox = await frameLocator.boundingBox();
  if (frameBox === null) throw new Error("the turned frame has no box to drag");
  await dragPointBy(
    page,
    { x: frameBox.x + frameBox.width / 2, y: frameBox.y + frameBox.height / 2 },
    -20,
    24,
  );
  const afterDrag = await cropperBoxes(page, { scroll: false });
  expectScreenPixels(
    afterDrag.frame.x - afterStep.frame.x,
    -20,
    "a drag on the turned stage moves the frame by its screen delta",
  );
  expectScreenPixels(
    afterDrag.frame.y - afterStep.frame.y,
    24,
    "a drag on the turned stage moves the frame by its screen delta",
  );
  expectScreenPixels(afterDrag.frame.width, afterStep.frame.width, "the drag keeps the frame");
  expectScreenPixels(afterDrag.frame.height, afterStep.frame.height, "the drag keeps the frame");
  expectPictureFixed(afterStep, afterDrag);
  expect(
    contains(afterDrag.picture, afterDrag.frame),
    "the dragged frame stays inside the turned picture",
  ).toBe(true);
});

test("a 1:1 frame keeps the same selected region through quarter turns, a half turn and both flips", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await open(page);
  const photo = await jpeg(page.context());
  await chooseWithButton(page, photo);

  const ratios = page.getByRole("radiogroup", { name: "常用比例" });
  const square = ratios.getByRole("radio", { name: "1:1 头像", exact: true });
  await square.click();
  expect(await readCropSize(page)).toEqual({ width: 200, height: 200 });
  const initial = await downloadExport(page);
  expect(readPngHeader(initial.bytes)).toEqual({ width: 200, height: 200 });
  expectOrientations((await decodePng(page.context(), initial.bytes)).quadrants, [
    "red",
    "green",
    "blue",
    "yellow",
  ]);

  const right = page.getByRole("button", { name: "向右旋转 90°", exact: true });
  await right.click();
  expect(await readCropSize(page)).toEqual({ width: 200, height: 200 });
  await expect(square).toHaveAttribute("aria-checked", "true");
  await page.locator('[data-slot="cropper-stage-view"]').scrollIntoViewIfNeeded();
  const turned = await cropperBoxes(page, { scroll: false });
  expect(turned.stage.height).toBeGreaterThan(turned.stage.width);
  expect(contains(turned.picture, turned.frame)).toBe(true);
  expectNear(frameInStage(turned).x, 0, "the 1:1 frame keeps its left edge on the turned picture");
  expectNear(
    frameInStage(turned).y,
    (60 / 320) * turned.stage.height,
    "the 1:1 frame maps vertically to the turned picture",
  );
  const rotated = await downloadExport(page);
  expect(readPngHeader(rotated.bytes)).toEqual({ width: 200, height: 200 });
  expectOrientations((await decodePng(page.context(), rotated.bytes)).quadrants, [
    "blue",
    "red",
    "yellow",
    "green",
  ]);

  await right.click();
  expect(await readCropSize(page)).toEqual({ width: 200, height: 200 });
  const halfTurned = await downloadExport(page);
  expect(readPngHeader(halfTurned.bytes)).toEqual({ width: 200, height: 200 });
  expectOrientations((await decodePng(page.context(), halfTurned.bytes)).quadrants, [
    "yellow",
    "blue",
    "green",
    "red",
  ]);

  await page.getByRole("button", { name: "重置裁切", exact: true }).click();
  await expect.poll(async () => readCropSize(page)).toEqual({ width: 200, height: 200 });
  await expect(square).toHaveAttribute("aria-checked", "true");

  const horizontal = page.getByRole("button", { name: "水平翻转", exact: true });
  await horizontal.click();
  expect(await readCropSize(page)).toEqual({ width: 200, height: 200 });
  const flipped = await downloadExport(page);
  expectOrientations((await decodePng(page.context(), flipped.bytes)).quadrants, [
    "green",
    "red",
    "yellow",
    "blue",
  ]);
  await horizontal.click();

  const vertical = page.getByRole("button", { name: "垂直翻转", exact: true });
  await vertical.click();
  expect(await readCropSize(page)).toEqual({ width: 200, height: 200 });
  const flippedVertically = await downloadExport(page);
  expectOrientations((await decodePng(page.context(), flippedVertically.bytes)).quadrants, [
    "blue",
    "yellow",
    "red",
    "green",
  ]);
});

test("a quarter turn of a fixed non-square ratio refits the frame around its centre and a half turn restores the exact region", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await open(page);
  const photo = await jpeg(page.context());
  await chooseWithButton(page, photo);

  const ratios = page.getByRole("radiogroup", { name: "常用比例" });
  const cover = ratios.getByRole("radio", { name: "16:9 封面", exact: true });
  await cover.click();
  expect(await readCropSize(page)).toEqual({ width: 320, height: 180 });
  const upright = await downloadExport(page);
  expect(readPngHeader(upright.bytes)).toEqual({ width: 320, height: 180 });
  expectOrientations((await decodePng(page.context(), upright.bytes)).quadrants, [
    "red",
    "green",
    "blue",
    "yellow",
  ]);

  const right = page.getByRole("button", { name: "向右旋转 90°", exact: true });
  await right.click();
  await expect(cover).toHaveAttribute("aria-checked", "true");
  expect(await readCropSize(page), "the 16:9 frame is refitted inside the turned picture").toEqual({
    width: 200,
    height: 113,
  });

  await page.locator('[data-slot="cropper-stage-view"]').scrollIntoViewIfNeeded();
  const turned = await cropperBoxes(page, { scroll: false });
  expect(turned.stage.height).toBeGreaterThan(turned.stage.width);
  expect(contains(turned.picture, turned.frame)).toBe(true);
  const frame = frameInStage(turned);
  expectNear(frame.x, 0, "the refit frame fills the turned picture's width");
  expect(
    Math.abs(frame.width / frame.height - 16 / 9),
    "the refit frame keeps the active ratio",
  ).toBeLessThan(0.02);
  expectNear(
    frame.y,
    (103.75 / 320) * turned.stage.height,
    "the refit frame stays centred on the transformed centre",
  );

  const turnedExport = await downloadExport(page);
  expect(readPngHeader(turnedExport.bytes)).toEqual({ width: 200, height: 113 });
  expectOrientations((await decodePng(page.context(), turnedExport.bytes)).quadrants, [
    "blue",
    "red",
    "yellow",
    "green",
  ]);

  await right.click();
  await expect(cover).toHaveAttribute("aria-checked", "true");
  expect(
    await readCropSize(page),
    "the second quarter turn restores the exact 16:9 region",
  ).toEqual({
    width: 320,
    height: 180,
  });
  const halfTurned = await downloadExport(page);
  expect(readPngHeader(halfTurned.bytes)).toEqual({ width: 320, height: 180 });
  expectOrientations((await decodePng(page.context(), halfTurned.bytes)).quadrants, [
    "yellow",
    "blue",
    "green",
    "red",
  ]);

  await page.getByRole("button", { name: "重置裁切", exact: true }).click();
  await expect.poll(async () => readCropSize(page)).toEqual({ width: 320, height: 180 });
  await expect(cover).toHaveAttribute("aria-checked", "true");

  const left = page.getByRole("button", { name: "向左旋转 90°", exact: true });
  await left.click();
  expect(await readCropSize(page)).toEqual({ width: 200, height: 113 });
  const leftExport = await downloadExport(page);
  expect(readPngHeader(leftExport.bytes)).toEqual({ width: 200, height: 113 });
  expectOrientations((await decodePng(page.context(), leftExport.bytes)).quadrants, [
    "green",
    "yellow",
    "red",
    "blue",
  ]);
});

test("三分线 starts on as a switch, switches off, and never exports a line", async ({ page }) => {
  await open(page);
  const noise = await noisyPng(page.context());
  await chooseWithButton(page, noise);

  const thirds = page.getByRole("switch", { name: "三分线", exact: true });
  await expect(thirds).toBeVisible();
  await expect(thirds).toHaveAttribute("aria-checked", "true");

  const grid = page.locator('[data-slot="cropper-grid"]');
  await expect(grid).toBeVisible();

  // The source is deterministic noise; a line painted into the export would
  // change the pixels along the thirds.
  const samples: { x: number; y: number }[] = [];
  for (const x of [106, 107, 213, 214]) {
    for (const y of [10, 50, 100, 150, 190]) samples.push({ x, y });
  }
  for (const y of [66, 67, 133, 134]) {
    for (const x of [10, 50, 100, 160, 250, 310]) samples.push({ x, y });
  }
  const sourcePixels = await readPixelsAt(page.context(), noise.buffer, "image/png", samples);

  const withGrid = await downloadExport(page);
  expect(readPngHeader(withGrid.bytes)).toEqual({ width: 320, height: 200 });
  const exportedPixels = await readPixelsAt(page.context(), withGrid.bytes, "image/png", samples);
  expect(exportedPixels, "the preview-only grid is not in the exported pixels").toEqual(
    sourcePixels,
  );

  await thirds.click();
  await expect(thirds).toHaveAttribute("aria-checked", "false");
  await expect(grid).toHaveCount(0);

  const withoutGrid = await downloadExport(page);
  expect(readPngHeader(withoutGrid.bytes)).toEqual({ width: 320, height: 200 });
  expect(
    await readPixelsAt(page.context(), withoutGrid.bytes, "image/png", samples),
    "the export is the same pixels with the grid off",
  ).toEqual(sourcePixels);
});

test("重置裁切 clears rotation, flips and the frame while keeping the ratio and export settings", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await open(page);
  const photo = await jpeg(page.context());
  await chooseWithButton(page, photo);

  const ratios = page.getByRole("radiogroup", { name: "常用比例" });
  const portrait = ratios.getByRole("radio", { name: "3:4 小红书", exact: true });
  await portrait.click();
  await expect(portrait).toHaveAttribute("aria-checked", "true");
  expect(await readCropSize(page)).toEqual({ width: 150, height: 200 });

  const southEast = page.getByRole("button", { name: "右下角手柄", exact: true });
  await dragBy(page, southEast, -100, -60);
  await page.getByRole("button", { name: "向右旋转 90°", exact: true }).click();
  await page.getByRole("button", { name: "水平翻转", exact: true }).click();
  const frame = page.locator('[data-slot="cropper-frame"]');
  await dragBy(page, frame, 24, 16);
  await page.getByRole("switch", { name: "三分线", exact: true }).click();

  const width = page.getByLabel("导出宽度（像素）", { exact: true });
  await width.fill("640");
  const format = page.getByRole("radiogroup", { name: "导出格式" });
  await format.getByRole("radio", { name: "JPEG", exact: true }).click();
  const quality = page.getByLabel("质量", { exact: true });
  await quality.fill("50");

  expect(await readCropSize(page)).not.toEqual({ width: 150, height: 200 });

  await page.getByRole("button", { name: "重置裁切", exact: true }).click();

  expect(await readCropSize(page)).toEqual({ width: 150, height: 200 });
  expectOrientations(
    await readRenderedPixelsAt(page, [
      { x: 120 / 320, y: 50 / 200 },
      { x: 200 / 320, y: 50 / 200 },
      { x: 120 / 320, y: 150 / 200 },
      { x: 200 / 320, y: 150 / 200 },
    ]),
    ["red", "green", "blue", "yellow"],
  );
  const reset = await cropperBoxes(page);
  const resetFrame = frameInStage(reset);
  expectNear(
    resetFrame.x,
    (85 / 320) * reset.stage.width,
    "the reset 3:4 frame is centred in the whole picture",
  );
  expectNear(resetFrame.y, 0, "the reset 3:4 frame reaches the top of the picture");
  expectNear(
    resetFrame.width,
    (150 / 320) * reset.stage.width,
    "the reset frame is the largest 3:4 frame the picture holds",
  );
  expectNear(
    resetFrame.height,
    reset.stage.height,
    "the reset frame is the largest 3:4 frame the picture holds",
  );
  expectNear(reset.picture.x, reset.stage.x, "the reset picture is the whole picture");
  expectNear(reset.picture.y, reset.stage.y, "the reset picture is the whole picture");
  expectNear(reset.picture.width, reset.stage.width, "the reset picture is the whole picture");
  expectNear(reset.picture.height, reset.stage.height, "the reset picture is the whole picture");
  expect(contains(reset.picture, reset.frame), "the reset picture fills the kept-ratio frame").toBe(
    true,
  );

  await expect(width).toHaveValue("640");
  await expect(width).toHaveAttribute("placeholder", "150");
  await expect(portrait).toHaveAttribute("aria-checked", "true");
  await expect(format.getByRole("radio", { name: "JPEG", exact: true })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await expect(quality).toHaveValue("50");
  await expect(page.getByRole("switch", { name: "三分线", exact: true })).toHaveAttribute(
    "aria-checked",
    "false",
  );

  const exported = await downloadExport(page);
  expect(exported.name).toBe("photo-裁切.jpeg");
  expect(readImageHeader(exported.bytes)).toEqual({
    format: "jpeg",
    width: 640,
    height: 853,
  });
  expectOrientations((await decodeImage(page.context(), exported.bytes, "image/jpeg")).quadrants, [
    "red",
    "green",
    "blue",
    "yellow",
  ]);
});

/** A one-pixel screen claim: the pointer helpers' two-pixel slack would not tell zero from one. */
function expectScreenPixels(actual: number, expected: number, message: string): void {
  expect(Math.abs(actual - expected), message).toBeLessThanOrEqual(0.75);
}

function expectFrameNear(
  actual: { x: number; y: number; width: number; height: number },
  expected: { x: number; y: number; width: number; height: number },
  message: string,
): void {
  expectScreenPixels(actual.x, expected.x, `${message}: left edge`);
  expectScreenPixels(actual.y, expected.y, `${message}: top edge`);
  expectScreenPixels(actual.width, expected.width, `${message}: width`);
  expectScreenPixels(actual.height, expected.height, `${message}: height`);
}

function expectPictureFixed(
  before: { picture: CropperBox },
  after: { picture: CropperBox },
  message = "the picture stays fixed",
): void {
  expectScreenPixels(after.picture.x, before.picture.x, message);
  expectScreenPixels(after.picture.y, before.picture.y, message);
  expectScreenPixels(after.picture.width, before.picture.width, message);
  expectScreenPixels(after.picture.height, before.picture.height, message);
}

const HANDLE_NAMES = [
  "左上角手柄",
  "上边手柄",
  "右上角手柄",
  "右边手柄",
  "右下角手柄",
  "下边手柄",
  "左下角手柄",
  "左边手柄",
] as const;

test("Tab reaches 裁切框 and its arrow keys move the frame one screen pixel, or ten with Shift, while the picture stays fixed", async ({
  page,
}) => {
  await open(page);
  const photo = await jpeg(page.context());
  await chooseWithButton(page, photo);

  // Shrink from two corners so the frame has room to move in every direction.
  await dragBy(page, page.getByRole("button", { name: "右下角手柄", exact: true }), -160, -100);
  await dragBy(page, page.getByRole("button", { name: "左上角手柄", exact: true }), 50, 30);

  await page.getByRole("button", { name: "移除", exact: true }).focus();
  for (let step = 0; step < 7; step += 1) await page.keyboard.press("Tab");
  const frame = page.getByRole("application", { name: "裁切框", exact: true });
  await expect(frame).toBeFocused();

  const nudge = async (key: string, dx: number, dy: number): Promise<void> => {
    const before = await cropperBoxes(page);
    await page.keyboard.press(key);
    const after = await cropperBoxes(page);
    expectScreenPixels(
      after.frame.x - before.frame.x,
      dx,
      `${key} moves the frame one horizontal step`,
    );
    expectScreenPixels(
      after.frame.y - before.frame.y,
      dy,
      `${key} moves the frame one vertical step`,
    );
    expectScreenPixels(after.frame.width, before.frame.width, `${key} keeps the frame's width`);
    expectScreenPixels(after.frame.height, before.frame.height, `${key} keeps the frame's height`);
    expectPictureFixed(before, after, `${key} leaves the picture fixed`);
    expect(contains(after.picture, after.frame), `${key} keeps the frame inside the picture`).toBe(
      true,
    );
    await expect(frame).toBeFocused();
  };

  await nudge("ArrowRight", 1, 0);
  await nudge("ArrowDown", 0, 1);
  await nudge("ArrowLeft", -1, 0);
  await nudge("ArrowUp", 0, -1);
  await nudge("Shift+ArrowRight", 10, 0);
  await nudge("Shift+ArrowDown", 0, 10);
});

type KeyboardHandleMove = {
  name: (typeof HANDLE_NAMES)[number];
  key: "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown";
  left?: number;
  top?: number;
  right?: number;
  bottom?: number;
};

const KEYBOARD_HANDLE_MOVES: readonly KeyboardHandleMove[] = [
  { name: "左上角手柄", key: "ArrowRight", left: 1 },
  { name: "上边手柄", key: "ArrowDown", top: 1 },
  { name: "右上角手柄", key: "ArrowLeft", right: -1 },
  { name: "右边手柄", key: "ArrowLeft", right: -1 },
  { name: "右下角手柄", key: "ArrowUp", bottom: -1 },
  { name: "下边手柄", key: "ArrowUp", bottom: -1 },
  { name: "左下角手柄", key: "ArrowRight", left: 1 },
  { name: "左边手柄", key: "ArrowRight", left: 1 },
];

function arrowResized(
  before: { x: number; y: number; width: number; height: number },
  move: KeyboardHandleMove,
  pixels: number,
): { x: number; y: number; width: number; height: number } {
  const left = before.x + (move.left ?? 0) * pixels;
  const top = before.y + (move.top ?? 0) * pixels;
  const right = before.x + before.width + (move.right ?? 0) * pixels;
  const bottom = before.y + before.height + (move.bottom ?? 0) * pixels;

  return { x: left, y: top, width: right - left, height: bottom - top };
}

test("the eight named handles take arrow keys on their own side or corner, one screen pixel or ten with Shift", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await open(page);
  const photo = await jpeg(page.context());
  await chooseWithButton(page, photo);
  const whole = await readCropSize(page);
  const reset = page.getByRole("button", { name: "重置裁切", exact: true });

  for (const move of KEYBOARD_HANDLE_MOVES) {
    const handle = page.getByRole("button", { name: move.name, exact: true });
    await handle.focus();
    await expect(handle, move.name).toBeFocused();

    const boxesBefore = await cropperBoxes(page);
    await page.keyboard.press(move.key);
    const afterOne = await cropperBoxes(page);
    expectFrameNear(
      frameInStage(afterOne),
      arrowResized(frameInStage(boxesBefore), move, 1),
      `${move.name} resizes its own edge by one screen pixel`,
    );
    expect(
      contains(afterOne.picture, afterOne.frame),
      `${move.name} leaves the picture covering the frame`,
    ).toBe(true);
    await expect(handle).toBeFocused();

    await page.keyboard.press(`Shift+${move.key}`);
    const afterTen = await cropperBoxes(page);
    expectFrameNear(
      frameInStage(afterTen),
      arrowResized(frameInStage(afterOne), move, 10),
      `${move.name} resizes its own edge by ten screen pixels with Shift`,
    );
    expect(
      contains(afterTen.picture, afterTen.frame),
      `${move.name} leaves the picture covering the frame after ten pixels`,
    ).toBe(true);
    await expect(handle).toBeFocused();

    await reset.click();
    await expect(page.locator('[data-slot="cropper-crop-readout"]')).toHaveText(
      `裁切框 ${whole.width} × ${whole.height} 像素`,
    );
  }
});

test("the keyboard alone walks the named controls, moves the resized frame and exports what it framed", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await open(page);
  const photo = await jpeg(page.context());
  await chooseWithButton(page, photo);

  const frame = page.getByRole("application", { name: "裁切框", exact: true });
  const remove = page.getByRole("button", { name: "移除", exact: true });
  await remove.focus();
  for (const name of [
    "自由",
    "向左旋转 90°",
    "向右旋转 90°",
    "水平翻转",
    "垂直翻转",
    "三分线",
  ] as const) {
    await page.keyboard.press("Tab");
    if (name === "自由") {
      await expect(page.getByRole("radio", { name, exact: true })).toBeFocused();
    } else if (name === "三分线") {
      await expect(page.getByRole("switch", { name, exact: true })).toBeFocused();
    } else {
      await expect(page.getByRole("button", { name, exact: true })).toBeFocused();
    }
  }
  await page.keyboard.press("Tab");
  await expect(frame).toBeFocused();

  for (const name of HANDLE_NAMES) {
    await page.keyboard.press("Tab");
    const handle = page.getByRole("button", { name, exact: true });
    await expect(handle, name).toBeFocused();

    if (name === "右边手柄") {
      const beforeResize = await readCropSize(page);
      await page.keyboard.press("Shift+ArrowLeft");
      await page.keyboard.press("Shift+ArrowLeft");
      const afterResize = await readCropSize(page);
      expect(afterResize, "the focused handle's arrow keys change the crop frame").not.toEqual(
        beforeResize,
      );
    }
  }

  for (let back = 0; back < HANDLE_NAMES.length; back += 1) await page.keyboard.press("Shift+Tab");
  await expect(frame).toBeFocused();

  const beforeNudge = await cropperBoxes(page);
  await page.keyboard.press("Shift+ArrowRight");
  const afterNudge = await cropperBoxes(page);
  expectScreenPixels(
    afterNudge.frame.x - beforeNudge.frame.x,
    10,
    "Shift+ArrowRight moves the frame ten screen pixels",
  );
  expectScreenPixels(
    afterNudge.frame.width,
    beforeNudge.frame.width,
    "the move keeps the frame's width",
  );
  expectScreenPixels(
    afterNudge.frame.height,
    beforeNudge.frame.height,
    "the move keeps the frame's height",
  );
  expectPictureFixed(beforeNudge, afterNudge, "the picture stays fixed under the keyboard move");
  await expect(frame).toBeFocused();

  for (const name of HANDLE_NAMES) {
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name, exact: true }), name).toBeFocused();
  }
  await page.keyboard.press("Tab");
  await expect(page.getByRole("switch", { name: "圆形头像", exact: true })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("导出宽度（像素）", { exact: true })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("radio", { name: "PNG", exact: true })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "重置裁切", exact: true })).toBeFocused();
  await page.keyboard.press("Tab");
  const exportButton = page.getByRole("button", { name: "导出裁切图片", exact: true });
  await expect(exportButton).toBeFocused();
  await expect(exportButton).toBeEnabled();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("选择图片文件", { exact: true })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(exportButton).toBeFocused();

  const crop = await readCropSize(page);
  expect(crop).not.toEqual({ width: PHOTO_WIDTH, height: PHOTO_HEIGHT });
  const downloading = page.waitForEvent("download");
  await page.keyboard.press("Enter");
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("photo-裁切.png");
  const path = await download.path();
  if (path === null) throw new Error("the keyboard export produced no file to read");
  expect(readPngHeader(await readFile(path))).toEqual(crop);
});

test("handle arrow keys keep a fixed ratio and stop at the picture's bounds", async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  const photo = await jpeg(page.context());
  await chooseWithButton(page, photo);

  const right = page.getByRole("button", { name: "右边手柄", exact: true });
  const wholeBoxes = await cropperBoxes(page);
  const whole = frameInStage(wholeBoxes);
  await right.focus();

  // At 100% the frame is already the whole picture, so growing cannot leave it.
  await page.keyboard.press("Shift+ArrowRight");
  const unchanged = await cropperBoxes(page);
  expectFrameNear(frameInStage(unchanged), whole, "a handle cannot grow past the picture");
  expect(await readCropSize(page)).toEqual({ width: PHOTO_WIDTH, height: PHOTO_HEIGHT });

  await page.keyboard.press("Shift+ArrowLeft");
  const shrunk = await cropperBoxes(page);
  expectScreenPixels(
    frameInStage(shrunk).width,
    whole.width - 10,
    "the right handle's Shift+ArrowLeft takes ten screen pixels",
  );

  for (let press = 0; press < 40; press += 1) await page.keyboard.press("Shift+ArrowRight");
  const regrown = await cropperBoxes(page);
  expectFrameNear(frameInStage(regrown), whole, "growing stops again at the picture's right edge");
  expect(await readCropSize(page)).toEqual({ width: PHOTO_WIDTH, height: PHOTO_HEIGHT });
  expect(contains(regrown.picture, regrown.frame), "the picture covers the frame").toBe(true);

  const ratios = page.getByRole("radiogroup", { name: "常用比例" });
  const wide = ratios.getByRole("radio", { name: "16:9 封面", exact: true });
  await wide.click();
  await expect(wide).toHaveAttribute("aria-checked", "true");
  const wideBoxes = await cropperBoxes(page);
  const wideFrame = frameInStage(wideBoxes);
  expect(
    Math.abs(wideFrame.width / wideFrame.height - 16 / 9),
    "the 16:9 frame starts at its ratio",
  ).toBeLessThan(0.01);

  await right.focus();
  await page.keyboard.press("Shift+ArrowLeft");
  const sideBoxes = await cropperBoxes(page);
  const sideFrame = frameInStage(sideBoxes);
  expectScreenPixels(
    sideFrame.width,
    wideFrame.width - 10,
    "a fixed-ratio side handle takes the horizontal step",
  );
  expect(
    Math.abs(sideFrame.width / sideFrame.height - 16 / 9),
    "a fixed-ratio side handle keeps 16:9",
  ).toBeLessThan(0.01);
  expectScreenPixels(
    sideFrame.y + sideFrame.height / 2,
    wideFrame.y + wideFrame.height / 2,
    "a fixed-ratio side handle keeps the frame's vertical centre",
  );
  expect(contains(sideBoxes.picture, sideBoxes.frame)).toBe(true);
  const sideCrop = await readCropSize(page);
  expect(Math.abs(sideCrop.width / sideCrop.height - 16 / 9)).toBeLessThan(0.02);

  const southEast = page.getByRole("button", { name: "右下角手柄", exact: true });
  await southEast.focus();
  const cornerBefore = frameInStage(await cropperBoxes(page));
  await page.keyboard.press("Shift+ArrowLeft");
  const cornerBoxes = await cropperBoxes(page);
  const cornerAfter = frameInStage(cornerBoxes);
  expect(
    Math.abs(cornerAfter.width / cornerAfter.height - 16 / 9),
    "a fixed-ratio corner handle keeps 16:9",
  ).toBeLessThan(0.01);
  expectScreenPixels(cornerAfter.width, cornerBefore.width - 10, "the corner takes the step");
  expectScreenPixels(cornerAfter.x, cornerBefore.x, "the corner keeps its anchored left edge");
  expectScreenPixels(cornerAfter.y, cornerBefore.y, "the corner keeps its anchored top edge");
  expect(contains(cornerBoxes.picture, cornerBoxes.frame)).toBe(true);

  for (let press = 0; press < 40; press += 1) await page.keyboard.press("Shift+ArrowRight");
  const wideAgainBoxes = await cropperBoxes(page);
  const wideAgain = frameInStage(wideAgainBoxes);
  expectScreenPixels(
    wideAgain.width,
    wideFrame.width,
    "a fixed-ratio frame stops at the picture's bounds",
  );
  expectScreenPixels(
    wideAgain.height,
    wideFrame.height,
    "a fixed-ratio frame stops at the picture's bounds",
  );
  expect(contains(wideAgainBoxes.picture, wideAgainBoxes.frame)).toBe(true);
});

test("the result row is live, names the generated bytes, and only a real output edit takes it away", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await open(page);
  const photo = await jpeg(page.context(), { name: "photo.jpg" });

  const result = page.locator('[data-slot="cropper-result"]');
  const link = result.getByRole("link", { name: "下载", exact: true });
  const exportButton = page.getByRole("button", { name: "导出裁切图片", exact: true });
  const live = result.locator('[aria-live="polite"]');
  const ratios = page.getByRole("radiogroup", { name: "常用比例" });
  const formats = page.getByRole("radiogroup", { name: "导出格式" });
  const width = page.getByLabel("导出宽度（像素）", { exact: true });
  const quality = page.getByLabel("质量", { exact: true });

  await expect(result).toBeVisible();
  await expect(result).toContainText("先选择图片。");
  await expect(live).toHaveCount(1);

  await chooseWithButton(page, photo);

  const produce = async (): Promise<Buffer> => {
    const downloading = page.waitForEvent("download");
    await exportButton.click();
    const download = await downloading;
    const path = await download.path();
    if (path === null) throw new Error("the export produced no file to read");
    await expect(link).toBeVisible();
    return readFile(path);
  };

  const expectResult = async (): Promise<void> => {
    await expect(link).toBeVisible();
    await expect(live).toContainText("已生成 photo-裁切");
    await expect(exportButton).toBeEnabled();
  };

  const expectCleared = async (label: string): Promise<void> => {
    await expect(link, `${label} leaves no stale download`).toHaveCount(0);
    await expect(result, `${label} leaves no stale result sentence`).not.toContainText("已生成");
    await expect(exportButton, `${label} re-arms the export`).toBeEnabled();
    await expect(exportButton, `${label} restores the button label`).toHaveText("导出裁切图片");
  };

  const bytes = await produce();
  await expect(result).toContainText(
    `已生成 photo-裁切.png，320 × 200 像素，${Math.max(1, Math.round(bytes.byteLength / 1024))} KB。`,
  );
  await expectResult();

  // Equivalent width spellings plan the same bytes and leave the result in place.
  await width.fill("320");
  await expectResult();
  await width.fill("0320");
  await expectResult();
  await width.fill("");
  await expectResult();

  // Reselecting what is already chosen changes nothing.
  await ratios.getByRole("radio", { name: "自由", exact: true }).click();
  await formats.getByRole("radio", { name: "PNG", exact: true }).click();
  await expectResult();

  // The grid is a guide, never part of the output.
  await page.getByRole("switch", { name: "三分线", exact: true }).click();
  await expectResult();

  await dragBy(page, page.getByRole("button", { name: "右下角手柄", exact: true }), -24, -16);
  await expectCleared("a crop frame resize");
  await produce();

  await dragBy(page, page.locator('[data-slot="cropper-frame"]'), 12, 8);
  await expectCleared("a frame move");
  await produce();

  await ratios.getByRole("radio", { name: "1:1 头像", exact: true }).click();
  await expectCleared("a ratio");
  await produce();

  await page.getByRole("button", { name: "向右旋转 90°", exact: true }).click();
  await expectCleared("a rotation");
  await produce();

  await page.getByRole("button", { name: "水平翻转", exact: true }).click();
  await expectCleared("a flip");
  await produce();

  await page.getByRole("switch", { name: "圆形头像", exact: true }).click();
  await expectCleared("the circle switch");
  await produce();

  await page.getByRole("switch", { name: "圆形头像", exact: true }).click();
  await expectCleared("turning the circle off");
  await produce();

  await formats.getByRole("radio", { name: "JPEG", exact: true }).click();
  await expectCleared("a format");
  await produce();

  await width.fill("160");
  await expectCleared("a width");
  await produce();

  await quality.fill("80");
  await expectCleared("a quality");
  await produce();

  const replacement = await jpeg(page.context(), {
    width: 240,
    height: 180,
    name: "replacement.jpg",
  });
  await chooseWithButton(page, replacement, "换一张");
  await expect(page.getByText("replacement.jpg", { exact: true })).toBeVisible();
  await expectCleared("a new picture");
});

test("while an export runs the button reads 正在导出…, refuses a second start, and lands one download", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await open(page);
  const photo = await jpeg(page.context());
  await chooseWithButton(page, photo);

  const downloads: string[] = [];
  page.on("download", (download) => downloads.push(download.suggestedFilename()));

  await page.evaluate(() => {
    // oxlint-disable-next-line typescript/unbound-method -- the original is re-bound with `.call(this, ...)` inside the replacement.
    const original = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (callback, type, quality) {
      setTimeout(() => original.call(this, callback, type, quality), 600);
    };
  });

  const exportButton = page.getByRole("button", { name: "导出裁切图片", exact: true });
  const downloading = page.waitForEvent("download");
  await exportButton.click();

  const running = page.getByRole("button", { name: "正在导出…", exact: true });
  await expect(running).toBeVisible();
  await expect(running).toBeDisabled();

  // Even a forced DOM click on the running button cannot start a second run.
  await running.dispatchEvent("click");

  // Reselecting the ratio that is already chosen is not a change; the run lands.
  await page
    .getByRole("radiogroup", { name: "常用比例" })
    .getByRole("radio", {
      name: "自由",
      exact: true,
    })
    .click();

  const download = await downloading;
  expect(download.suggestedFilename()).toBe("photo-裁切.png");

  await expect(page.getByRole("button", { name: "导出裁切图片", exact: true })).toBeEnabled();
  const link = page
    .locator('[data-slot="cropper-result"]')
    .getByRole("link", { name: "下载", exact: true });
  await expect(link).toBeVisible();
  expect(downloads).toEqual(["photo-裁切.png"]);

  // A real change while the run is in flight may not leave its download behind.
  await exportButton.click();
  await expect(running).toBeVisible();
  await page
    .getByRole("radiogroup", { name: "常用比例" })
    .getByRole("radio", { name: "1:1 头像", exact: true })
    .click();
  await expect(running).toBeVisible();
  await expect(running).toBeDisabled();

  await expect(exportButton).toBeEnabled();
  await expect(link).toHaveCount(0);
  expect(downloads).toEqual(["photo-裁切.png"]);
});

test("a failed export shows its sentence, offers no download and leaves the encoder's text in the console", async ({
  page,
}) => {
  await open(page);
  const photo = await jpeg(page.context());
  await chooseWithButton(page, photo);

  const consoleErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  const downloads: string[] = [];
  page.on("download", (download) => downloads.push(download.suggestedFilename()));

  await page.evaluate(() => {
    // oxlint-disable-next-line typescript/unbound-method -- the original is re-bound with `.call(this, ...)` for the retry.
    const original = HTMLCanvasElement.prototype.toBlob;
    let refuse = true;
    HTMLCanvasElement.prototype.toBlob = function (callback, type, quality) {
      if (refuse) {
        refuse = false;
        callback(null);
        return;
      }
      original.call(this, callback, type, quality);
    };
  });

  const exportButton = page.getByRole("button", { name: "导出裁切图片", exact: true });
  const result = page.locator('[data-slot="cropper-result"]');
  const link = result.getByRole("link", { name: "下载", exact: true });
  await exportButton.click();

  await expect(result).toContainText("导出失败，请再试一次。");
  await expect(link).toHaveCount(0);
  await expect(result).not.toContainText("已生成");
  await expect(exportButton).toBeEnabled();
  await expect(exportButton).toHaveText("导出裁切图片");
  await expect(page.getByText(/encoder returned no bytes/i)).toHaveCount(0);
  expect(downloads).toEqual([]);
  expect(pageErrors).toEqual([]);
  expect(consoleErrors.join("\n")).toContain("encoder returned no bytes");

  // The failure does not trap the visitor: restore the encoder and retry.
  const downloading = page.waitForEvent("download");
  await exportButton.click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("photo-裁切.png");
  await expect(link).toBeVisible();
});
