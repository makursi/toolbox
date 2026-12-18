import { expect, type BrowserContext, type Page } from "@playwright/test";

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
