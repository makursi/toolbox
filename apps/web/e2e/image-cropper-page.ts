import { expect, type BrowserContext, type Locator, type Page } from "@playwright/test";

/**
 * How the gate drives the Image cropper Tool.
 *
 * Everything here is a page-level action or a reading of the bytes that came
 * out, because this is where the spec sits: a real browser, the production
 * build, a real JPEG through the page's own picker, and a PNG read back with a
 * Node header reader and a blank page's canvas.
 */

export const TOOL_PATH = "/tools/image-cropper";

export const PNG_SIGNATURE = "89504e470d0a1a0a";

/** Open the Tool and wait until React has claimed the page. */
export async function open(page: Page): Promise<void> {
  await page.goto(TOOL_PATH);
  await page.waitForFunction(() =>
    [...document.querySelectorAll("body *")].some((element) =>
      Object.keys(element).some((key) => key.startsWith("__reactFiber")),
    ),
  );
}

export type NamedBytes = { name: string; mimeType: string; buffer: Buffer };

/**
 * A JPEG, built by the browser's own canvas encoder, with four clearly coloured
 * quadrants (red, green / blue, yellow). The colours prove the exported pixels
 * were drawn from the chosen picture and stayed in their corners.
 *
 * It is built in a page of its own (`AGENTS.md` → Gotchas: build a large
 * fixture in a page that is not the one under test), decoded back, and its
 * dimensions checked before it is handed over.
 */
export async function jpeg(
  context: BrowserContext,
  options: { width?: number; height?: number; name?: string } = {},
): Promise<NamedBytes> {
  const width = options.width ?? 320;
  const height = options.height ?? 200;
  const name = options.name ?? "photo.jpg";

  const builder = await context.newPage();

  try {
    const dataUrl = await builder.evaluate(
      ({ width: canvasWidth, height: canvasHeight }) => {
        const canvas = document.createElement("canvas");
        canvas.width = canvasWidth;
        canvas.height = canvasHeight;
        const context2d = canvas.getContext("2d");
        if (context2d === null) throw new Error("no 2d context to build the fixture in");

        const halfWidth = Math.round(canvasWidth / 2);
        const halfHeight = Math.round(canvasHeight / 2);

        context2d.fillStyle = "#e81c1c";
        context2d.fillRect(0, 0, halfWidth, halfHeight);
        context2d.fillStyle = "#1ce81c";
        context2d.fillRect(halfWidth, 0, canvasWidth - halfWidth, halfHeight);
        context2d.fillStyle = "#1c1ce8";
        context2d.fillRect(0, halfHeight, halfWidth, canvasHeight - halfHeight);
        context2d.fillStyle = "#e8e81c";
        context2d.fillRect(
          halfWidth,
          halfHeight,
          canvasWidth - halfWidth,
          canvasHeight - halfHeight,
        );

        return canvas.toDataURL("image/jpeg", 0.95);
      },
      { width, height },
    );

    const buffer = Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
    expect(buffer.subarray(0, 3).toString("hex"), "the fixture is not a JPEG").toBe("ffd8ff");

    const decoded = await builder.evaluate(async (source) => {
      const image = new Image();
      image.src = source;
      await image.decode();

      return { width: image.naturalWidth, height: image.naturalHeight };
    }, dataUrl);
    expect(decoded).toEqual({ width, height });

    return { name, mimeType: "image/jpeg", buffer };
  } finally {
    await builder.close();
  }
}

/**
 * Choose one file through the page's own 选择图片 button and its picker.
 *
 * The file chooser is what the real button opens; driving that event is the
 * page-level claim that the button is the way in.
 */
export async function chooseWithButton(page: Page, file: NamedBytes): Promise<void> {
  const choosing = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "选择图片", exact: true }).click();
  const chooser = await choosing;
  await chooser.setFiles(file);
}

