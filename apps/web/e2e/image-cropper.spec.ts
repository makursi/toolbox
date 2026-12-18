import { readFile } from "node:fs/promises";

import { expect, test, type CDPSession, type Page } from "@playwright/test";

import {
  chooseWithButton,
  contains,
  cropperBoxes,
  decodePng,
  dragBy,
  jpeg,
  open,
  readCropSize,
  readPngHeader,
  readZoomPercent,
  TOOL_PATH,
  type CropperBox,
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
  const picture = page.locator('[data-slot="cropper-picture"]');
  await expect(frame).toBeVisible();
  await expect(picture).toBeVisible();
  await expect(picture).toHaveJSProperty("naturalWidth", PHOTO_WIDTH);
  await expect(page.locator('[data-slot="cropper-crop-readout"]')).toHaveText(
    "裁切框 320 × 200 像素",
  );
  await expect(page.locator('[data-slot="cropper-zoom-readout"]')).toHaveText("100%");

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

test("a handle resize is clamped, dragging moves the picture without a jump, and the PNG is the crop", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const photo = await jpeg(page.context());
  await open(page);
  await chooseWithButton(page, photo);

  const initial = await cropperBoxes(page);
  const whole = frameInStage(initial);
  expect(await readCropSize(page)).toEqual({ width: PHOTO_WIDTH, height: PHOTO_HEIGHT });
  expect(await readZoomPercent(page)).toBe(100);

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

  // Dragging the handle beyond the picture stops at the stage's edge; the frame
  // comes back to the whole picture rather than leaving it.
  await dragBy(page, southEast, 420, 300);
  const regrown = await cropperBoxes(page);
  const back = frameInStage(regrown);
  expectNear(back.x, whole.x, "a clamped resize stops at the left picture edge");
  expectNear(back.y, whole.y, "a clamped resize stops at the top picture edge");
  expectNear(back.width, whole.width, "a clamped resize stops at the right picture edge");
  expectNear(back.height, whole.height, "a clamped resize stops at the bottom picture edge");
  expect(await readCropSize(page)).toEqual({ width: PHOTO_WIDTH, height: PHOTO_HEIGHT });

  const zoomInButton = page.getByRole("button", { name: "放大", exact: true });
  const zoomOutButton = page.getByRole("button", { name: "缩小", exact: true });
  for (let press = 0; press < 3; press += 1) await zoomInButton.click();
  expect(await readZoomPercent(page)).toBeGreaterThan(100);
  const zoomedCrop = await readCropSize(page);
  expect(zoomedCrop.width).toBeLessThan(PHOTO_WIDTH);
  expect(zoomedCrop.height).toBeLessThan(PHOTO_HEIGHT);

  const frame = page.locator('[data-slot="cropper-frame"]');
  const beforeDrag = await cropperBoxes(page);
  await dragBy(page, frame, 30, 20);
  const moved = await cropperBoxes(page);
  expectNear(moved.picture.x - beforeDrag.picture.x, 30, "the picture follows a drag right");
  expectNear(moved.picture.y - beforeDrag.picture.y, 20, "the picture follows a drag down");

  await dragBy(page, frame, 420, 300);
  const clamped = await cropperBoxes(page);
  expectNear(clamped.picture.x, clamped.stage.x, "a clamped drag stops at the picture's edge");
  expectNear(clamped.picture.y, clamped.stage.y, "a clamped drag stops at the picture's edge");

  await dragBy(page, frame, -30, -20);
  const pulledBack = await cropperBoxes(page);
  expectNear(
    pulledBack.picture.x - clamped.picture.x,
    -30,
    "dragging back follows the pointer without a jump",
  );
  expectNear(
    pulledBack.picture.y - clamped.picture.y,
    -20,
    "dragging back follows the pointer without a jump",
  );

  const beforeKeys = await readZoomPercent(page);
  await page.keyboard.press("Equal");
  await expect.poll(async () => readZoomPercent(page)).toBeGreaterThan(beforeKeys);
  await page.keyboard.press("Minus");
  await expect.poll(async () => readZoomPercent(page)).toBe(beforeKeys);

  for (let press = 0; press < 10; press += 1) await zoomOutButton.click();
  expect(await readZoomPercent(page)).toBe(100);
  expect(await readCropSize(page)).toEqual({ width: PHOTO_WIDTH, height: PHOTO_HEIGHT });
});

test.describe("wheel over the stage", () => {
  test.use({ viewport: { width: 900, height: 600 } });

  test("a plain wheel scrolls the page while Ctrl+wheel zooms the picture", async ({ page }) => {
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
    expect(await readZoomPercent(page), "a plain wheel does not zoom").toBe(100);
    expect(await readCropSize(page)).toEqual({ width: PHOTO_WIDTH, height: PHOTO_HEIGHT });

    await page.evaluate(() => window.scrollTo(0, 0));
    const canceled = await page.evaluate(() => {
      const target = document.querySelector('[data-slot="cropper-stage-view"]');
      if (!(target instanceof HTMLElement)) throw new Error("the stage is not on the page");
      return !target.dispatchEvent(
        new WheelEvent("wheel", {
          bubbles: true,
          cancelable: true,
          ctrlKey: true,
          deltaY: -120,
        }),
      );
    });
    expect(canceled, "Ctrl+wheel over the stage does not fall through to scroll").toBe(true);
    await expect.poll(async () => readZoomPercent(page)).toBeGreaterThan(100);
    expect((await readCropSize(page)).width).toBeLessThan(PHOTO_WIDTH);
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

  test("a pinch inside the stage zooms the picture and the exported PNG is the zoomed crop", async ({
    page,
  }) => {
    const photo = await jpeg(page.context());
    await open(page);
    await chooseWithButton(page, photo);

    const stage = page.locator('[data-slot="cropper-stage-view"]');
    await stage.scrollIntoViewIfNeeded();
    const box = await stage.boundingBox();
    if (box === null) throw new Error("the stage has no box to pinch inside");
    const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    expect(await readZoomPercent(page)).toBe(100);

    const session = await page.context().newCDPSession(page);
    await pinch(session, centre, 30, 90);

    await expect.poll(async () => readZoomPercent(page)).toBeGreaterThan(100);
    const crop = await readCropSize(page);
    expect(crop.width).toBeLessThan(PHOTO_WIDTH);
    expect(crop.height).toBeLessThan(PHOTO_HEIGHT);

    const downloading = page.waitForEvent("download");
    await page.getByRole("button", { name: "导出裁切图片", exact: true }).click();
    const download = await downloading;
    const path = await download.path();
    if (path === null) throw new Error("the pinched export produced no file to read");
    expect(readPngHeader(await readFile(path))).toEqual(crop);
  });
});
