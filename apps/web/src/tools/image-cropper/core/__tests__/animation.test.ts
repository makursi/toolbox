import { describe, expect, it } from "vitest";

import { isAnimatedImage } from "@/tools/image-cropper/core/image-header";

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

function png(chunks: number[][] = []): Uint8Array {
  return bytes(
    ...PNG_SIGNATURE,
    ...pngChunk("IHDR", [...big(10), ...big(10), 8, 6, 0, 0, 0]),
    ...chunks.flat(),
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

function vp8x(flags: number): number[] {
  return webpChunk("VP8X", [flags, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
}

describe("isAnimatedImage", () => {
  it("sees an APNG's acTL chunk", () => {
    expect(isAnimatedImage("png", png([pngChunk("acTL", [...big(2), ...big(0)])]))).toBe(true);
  });

  it("does not call a still PNG or a JPEG animated", () => {
    expect(isAnimatedImage("png", png())).toBe(false);
    expect(isAnimatedImage("jpeg", bytes(0xff, 0xd8, 0xff, 0xd9))).toBe(false);
  });

  it("sees an animated WebP by its ANIM chunk", () => {
    const still = webp(vp8x(0));
    const animated = webp(vp8x(0), webpChunk("ANIM", [0, 0, 0, 0, 0, 0]));

    expect(isAnimatedImage("webp", still)).toBe(false);
    expect(isAnimatedImage("webp", animated)).toBe(true);
  });

  it("sees an animated WebP by the VP8X animation flag", () => {
    expect(isAnimatedImage("webp", webp(vp8x(0x02)))).toBe(true);
    expect(isAnimatedImage("webp", webp(vp8x(0x10)))).toBe(false);
  });

  it("stops a chunk walk that leaves the bytes rather than reading past them", () => {
    const broken = bytes(
      ...PNG_SIGNATURE,
      ...big(0xffffffff),
      ...ascii("junk"),
      ...big(10),
      ...big(10),
    );

    expect(isAnimatedImage("png", broken)).toBe(false);
  });
});
