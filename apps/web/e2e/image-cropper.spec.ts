import { readFile } from "node:fs/promises";

import { expect, test, type Page } from "@playwright/test";

import {
  chooseWithButton,
  decodePng,
  jpeg,
  open,
  readPngHeader,
  TOOL_PATH,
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
