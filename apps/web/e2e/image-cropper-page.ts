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

type CanvasImageOptions = { width?: number; height?: number; name?: string };

/**
 * A picture in one of the accepted formats, built by the browser's own canvas
 * encoder, with four clearly coloured quadrants (red, green / blue, yellow).
 *
 * It is built in a page of its own (`AGENTS.md` → Gotchas: build a large
 * fixture in a page that is not the one under test), decoded back, and its
 * dimensions checked before it is handed over.
 */
async function canvasImage(
  context: BrowserContext,
  format: "jpeg" | "png" | "webp",
  options: CanvasImageOptions = {},
): Promise<NamedBytes> {
  const width = options.width ?? 320;
  const height = options.height ?? 200;
  const extension = format === "jpeg" ? "jpg" : format;
  const name = options.name ?? `photo.${extension}`;
  const type = `image/${format}`;

  const builder = await context.newPage();

  try {
    const dataUrl = await builder.evaluate(
      ({ width: canvasWidth, height: canvasHeight, type: canvasType }) => {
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

        return canvas.toDataURL(canvasType, 0.95);
      },
      { width, height, type },
    );

    const buffer = Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
    if (format === "jpeg") {
      expect(buffer.subarray(0, 3).toString("hex"), "the fixture is not a JPEG").toBe("ffd8ff");
    } else if (format === "png") {
      expect(buffer.subarray(0, 8).toString("hex"), "the fixture is not a PNG").toBe(PNG_SIGNATURE);
    } else {
      expect(buffer.subarray(0, 4).toString("latin1"), "the fixture is not a WebP").toBe("RIFF");
      expect(buffer.subarray(8, 12).toString("latin1"), "the fixture is not a WebP").toBe("WEBP");
    }

    const decoded = await builder.evaluate(async (source) => {
      const image = new Image();
      image.src = source;
      await image.decode();

      return { width: image.naturalWidth, height: image.naturalHeight };
    }, dataUrl);
    expect(decoded).toEqual({ width, height });

    return { name, mimeType: type, buffer };
  } finally {
    await builder.close();
  }
}

export async function jpeg(
  context: BrowserContext,
  options: CanvasImageOptions = {},
): Promise<NamedBytes> {
  return canvasImage(context, "jpeg", options);
}

export async function png(
  context: BrowserContext,
  options: CanvasImageOptions = {},
): Promise<NamedBytes> {
  return canvasImage(context, "png", options);
}

export async function webp(
  context: BrowserContext,
  options: CanvasImageOptions = {},
): Promise<NamedBytes> {
  return canvasImage(context, "webp", options);
}

/**
 * Choose one file through the page's own 选择图片 button and its picker.
 *
 * The file chooser is what the real button opens; driving that event is the
 * page-level claim that the button is the way in.
 */
export async function chooseWithButton(
  page: Page,
  file: NamedBytes,
  buttonName = "选择图片",
): Promise<void> {
  const choosing = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: buttonName, exact: true }).click();
  const chooser = await choosing;
  await chooser.setFiles(file);
}

type TransferEntry = { name: string; mimeType: string; base64: string };

function transferEntries(files: readonly NamedBytes[]): TransferEntry[] {
  return files.map((file) => ({
    name: file.name,
    mimeType: file.mimeType,
    base64: file.buffer.toString("base64"),
  }));
}

/**
 * Drop real files onto the body, the way a visitor drops them anywhere on the
 * page. `delayMs` gives the dropped files a slow `arrayBuffer` so the reading
 * state can be observed before the bytes arrive.
 */
export async function dropFiles(
  page: Page,
  files: readonly NamedBytes[],
  readDelayMs = 0,
): Promise<void> {
  await page.evaluate(
    ({ entries, delayMs }) => {
      const transfer = new DataTransfer();
      for (const entry of entries) {
        const binary = atob(entry.base64);
        const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
        const file =
          delayMs > 0
            ? new (class SlowFile extends File {
                override async arrayBuffer(): Promise<ArrayBuffer> {
                  await new Promise<void>((resolve) => setTimeout(resolve, delayMs));
                  return super.arrayBuffer();
                }
              })([bytes], entry.name, { type: entry.mimeType })
            : new File([bytes], entry.name, { type: entry.mimeType });
        transfer.items.add(file);
      }

      document.body.dispatchEvent(
        new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: transfer }),
      );
    },
    { entries: transferEntries(files), delayMs: readDelayMs },
  );
}