/** The PNG signature and IHDR dimensions, read in Node without the page's code. */
export function readPngHeader(bytes: Buffer): { width: number; height: number } {
  expect(bytes.subarray(0, 8).toString("hex"), "the download is not a PNG").toBe(PNG_SIGNATURE);
  expect(bytes.subarray(12, 16).toString("latin1"), "the PNG has no IHDR first").toBe("IHDR");

  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

export type DecodedPng = {
  width: number;
  height: number;
  /** The centre of each quadrant, in reading order: top-left, top-right, bottom-left, bottom-right. */
  quadrants: number[][];
  /** The four corner pixels, in reading order: top-left, top-right, bottom-left, bottom-right. */
  corners: number[][];
};

/** Decode a downloaded PNG in a blank page's canvas and read its quadrant centres. */
export async function decodePng(context: BrowserContext, bytes: Buffer): Promise<DecodedPng> {
  const reader = await context.newPage();

  try {
    return await reader.evaluate(async (base64) => {
      const binary = atob(base64);
      const data = Uint8Array.from(binary, (character) => character.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([data], { type: "image/png" }));

      try {
        const canvas = document.createElement("canvas");
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        const context2d = canvas.getContext("2d");
        if (context2d === null) throw new Error("no 2d context to read the PNG in");

        context2d.drawImage(bitmap, 0, 0);
        const at = (x: number, y: number): number[] => [...context2d.getImageData(x, y, 1, 1).data];
        const quarterWidth = Math.floor(bitmap.width / 4);
        const quarterHeight = Math.floor(bitmap.height / 4);

        return {
          width: bitmap.width,
          height: bitmap.height,
          quadrants: [
            at(quarterWidth, quarterHeight),
            at(bitmap.width - quarterWidth, quarterHeight),
            at(quarterWidth, bitmap.height - quarterHeight),
            at(bitmap.width - quarterWidth, bitmap.height - quarterHeight),
          ],
          corners: [
            at(0, 0),
            at(bitmap.width - 1, 0),
            at(0, bitmap.height - 1),
            at(bitmap.width - 1, bitmap.height - 1),
          ],
        };
      } finally {
        bitmap.close();
      }
    }, bytes.toString("base64"));
  } finally {
    await reader.close();
  }
}

export type CropperBox = { x: number; y: number; width: number; height: number };

/** The rendered boxes of the stage, the crop frame and the displayed picture. */
export async function cropperBoxes(
  page: Page,
  options: { scroll?: boolean } = {},
): Promise<{ stage: CropperBox; frame: CropperBox; picture: CropperBox }> {
  const measure = async (slot: string): Promise<CropperBox> => {
    const locator = page.locator(`[data-slot="${slot}"]`);
    if (options.scroll !== false) await locator.scrollIntoViewIfNeeded();
    await expect(locator).toBeVisible();
    const box = await locator.boundingBox();
    if (box === null) throw new Error(`the ${slot} has no box to measure`);
    return box;
  };

  return {
    stage: await measure("cropper-stage-view"),
    frame: await measure("cropper-frame"),
    picture: await measure("cropper-picture"),
  };
}

/** The crop readout's width and height in upright source pixels. */
export async function readCropSize(page: Page): Promise<{ width: number; height: number }> {
  const text = (await page.locator('[data-slot="cropper-crop-readout"]').innerText()).trim();
  const match = /^裁切框 (\d+) × (\d+) 像素$/.exec(text);
  if (match === null) throw new Error(`the crop readout did not parse: ${text}`);
  return { width: Number(match[1]), height: Number(match[2]) };
}

/** The zoom readout as a whole percentage. */
export async function readZoomPercent(page: Page): Promise<number> {
  const text = (await page.locator('[data-slot="cropper-zoom-readout"]').innerText()).trim();
  const match = /^(\d+)%$/.exec(text);
  if (match === null) throw new Error(`the zoom readout did not parse: ${text}`);
  return Number(match[1]);
}

/** Drag a locator's centre by a viewport delta with the real mouse. */
export async function dragBy(
  page: Page,
  locator: Locator,
  deltaX: number,
  deltaY: number,
): Promise<void> {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (box === null) throw new Error("the handle or frame to drag has no box");
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const viewport = page.viewportSize();
  if (
    viewport !== null &&
    (point.x < 0 || point.y < 0 || point.x >= viewport.width || point.y >= viewport.height)
  ) {
    throw new Error(
      `the drag starts at ${Math.round(point.x)},${Math.round(point.y)}, outside the ${viewport.width}×${viewport.height} viewport`,
    );
  }

  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  await page.mouse.move(point.x + deltaX, point.y + deltaY, { steps: 12 });
  await page.mouse.up();
}

/** Whether one box contains another, with the one-pixel slack of a rendered hairline. */
export function contains(outer: CropperBox, inner: CropperBox): boolean {
  const slack = 1;
  return (
    inner.x >= outer.x - slack &&
    inner.y >= outer.y - slack &&
    inner.x + inner.width <= outer.x + outer.width + slack &&
    inner.y + inner.height <= outer.y + outer.height + slack
  );
}
