import { readFile } from "node:fs/promises";

import { expect, test, type Page } from "@playwright/test";

import {
  chooseWithButton,
  decodeImage,
  decodePng,
  jpeg,
  noisyPng,
  open,
  readImageHeader,
  readPngHeader,
  TOOL_PATH,
  transparentImage,
} from "./image-cropper-page";

/**
 * The Tool's promise at the highest point a machine can reach: a real JPEG
 * chosen through the page's own 选择图片 button, the page's export button, and
 * the PNG that lands on disk read back without the page's code — the signature
 * and IHDR in Node, the pixels in a blank page's canvas.
 */

const TITLE = "图片裁切";
const SITE_NAME = "马库斯的大书箱";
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
  await expect(links.nth(1)).toContainText(TITLE);
  await expect(links.nth(1)).toContainText(DESCRIPTION);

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
  const picture = frame.locator("img");
  await expect(frame).toBeVisible();
  await expect(picture).toBeVisible();
  await expect(picture).toHaveJSProperty("naturalWidth", PHOTO_WIDTH);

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

test("导出格式 is one single-select choice of three equal items, PNG first, and 质量 belongs to JPEG and WebP", async ({
  page,
}) => {
  await open(page);
  const photo = await jpeg(page.context());
  await chooseWithButton(page, photo);

  const group = page.getByRole("radiogroup", { name: "导出格式" });
  await expect(group).toBeVisible();

  const png = group.getByRole("radio", { name: "PNG", exact: true });
  const jpegChoice = group.getByRole("radio", { name: "JPEG", exact: true });
  const webp = group.getByRole("radio", { name: "WebP", exact: true });
  await expect(group.getByRole("radio")).toHaveCount(3);
  await expect(png).toHaveAttribute("aria-checked", "true");
  await expect(jpegChoice).toHaveAttribute("aria-checked", "false");
  await expect(webp).toHaveAttribute("aria-checked", "false");

  const boxes = await Promise.all([png, jpegChoice, webp].map((item) => item.boundingBox()));
  const widths: number[] = [];
  for (const box of boxes) {
    if (box === null) throw new Error("a format choice has no box to measure");
    widths.push(box.width);
  }
  expect(
    Math.max(...widths) - Math.min(...widths),
    "the three format items are not equal width",
  ).toBeLessThanOrEqual(1);

  // PNG has no quality to offer, so the row is not rendered at all.
  await expect(page.getByLabel("质量", { exact: true })).toHaveCount(0);

  // Tab reaches the checked item; the arrow keys move the focus and the choice.
  await page.getByRole("button", { name: "导出裁切图片", exact: true }).focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(png).toBeFocused();

  await page.keyboard.press("ArrowRight");
  await expect(jpegChoice).toHaveAttribute("aria-checked", "true");
  await expect(jpegChoice).toBeFocused();
  await expect(png).toHaveAttribute("aria-checked", "false");

  const quality = page.getByLabel("质量", { exact: true });
  await expect(quality).toBeVisible();
  await expect(quality).toHaveAttribute("type", "range");
  await expect(quality).toHaveAttribute("min", "0");
  await expect(quality).toHaveAttribute("max", "100");
  await expect(quality).toHaveValue("90");

  await page.keyboard.press("ArrowRight");
  await expect(webp).toHaveAttribute("aria-checked", "true");
  await expect(quality).toBeVisible();

  await page.keyboard.press("ArrowLeft");
  await expect(jpegChoice).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("ArrowLeft");
  await expect(png).toHaveAttribute("aria-checked", "true");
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
