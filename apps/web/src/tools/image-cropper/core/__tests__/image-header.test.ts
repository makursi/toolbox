import { describe, expect, it } from "vitest";

import { readImageHeader } from "@/tools/image-cropper/core/image-header";

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function bytes(...values: number[]): Uint8Array {
  return Uint8Array.from(values);
}

function ascii(text: string): number[] {
  return text.split("").map((character) => character.charCodeAt(0));
}

function big(value: number): number[] {
  return [(value >> 24) & 0xff, (value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}

function little(value: number, size: number): number[] {
  return Array.from({ length: size }, (_, index) => (value >> (index * 8)) & 0xff);
}

function pngChunk(type: string, payload: number[]): number[] {
  return [...big(payload.length), ...ascii(type), ...payload, 0, 0, 0, 0];
}

function png(width: number, height: number): Uint8Array {
  return bytes(
    ...PNG_SIGNATURE,
    ...pngChunk("IHDR", [...big(width), ...big(height), 8, 6, 0, 0, 0]),
    ...pngChunk("IEND", []),
  );
}

function webpChunk(fourcc: string, payload: number[]): number[] {
  const chunk = [...ascii(fourcc), ...little(payload.length, 4), ...payload];
  if (payload.length % 2 === 1) chunk.push(0);

  return chunk;
}

function webp(...chunks: number[][]): Uint8Array {
  const body = chunks.flat();

  return bytes(...ascii("RIFF"), ...little(4 + body.length, 4), ...ascii("WEBP"), ...body);
}

function webpVp8x(width: number, height: number, flags = 0): Uint8Array {
  return webp(
    webpChunk("VP8X", [flags, 0, 0, 0, ...little(width - 1, 3), ...little(height - 1, 3)]),
  );
}

function jpeg(width: number, height: number): Uint8Array {
  const frame = [
    0x08,
    (height >> 8) & 0xff,
    height & 0xff,
    (width >> 8) & 0xff,
    width & 0xff,
    3,
    1,
    0x11,
    0,
    2,
    0x11,
    0,
    3,
    0x11,
    0,
  ];
  const length = frame.length + 2;

  return bytes(0xff, 0xd8, 0xff, 0xc0, (length >> 8) & 0xff, length & 0xff, ...frame);
}

function exif(orientation: number): number[] {
  return [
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
  ];
}

function orientedJpeg(orientation: number): Uint8Array {
  const app1Length = exif(orientation).length + 2;

  return bytes(
    0xff,
    0xd8,
    0xff,
    0xe1,
    (app1Length >> 8) & 0xff,
    app1Length & 0xff,
    ...exif(orientation),
    ...jpeg(96, 128).subarray(2),
  );
}

describe("readImageHeader", () => {
  it("reads a JPEG's stored dimensions and its EXIF orientation together", () => {
    expect(readImageHeader("jpeg", orientedJpeg(6))).toEqual({
      size: { width: 96, height: 128 },
      orientation: 6,
    });
    expect(readImageHeader("jpeg", jpeg(1200, 800))).toEqual({
      size: { width: 1200, height: 800 },
      orientation: 1,
    });
  });

  it("reads a PNG's size from its IHDR", () => {
    expect(readImageHeader("png", png(3840, 2160))).toEqual({
      size: { width: 3840, height: 2160 },
      orientation: 1,
    });
  });

  it("reads a WebP's size from each of its three first-chunk shapes", () => {
    expect(readImageHeader("webp", webpVp8x(1920, 1080))).toEqual({
      size: { width: 1920, height: 1080 },
      orientation: 1,
    });
    expect(
      readImageHeader(
        "webp",
        webp(
          webpChunk("VP8 ", [
            0x10,
            0x00,
            0x00,
            0x9d,
            0x01,
            0x2a,
            ...little(640 & 0x3fff, 2),
            ...little(480, 2),
          ]),
        ),
      ),
    ).toEqual({ size: { width: 640, height: 480 }, orientation: 1 });
    expect(
      readImageHeader(
        "webp",
        webp(webpChunk("VP8L", [0x2f, ...little((300 - 1) | ((200 - 1) << 14), 4)])),
      ),
    ).toEqual({ size: { width: 300, height: 200 }, orientation: 1 });
  });

  it("answers null when a recognised header stops before it says how big it is", () => {
    expect(readImageHeader("jpeg", bytes(0xff, 0xd8))).toBeNull();
    expect(readImageHeader("png", jpeg(10, 10))).toBeNull();
    expect(readImageHeader("webp", bytes())).toBeNull();
    expect(readImageHeader("png", png(0, 10))).toBeNull();
  });
});