/** Paste real files from a clipboard payload onto the body. */
export async function pasteFiles(page: Page, files: readonly NamedBytes[]): Promise<void> {
  await page.evaluate((entries) => {
    const transfer = new DataTransfer();
    for (const entry of entries) {
      const binary = atob(entry.base64);
      const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
      transfer.items.add(new File([bytes], entry.name, { type: entry.mimeType }));
    }

    document.body.dispatchEvent(
      new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: transfer }),
    );
  }, transferEntries(files));
}

function pngChunk(type: string, payload: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(payload.length);

  return Buffer.concat([length, Buffer.from(type, "latin1"), payload, Buffer.alloc(4)]);
}

/**
 * A PNG that stops after its header (and any extra chunks): enough for header
 * admission, never enough to decode.
 */
export function pngHeader(width: number, height: number, extraChunks: Buffer[] = []): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;

  return Buffer.concat([
    Buffer.from(PNG_SIGNATURE, "hex"),
    pngChunk("IHDR", ihdr),
    ...extraChunks,
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

/** An APNG header with the `acTL` chunk that declares its animation. */
export function apng(): Buffer {
  const actl = Buffer.alloc(8);
  actl.writeUInt32BE(2, 0);

  return pngHeader(4, 4, [pngChunk("acTL", actl)]);
}

function riffChunk(type: string, payload: Buffer): Buffer {
  const header = Buffer.alloc(8);
  header.write(type, 0, "latin1");
  header.writeUInt32LE(payload.length, 4);

  return Buffer.concat([
    header,
    payload,
    payload.length % 2 === 1 ? Buffer.alloc(1) : Buffer.alloc(0),
  ]);
}

/** A WebP whose VP8X flags mark it as an animation. */
export function animatedWebp(): Buffer {
  const vp8x = Buffer.from([0x02, 0, 0, 0, 3, 0, 0, 3, 0, 0]);
  const chunks = Buffer.concat([riffChunk("VP8X", vp8x), riffChunk("ANIM", Buffer.alloc(6))]);
  const header = Buffer.alloc(12);
  header.write("RIFF", 0, "latin1");
  header.writeUInt32LE(4 + chunks.length, 4);
  header.write("WEBP", 8, "latin1");

  return Buffer.concat([header, chunks]);
}

/** Put an `APP1/Exif` segment carrying `orientation` directly after the JPEG's SOI. */
export function withExifOrientation(jpegBytes: Buffer, orientation: number): Buffer {
  const exif = Buffer.from([
    0x45,
    0x78,
    0x69,
    0x66,
    0x00,
    0x00,
    0x49,
    0x49,
    0x2a,
    0x00,
    0x08,
    0x00,
    0x00,
    0x00,
    0x01,
    0x00,
    0x12,
    0x01,
    0x03,
    0x00,
    0x01,
    0x00,
    0x00,
    0x00,
    orientation,
    0x00,
    0x00,
    0x00,
    0x00,
    0x00,
    0x00,
    0x00,
  ]);
  const app1 = Buffer.alloc(4);
  app1[0] = 0xff;
  app1[1] = 0xe1;
  app1.writeUInt16BE(exif.length + 2, 2);

  return Buffer.concat([jpegBytes.subarray(0, 2), app1, exif, jpegBytes.subarray(2)]);
}

/** Read the preview's drawn pixels from a canvas at its upright, expected size. */
export async function readPreviewQuadrants(
  page: Page,
  size: { width: number; height: number },
): Promise<number[][]> {
  const image = page.locator('[data-slot="cropper-picture"]');
  await expect(image).toBeVisible();

  return await image.evaluate(async (element, dimensions) => {
    if (!(element instanceof HTMLImageElement)) throw new Error("the preview is not an image");
    await element.decode();
    const canvas = document.createElement("canvas");
    canvas.width = dimensions.width;
    canvas.height = dimensions.height;
    const context = canvas.getContext("2d");
    if (context === null) throw new Error("no 2d context to read the preview in");

    context.drawImage(element, 0, 0, dimensions.width, dimensions.height);
    const at = (x: number, y: number): number[] => [...context.getImageData(x, y, 1, 1).data];
    const quarterWidth = Math.floor(dimensions.width / 4);
    const quarterHeight = Math.floor(dimensions.height / 4);

    return [
      at(quarterWidth, quarterHeight),
      at(dimensions.width - quarterWidth, quarterHeight),
      at(quarterWidth, dimensions.height - quarterHeight),
      at(dimensions.width - quarterWidth, dimensions.height - quarterHeight),
    ];
  }, size);
}

/** Read the quadrant centres of the preview as it is rendered on the stage. */
export async function readRenderedQuadrants(page: Page): Promise<number[][]> {
  const stage = page.locator('[data-slot="cropper-stage-view"]');
  await stage.scrollIntoViewIfNeeded();
  const screenshot = await stage.screenshot({ animations: "disabled" });
  return (await decodeImage(page.context(), screenshot, "image/png")).quadrants;
}

/** Read rendered stage pixels at positions given as fractions of the stage's box. */
export async function readRenderedPixelsAt(
  page: Page,
  fractions: readonly { x: number; y: number }[],
): Promise<number[][]> {
  const stage = page.locator('[data-slot="cropper-stage-view"]');
  await stage.scrollIntoViewIfNeeded();
  const screenshot = await stage.screenshot({ animations: "disabled" });
  const { width, height } = readPngHeader(screenshot);
  const points = fractions.map(({ x, y }) => ({
    x: Math.min(width - 1, Math.max(0, Math.floor(x * width))),
    y: Math.min(height - 1, Math.max(0, Math.floor(y * height))),
  }));
  return readPixelsAt(page.context(), screenshot, "image/png", points);
}

/** Read the RGBA pixels at the named points of an encoded image. */
export async function readPixelsAt(
  context: BrowserContext,
  bytes: Buffer,
  mimeType: string,
  points: readonly { x: number; y: number }[],
): Promise<number[][]> {
  const reader = await context.newPage();

  try {
    return await reader.evaluate(
      async ({ base64, type, at }) => {
        const binary = atob(base64);
        const data = Uint8Array.from(binary, (character) => character.charCodeAt(0));
        const bitmap = await createImageBitmap(new Blob([data], { type }));

        try {
          const canvas = document.createElement("canvas");
          canvas.width = bitmap.width;
          canvas.height = bitmap.height;
          const context2d = canvas.getContext("2d");
          if (context2d === null) throw new Error("no 2d context to read the image in");

          context2d.drawImage(bitmap, 0, 0);
          return at.map(({ x, y }) => [...context2d.getImageData(x, y, 1, 1).data]);
        } finally {
          bitmap.close();
        }
      },
      { base64: bytes.toString("base64"), type: mimeType, at: points },
    );
  } finally {
    await reader.close();
  }
}

export type AlphaCounts = { transparent: number; partial: number; opaque: number };

/** Count fully transparent, partly transparent and opaque pixels in an encoded image. */
export async function readAlphaCounts(
  context: BrowserContext,
  bytes: Buffer,
  mimeType: string,
): Promise<AlphaCounts> {
  const reader = await context.newPage();

  try {
    return await reader.evaluate(
      async ({ base64, type }) => {
        const binary = atob(base64);
        const data = Uint8Array.from(binary, (character) => character.charCodeAt(0));
        const bitmap = await createImageBitmap(new Blob([data], { type }));

        try {
          const canvas = document.createElement("canvas");
          canvas.width = bitmap.width;
          canvas.height = bitmap.height;
          const context2d = canvas.getContext("2d");
          if (context2d === null) throw new Error("no 2d context to read the image in");

          context2d.drawImage(bitmap, 0, 0);
          const pixels = context2d.getImageData(0, 0, bitmap.width, bitmap.height).data;
          let transparent = 0;
          let partial = 0;
          let opaque = 0;
          for (let index = 3; index < pixels.length; index += 4) {
            const alpha = pixels[index];
            if (alpha === 0) transparent += 1;
            else if (alpha === 255) opaque += 1;
            else partial += 1;
          }

          return { transparent, partial, opaque };
        } finally {
          bitmap.close();
        }
      },
      { base64: bytes.toString("base64"), type: mimeType },
    );
  } finally {
    await reader.close();
  }
}

/** The PNG signature and IHDR dimensions, read in Node without the page's code. */
export function readPngHeader(bytes: Buffer): { width: number; height: number } {
  expect(bytes.subarray(0, 8).toString("hex"), "the download is not a PNG").toBe(PNG_SIGNATURE);
  expect(bytes.subarray(12, 16).toString("latin1"), "the PNG has no IHDR first").toBe("IHDR");

  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

/** The JPEG signature and the first start-of-frame's dimensions, read in Node. */
export function readJpegHeader(bytes: Buffer): { width: number; height: number } {
  expect(bytes.subarray(0, 3).toString("hex"), "the download is not a JPEG").toBe("ffd8ff");

  let offset = 2;

  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) throw new Error(`the JPEG has no marker at byte ${String(offset)}`);

    const marker = bytes[offset + 1];
    if (
      marker === 0xd8 ||
      marker === 0x01 ||
      (marker !== undefined && marker >= 0xd0 && marker <= 0xd7)
    ) {
      offset += 2;
      continue;
    }
    if (marker === 0xd9 || marker === 0xda) break;

    const length = bytes.readUInt16BE(offset + 2);
    const startOfFrame =
      marker !== undefined &&
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc;

    if (startOfFrame) {
      return { width: bytes.readUInt16BE(offset + 7), height: bytes.readUInt16BE(offset + 5) };
    }

    offset += 2 + length;
  }

  throw new Error("the JPEG has no start-of-frame marker");
}

/** The WebP container and its canvas dimensions (VP8X, lossy VP8 or lossless VP8L), read in Node. */
export function readWebpHeader(bytes: Buffer): { width: number; height: number } {
  expect(bytes.subarray(0, 4).toString("latin1"), "the download is not RIFF").toBe("RIFF");
  expect(bytes.subarray(8, 12).toString("latin1"), "the download is not WebP").toBe("WEBP");

  const chunk = bytes.subarray(12, 16).toString("latin1");
  if (chunk === "VP8X") {
    return { width: 1 + bytes.readUIntLE(24, 3), height: 1 + bytes.readUIntLE(27, 3) };
  }
  if (chunk === "VP8 ") {
    expect(bytes.subarray(23, 26).toString("hex"), "the WebP keyframe start code").toBe("9d012a");
    return {
      width: bytes.readUInt16LE(26) & 0x3fff,
      height: bytes.readUInt16LE(28) & 0x3fff,
    };
  }
  if (chunk === "VP8L") {
    expect(bytes[20], "the WebP lossless signature").toBe(0x2f);
    const bits = bytes.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }

  throw new Error(`the WebP's first chunk is ${chunk}`);
}

export type ImageHeader = {
  format: "png" | "jpeg" | "webp";
  width: number;
  height: number;
};

/** Read which of the three containers the download is and its dimensions, from its own bytes. */
export function readImageHeader(bytes: Buffer): ImageHeader {
  if (bytes.subarray(0, 8).toString("hex") === PNG_SIGNATURE) {
    return { format: "png", ...readPngHeader(bytes) };
  }
  if (bytes.subarray(0, 3).toString("hex") === "ffd8ff") {
    return { format: "jpeg", ...readJpegHeader(bytes) };
  }
  if (
    bytes.subarray(0, 4).toString("latin1") === "RIFF" &&
    bytes.subarray(8, 12).toString("latin1") === "WEBP"
  ) {
    return { format: "webp", ...readWebpHeader(bytes) };
  }

  throw new Error(
    `the download is none of PNG, JPEG or WebP: ${bytes.subarray(0, 12).toString("hex")}`,
  );
}

export type DecodedImage = {
  width: number;
  height: number;
  /** The centre of each quadrant, in reading order: top-left, top-right, bottom-left, bottom-right. */
  quadrants: number[][];
  /** The four corner pixels, in reading order: top-left, top-right, bottom-left, bottom-right. */
  corners: number[][];
};

/** Decode a downloaded image in a blank page's canvas and read its quadrant centres. */
export async function decodeImage(
  context: BrowserContext,
  bytes: Buffer,
  mimeType: string,
): Promise<DecodedImage> {
  const reader = await context.newPage();

  try {
    return await reader.evaluate(
      async ({ base64, type }) => {
        const binary = atob(base64);
        const data = Uint8Array.from(binary, (character) => character.charCodeAt(0));
        const bitmap = await createImageBitmap(new Blob([data], { type }));

        try {
          const canvas = document.createElement("canvas");
          canvas.width = bitmap.width;
          canvas.height = bitmap.height;
          const context2d = canvas.getContext("2d");
          if (context2d === null) throw new Error("no 2d context to read the image in");

          context2d.drawImage(bitmap, 0, 0);
          const at = (x: number, y: number): number[] => [
            ...context2d.getImageData(x, y, 1, 1).data,
          ];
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
      },
      { base64: bytes.toString("base64"), type: mimeType },
    );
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

/** Decode a downloaded PNG in a blank page's canvas and read its quadrant centres. */
export function decodePng(context: BrowserContext, bytes: Buffer): Promise<DecodedImage> {
  return decodeImage(context, bytes, "image/png");
}

/**
 * A 64×48 PNG or WebP, transparent on the left half and opaque red on the right.
 *
 * Built by the browser's own canvas encoder in a page of its own, and its pixels
 * are checked before it is handed over, so the white-and-transparent claims
 * downstream speak in terms of what the encoder actually wrote.
 */
export async function transparentImage(
  context: BrowserContext,
  format: "png" | "webp",
  name = `half-transparent.${format}`,
): Promise<NamedBytes> {
  const builder = await context.newPage();

  try {
    const dataUrl = await builder.evaluate((kind) => {
      const canvas = document.createElement("canvas");
      canvas.width = 64;
      canvas.height = 48;
      const context2d = canvas.getContext("2d");
      if (context2d === null) throw new Error("no 2d context to build the fixture in");

      // The left half is never painted, so it stays transparent.
      context2d.fillStyle = "#ff0000";
      context2d.fillRect(32, 0, 32, 48);

      return canvas.toDataURL(kind === "png" ? "image/png" : "image/webp", 0.95);
    }, format);

    const buffer = Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
    if (format === "png") {
      expect(readPngHeader(buffer), "the fixture is not a 64×48 PNG").toEqual({
        width: 64,
        height: 48,
      });
    } else {
      expect(readWebpHeader(buffer), "the fixture is not a 64×48 WebP").toEqual({
        width: 64,
        height: 48,
      });
    }

    const decoded = await builder.evaluate(async (source) => {
      const image = new Image();
      image.src = source;
      await image.decode();

      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context2d = canvas.getContext("2d");
      if (context2d === null) throw new Error("no 2d context to read the fixture in");

      context2d.drawImage(image, 0, 0);
      const at = (x: number, y: number): number[] => [...context2d.getImageData(x, y, 1, 1).data];

      return {
        width: image.naturalWidth,
        height: image.naturalHeight,
        left: at(8, 24),
        right: at(56, 24),
      };
    }, dataUrl);

    expect(decoded.width, "the transparent fixture's width").toBe(64);
    expect(decoded.height, "the transparent fixture's height").toBe(48);
    expect(decoded.left[3], "the transparent half is not transparent").toBe(0);
    expect(decoded.right[3], "the red half is not opaque").toBe(255);
    expect(decoded.right[0], "the right half is not red").toBeGreaterThan(200);

    return { name, mimeType: format === "png" ? "image/png" : "image/webp", buffer };
  } finally {
    await builder.close();
  }
}

/**
 * A 320×200 PNG of deterministic per-pixel noise, so its size tracks the encoder's
 * quality instead of a flat fill's.
 *
 * Checked to be incompressible before it is handed over: a periodic "noise"
 * fixture compresses to nothing and would make a size assertion pass on an image
 * that has none (`AGENTS.md` → Gotchas).
 */
export async function noisyPng(
  context: BrowserContext,
  options: { width?: number; height?: number; name?: string } = {},
): Promise<NamedBytes> {
  const width = options.width ?? 320;
  const height = options.height ?? 200;
  const name = options.name ?? "noise.png";

  const builder = await context.newPage();

  try {
    const dataUrl = await builder.evaluate(
      ({ width: canvasWidth, height: canvasHeight }) => {
        const canvas = document.createElement("canvas");
        canvas.width = canvasWidth;
        canvas.height = canvasHeight;
        const context2d = canvas.getContext("2d");
        if (context2d === null) throw new Error("no 2d context to build the fixture in");

        const pixels = context2d.createImageData(canvasWidth, canvasHeight);
        let state = 0x12345678;

        for (let index = 0; index < pixels.data.length; index += 4) {
          state ^= state << 13;
          state ^= state >>> 17;
          state ^= state << 5;
          state >>>= 0;
          pixels.data[index] = state & 0xff;
          pixels.data[index + 1] = (state >>> 8) & 0xff;
          pixels.data[index + 2] = (state >>> 16) & 0xff;
          pixels.data[index + 3] = 255;
        }

        context2d.putImageData(pixels, 0, 0);
        return canvas.toDataURL("image/png");
      },
      { width, height },
    );

    const buffer = Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
    expect(readPngHeader(buffer), "the noise fixture's dimensions").toEqual({ width, height });
    expect(
      buffer.byteLength,
      "the noise fixture compressed to less than a byte per pixel",
    ).toBeGreaterThan(width * height);

    return { name, mimeType: "image/png", buffer };
  } finally {
    await builder.close();
  }
}
